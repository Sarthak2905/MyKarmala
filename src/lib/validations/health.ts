import { z } from "zod";
import { gaonSchema, parseGaonParam } from "@/lib/validations/gaon";
import { AMBULANCE_TYPE_SLUGS, CHARGE_TYPE_SLUGS, DIAGNOSTIC_TEST_SLUGS, HEALTH_KIND_SLUGS } from "@/lib/constants";
import { imageRefsSchema, imagesFromForm } from "@/lib/images";
import { normalizeSearch } from "@/lib/search";
import { ADMIN_STATUS_FILTERS, objectIdSchema, type AdminStatusFilter, type FormValues, type ParseResult } from "@/lib/validations/business";
import { fieldErrorsOf, first, listField, mapsUrl, optionalSlug, phone, text, type RawParams } from "@/lib/validations/common";

const VEHICLE_NUMBER = /^[A-Z0-9][A-Z0-9 -]{2,18}[A-Z0-9]$/;

const baseSchema = z.object({
  kind: z.enum(HEALTH_KIND_SLUGS, { error: "Choose what kind of listing this is." }),
  name: z.string({ error: "Enter the name." }).trim().min(2, "Enter the name (at least 2 characters).").max(150, "Use at most 150 characters."),
  description: text(2000),
  address: text(300),
  gaon: gaonSchema,
  mapsUrl,
  phone,
  whatsapp: phone,
  open24x7: z.boolean().default(false),
  openingHours: text(200),
  facilities: listField(15, 60, "facilities"),
  doctorName: text(120),
  specialization: text(150),
  schemes: listField(8, 80, "schemes"),
  ownerName: text(120),
  tests: z.array(z.enum(DIAGNOSTIC_TEST_SLUGS)).default([]),
  ambulanceType: z.enum([...AMBULANCE_TYPE_SLUGS, ""] as [string, ...string[]]).default(""),
  vehicleNumber: z.string().trim().toUpperCase().max(20, "Use at most 20 characters.").default("").refine((v) => v === "" || VEHICLE_NUMBER.test(v), "Enter the vehicle number, for example MH42 AB 1234."),
  driverName: text(120),
  chargeType: z.enum([...CHARGE_TYPE_SLUGS, ""] as [string, ...string[]]).default(""),
  chargeNote: text(200),
  status: z.enum(["draft", "published"]).default("draft"),
  slug: optionalSlug,
  images: imageRefsSchema.optional(),
});

type Base = z.infer<typeof baseSchema>;

/** Keeps only the fields that belong to the kind, so a clinic can never carry a driver name and a store never lists tests. */
export function cleanForKind<T extends Base>(v: T): T {
  const out = { ...v };
  const keep = {
    clinic: ["doctorName", "specialization", "schemes"],
    medical_store: ["ownerName"],
    diagnostic: ["tests", "doctorName"],
    ambulance: ["ambulanceType", "vehicleNumber", "driverName", "chargeType", "chargeNote"],
  } as const;
  const own = new Set<string>(keep[v.kind as keyof typeof keep] ?? []);
  if (!own.has("doctorName")) out.doctorName = "";
  if (!own.has("specialization")) out.specialization = "";
  if (!own.has("schemes")) out.schemes = [];
  if (!own.has("ownerName")) out.ownerName = "";
  if (!own.has("tests")) out.tests = [];
  if (!own.has("ambulanceType")) {
    out.ambulanceType = "";
    out.vehicleNumber = "";
    out.driverName = "";
    out.chargeType = "";
    out.chargeNote = "";
  }
  return out;
}

export const healthInputSchema = baseSchema
  .superRefine((v, ctx) => {
    if (v.kind === "diagnostic" && v.tests.length === 0) ctx.addIssue({ code: "custom", path: ["tests"], message: "Choose at least one test this centre does." });
    if (v.kind === "ambulance") {
      if (!v.ambulanceType) ctx.addIssue({ code: "custom", path: ["ambulanceType"], message: "Choose the ambulance type." });
      if (!v.chargeType) ctx.addIssue({ code: "custom", path: ["chargeType"], message: "Choose free or paid." });
    }
    // Health information is only useful if people can call.
    if (v.status === "published" && !v.phone) ctx.addIssue({ code: "custom", path: ["phone"], message: "Add a phone number before publishing." });
  })
  .transform((v) => cleanForKind({ ...v, tests: [...new Set(v.tests)] }));
export type HealthInput = z.output<typeof healthInputSchema>;

const TEXT_FIELDS = [
  "kind", "name", "description", "address", "gaon", "mapsUrl", "phone", "whatsapp", "openingHours", "facilities", "doctorName", "specialization", "schemes", "ownerName",
  "ambulanceType", "vehicleNumber", "driverName", "chargeType", "chargeNote", "status", "slug",
] as const;
export const HEALTH_FORM_FIELDS = [...TEXT_FIELDS, "open24x7", "tests"] as const;

/** Reads ONLY the known fields from the form, so extra fields (villageId, createdBy, ...) can never be injected. */
export function parseHealthForm(form: FormData): ParseResult<HealthInput> {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of TEXT_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  values.open24x7 = form.get("open24x7") === "on" ? "on" : "";
  raw.open24x7 = values.open24x7 === "on";
  const tests = form.getAll("tests").filter((t): t is string => typeof t === "string");
  values.tests = tests.join(",");
  raw.tests = tests;
  const images = imagesFromForm(form.get("images"));
  if (images !== undefined) raw.images = images;
  const parsed = healthInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

const isKind = (v: string | undefined): v is string => Boolean(v) && (HEALTH_KIND_SLUGS as readonly string[]).includes(v as string);
const isTest = (v: string | undefined): v is string => Boolean(v) && (DIAGNOSTIC_TEST_SLUGS as readonly string[]).includes(v as string);

export type PublicHealthQuery = { q?: string; gaon?: string; kind?: string; test?: string; scheme: boolean; page: unknown };
export function parsePublicHealthQuery(params: RawParams): PublicHealthQuery {
  const kind = first(params.kind);
  const test = first(params.test);
  // Filtering by a test only makes sense for diagnostic centres.
  return {
    gaon: parseGaonParam(first(params.gaon)),
    q: normalizeSearch(first(params.q)),
    kind: isTest(test) ? "diagnostic" : isKind(kind) ? kind : undefined,
    test: isTest(test) ? test : undefined,
    scheme: first(params.scheme) === "1",
    page: first(params.page),
  };
}

export type AdminHealthQuery = { q?: string; status: AdminStatusFilter; kind?: string; page: unknown };
export function parseAdminHealthQuery(params: RawParams): AdminHealthQuery {
  const status = first(params.status);
  const kind = first(params.kind);
  return {
    q: normalizeSearch(first(params.q)),
    status: (ADMIN_STATUS_FILTERS as readonly string[]).includes(status ?? "") ? (status as AdminStatusFilter) : "all",
    kind: isKind(kind) ? kind : undefined,
    page: first(params.page),
  };
}

export { objectIdSchema };
