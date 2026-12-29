import { z } from "zod";
import { CONTACT_CATEGORY_SLUGS } from "@/lib/constants";
import { normalizeSearch } from "@/lib/search";
import { ADMIN_STATUS_FILTERS, type AdminStatusFilter } from "@/lib/validations/business";
import { type RawParams, fieldErrorsOf, first, mapsUrl, text } from "@/lib/validations/common";
import { gaonSchema, parseGaonParam } from "@/lib/validations/gaon";
import { objectIdSchema } from "@/lib/validations/health";

/** A contact number may also be a short or toll-free number (108, 1912), so this is looser than the 10-digit mobile rule. */
const contactNumber = z
  .string()
  .default("")
  .transform((v) => v.replace(/[\s()-]+/g, ""))
  .refine((v) => v === "" || /^\+?\d{3,13}$/.test(v), "Enter a phone number (3 to 13 digits).");

export const contactInputSchema = z
  .object({
    category: z.enum(CONTACT_CATEGORY_SLUGS, { error: "Choose a type." }),
    name: z.string({ error: "Enter the name." }).trim().min(2, "Enter the name.").max(150, "Use at most 150 characters."),
    phone: contactNumber,
    phone2: contactNumber,
    address: text(300),
    gaon: gaonSchema,
    mapsUrl,
    openingHours: text(200),
    sortOrder: z.coerce.number({ error: "Enter a number from 0 to 9999." }).int("Enter a whole number.").min(0, "Enter a number from 0 to 9999.").max(9999, "Enter a number from 0 to 9999.").default(100),
    status: z.enum(["draft", "published"]).default("draft"),
  })
  .superRefine((v, ctx) => {
    if (v.status === "published" && !v.phone && !v.phone2) ctx.addIssue({ code: "custom", path: ["phone"], message: "Add a phone number before publishing." });
  });
export type ContactInput = z.output<typeof contactInputSchema>;

export const CONTACT_FORM_FIELDS = ["category", "name", "phone", "phone2", "address", "gaon", "mapsUrl", "openingHours", "sortOrder", "status"] as const;
export type FormValues = Record<string, string>;
export type ContactParse = { ok: true; data: ContactInput } | { ok: false; fieldErrors: Record<string, string>; values: FormValues };

/** Reads ONLY the known fields, so nothing else (villageId, createdBy ...) can be injected through the form. */
export function parseContactForm(form: FormData): ContactParse {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of CONTACT_FORM_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  const parsed = contactInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export type PublicContactQuery = { gaon?: string; category?: string };
export function parsePublicContactQuery(params: RawParams): PublicContactQuery {
  const category = first(params.category);
  return { gaon: parseGaonParam(first(params.gaon)), category: (CONTACT_CATEGORY_SLUGS as readonly string[]).includes(category ?? "") ? category : undefined };
}

export type AdminContactQuery = { q?: string; status: AdminStatusFilter; category?: string; page: unknown };
export function parseAdminContactQuery(params: RawParams): AdminContactQuery {
  const status = first(params.status);
  const category = first(params.category);
  return {
    q: normalizeSearch(first(params.q)),
    status: (ADMIN_STATUS_FILTERS as readonly string[]).includes(status ?? "") ? (status as AdminStatusFilter) : "all",
    category: (CONTACT_CATEGORY_SLUGS as readonly string[]).includes(category ?? "") ? category : undefined,
    page: first(params.page),
  };
}
export { objectIdSchema };
