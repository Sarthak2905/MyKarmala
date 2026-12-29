import { z } from "zod";
import { gaonSchema, parseGaonParam } from "@/lib/validations/gaon";
import { FUEL_SLUGS, RENTAL_AVAILABILITY, RENTAL_COMMERCIAL_TYPES, RENTAL_HOME_TYPES, RENTAL_LAYOUTS, RENTAL_TYPE_SLUGS, RENTAL_UNITS, VEHICLE_KIND_SLUGS } from "@/lib/constants";
import { imageRefsSchema, imagesFromForm } from "@/lib/images";
import { isValidSlug } from "@/lib/slug";
import { normalizeSearch } from "@/lib/search";
import { optionalNumber } from "@/lib/validations/common";
import { ADMIN_STATUS_FILTERS, normalizePhone, objectIdSchema, type AdminStatusFilter, type FormValues, type ParseResult } from "@/lib/validations/business";

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).default("");
const phone = z.string().default("").transform(normalizePhone).refine((v) => v === "" || /^\d{10}$/.test(v), "Enter a 10-digit phone number.");
const optionalSlug = z.string().trim().toLowerCase().default("").refine((v) => v === "" || isValidSlug(v), "Use letters, numbers and single hyphens only.");

export const MAX_RENT = 10_000_000;

/** "5,000", "₹ 5000", "5000.00" -> 5000. Anything else is left as is and fails validation. */
export function parseAmount(input: string): string {
  const cleaned = input.replace(/[₹,\s]/g, "").replace(/\.0+$/, "");
  return cleaned;
}

const amount = z
  .string({ error: "Enter the rent." })
  .transform(parseAmount)
  .refine((v) => /^\d+$/.test(v), "Enter the rent as a whole number, for example 5000.")
  .transform(Number)
  .refine((n) => n >= 1, "The rent must be at least ₹1.")
  .refine((n) => n <= MAX_RENT, "That rent is too high. Check the number.");

const vehicleHireSchema = z.object({
  vehicleKind: z.enum(["", ...VEHICLE_KIND_SLUGS]).default(""),
  number: z.string().trim().toUpperCase().default("").refine((v) => v === "" || /^[A-Z0-9][A-Z0-9 -]{2,18}[A-Z0-9]$/.test(v), "Enter the vehicle number, for example MH42 AB 1234."),
  model: text(120),
  seats: optionalNumber({ min: 1, max: 100, integer: true, label: "the number of seats" }),
  capacityKg: optionalNumber({ min: 1, max: 1_000_000, integer: true, label: "the load capacity" }),
  ac: z.enum(["", "ac", "non_ac"]).default(""),
  fuel: z.enum(["", ...FUEL_SLUGS]).default(""),
  driverExperienceYears: optionalNumber({ min: 0, max: 70, integer: true, label: "the experience in years" }),
});
export type VehicleHireInput = z.output<typeof vehicleHireSchema>;

export const rentalInputSchema = z
  .object({
    title: z.string({ error: "Enter a title." }).trim().min(3, "Enter a title (at least 3 characters).").max(150, "Use at most 150 characters."),
    type: z.enum(RENTAL_TYPE_SLUGS, { error: "Choose a type from the list." }),
    description: text(2000),
    amount,
    unit: z.enum(RENTAL_UNITS, { error: "Choose month or day." }),
    layout: z.enum(["", ...RENTAL_LAYOUTS]).default(""),
    areaSqft: optionalNumber({ min: 1, max: 100_000_000, label: "the area" }),
    roadFacing: z.boolean().default(false),
    vehicleHire: vehicleHireSchema.optional(),
    address: text(300),
    area: text(120),
    gaon: gaonSchema,
    contactName: text(120),
    phone,
    whatsapp: phone,
    availability: z.enum(RENTAL_AVAILABILITY).default("available"),
    status: z.enum(["draft", "published"]).default("draft"),
    slug: optionalSlug,
    images: imageRefsSchema.optional(),
  })
  // Visitors need a way to ask about it.
  .superRefine((v, ctx) => {
    if (v.status === "published" && !v.phone && !v.whatsapp) ctx.addIssue({ code: "custom", path: ["phone"], message: "Add a phone or WhatsApp number before publishing." });
    if (v.type === "vehicle") {
      const h = v.vehicleHire;
      if (!h?.vehicleKind) ctx.addIssue({ code: "custom", path: ["vehicleHire", "vehicleKind"], message: "Choose passenger or goods vehicle." });
      else if (h.vehicleKind === "passenger" && !h.seats) ctx.addIssue({ code: "custom", path: ["vehicleHire", "seats"], message: "Enter the number of seats." });
      else if (h.vehicleKind === "goods" && !h.capacityKg) ctx.addIssue({ code: "custom", path: ["vehicleHire", "capacityKg"], message: "Enter the load capacity in kg." });
    }
  })
  // Keep only the details that belong to the type, so a house never carries an engine and a truck never carries rooms.
  .transform((v) => {
    const home = (RENTAL_HOME_TYPES as readonly string[]).includes(v.type);
    const commercial = (RENTAL_COMMERCIAL_TYPES as readonly string[]).includes(v.type);
    const h = v.type === "vehicle" ? v.vehicleHire : undefined;
    return {
      ...v,
      layout: home ? v.layout : "",
      areaSqft: commercial ? v.areaSqft : undefined,
      roadFacing: commercial ? v.roadFacing : false,
      vehicleHire: h && { ...h, seats: h.vehicleKind === "passenger" ? h.seats : undefined, ac: h.vehicleKind === "passenger" ? h.ac : "", capacityKg: h.vehicleKind === "goods" ? h.capacityKg : undefined },
    };
  });
export type RentalInput = z.infer<typeof rentalInputSchema>;

export const RENTAL_FORM_FIELDS = ["title", "type", "description", "amount", "unit", "layout", "areaSqft", "address", "area", "gaon", "contactName", "phone", "whatsapp", "availability", "status", "slug"] as const;
export const RENTAL_VEHICLE_FIELDS = ["vehicleKind", "number", "model", "seats", "capacityKg", "ac", "fuel", "driverExperienceYears"] as const;

function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    // Errors inside the vehicle details belong to the form fields named vh_<field>.
    const key = issue.path[0] === "vehicleHire" && issue.path[1] ? `vh_${String(issue.path[1])}` : String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

export function parseRentalForm(form: FormData): ParseResult<RentalInput> {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of RENTAL_FORM_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  values.roadFacing = form.get("roadFacing") === "on" ? "on" : "";
  raw.roadFacing = values.roadFacing === "on";
  if (raw.type === "vehicle") {
    const hire: Record<string, string> = {};
    for (const key of RENTAL_VEHICLE_FIELDS) {
      const v = form.get(`vh_${key}`);
      values[`vh_${key}`] = typeof v === "string" ? v : "";
      if (typeof v === "string") hire[key] = v;
    }
    raw.vehicleHire = hire;
  }
  const images = imagesFromForm(form.get("images"));
  if (images !== undefined) raw.images = images;
  const parsed = rentalInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const isType = (v: string | undefined): v is string => Boolean(v) && (RENTAL_TYPE_SLUGS as readonly string[]).includes(v as string);

export const RENTAL_SORTS = ["newest", "price_low", "price_high"] as const;
export type RentalSort = (typeof RENTAL_SORTS)[number];

export type PublicRentalQuery = { q?: string; gaon?: string; type?: string; vehicleKind?: string; availability: "available" | "all"; sort: RentalSort; page: unknown };
export function parsePublicRentalQuery(params: RawParams): PublicRentalQuery {
  const sort = first(params.sort);
  const type = first(params.type);
  return {
    gaon: parseGaonParam(first(params.gaon)),
    q: normalizeSearch(first(params.q)),
    type: isType(type) ? type : undefined,
    // The passenger / goods filter only makes sense for vehicle rentals.
    vehicleKind: type === "vehicle" && (VEHICLE_KIND_SLUGS as readonly string[]).includes(first(params.vehicle) ?? "") ? first(params.vehicle) : undefined,
    availability: first(params.show) === "all" ? "all" : "available",
    sort: (RENTAL_SORTS as readonly string[]).includes(sort ?? "") ? (sort as RentalSort) : "newest",
    page: first(params.page),
  };
}

export type AdminRentalQuery = { q?: string; status: AdminStatusFilter; type?: string; page: unknown };
export function parseAdminRentalQuery(params: RawParams): AdminRentalQuery {
  const status = first(params.status);
  const type = first(params.type);
  return {
    q: normalizeSearch(first(params.q)),
    status: (ADMIN_STATUS_FILTERS as readonly string[]).includes(status ?? "") ? (status as AdminStatusFilter) : "all",
    type: isType(type) ? type : undefined,
    page: first(params.page),
  };
}

export { objectIdSchema };
