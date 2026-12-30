import { z } from "zod";
import { gaonSchema, parseGaonParam } from "@/lib/validations/gaon";
import { isValidObjectId } from "mongoose";
import { isValidSlug } from "@/lib/slug";
import { isAllowedMapsUrl } from "@/lib/links";
import { normalizeSearch } from "@/lib/search";
import { imageRefsSchema, imagesFromForm } from "@/lib/images";

export const objectIdSchema = z.string({ error: "Invalid id" }).refine((v) => typeof v === "string" && /^[0-9a-f]{24}$/i.test(v) && isValidObjectId(v), "Invalid id");

/** Accepts "98765 43210", "+91 98765-43210", "09876543210" and returns 10 digits. Empty stays empty. */
export function normalizePhone(input: string): string {
  // Numbers copied from WhatsApp or the contacts app often carry invisible marks (zero-width and left-to-right characters), and Marathi keyboards type ०-९. Both are cleaned here.
  const raw = input
    .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[\s\-().\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, "");
  if (!raw) return "";
  if (/^\+91\d{10}$/.test(raw)) return raw.slice(3);
  if (/^91\d{10}$/.test(raw)) return raw.slice(2);
  if (/^0\d{10}$/.test(raw)) return raw.slice(1);
  return raw;
}

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).default("");

const phone = z
  .string()
  .default("")
  .transform(normalizePhone)
  .refine((v) => v === "" || /^\d{10}$/.test(v), "Enter a 10-digit phone number.");

const mapsUrl = z
  .string()
  .trim()
  .default("")
  .refine((v) => v === "" || isAllowedMapsUrl(v), "Use a Google Maps link that starts with https://");

const optionalSlug = z
  .string()
  .trim()
  .toLowerCase()
  .default("")
  .refine((v) => v === "" || isValidSlug(v), "Use letters, numbers and single hyphens only.");

export const businessInputSchema = z.object({
  name: z.string({ error: "Enter the business name." }).trim().min(2, "Enter the business name.").max(150, "Use at most 150 characters."),
  categoryId: objectIdSchema,
  description: text(2000),
  ownerName: text(120),
  address: text(300),
  area: text(120),
  gaon: gaonSchema,
  phone,
  whatsapp: phone,
  openingHours: text(200),
  mapsUrl,
  status: z.enum(["draft", "published"]).default("draft"),
  isFeatured: z.boolean().default(false),
  slug: optionalSlug,
  // Pictures chosen in the uploader. Left out means "do not change the pictures".
  images: imageRefsSchema.optional(),
});
export type BusinessInput = z.infer<typeof businessInputSchema>;

export const BUSINESS_FORM_FIELDS = ["name", "categoryId", "description", "ownerName", "address", "area", "gaon", "phone", "whatsapp", "openingHours", "mapsUrl", "status", "slug"] as const;

export type FormValues = Record<string, string>;
export type ParseResult<T> = { ok: true; data: T } | { ok: false; fieldErrors: Record<string, string>; values: FormValues };

function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/** Reads ONLY the known fields from a form, so extra fields (villageId, createdBy, ...) can never be injected. */
export function parseBusinessForm(form: FormData): ParseResult<BusinessInput> {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of BUSINESS_FORM_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v; // a missing field falls back to its default instead of failing as ""
  }
  values.isFeatured = form.get("isFeatured") === "on" ? "on" : "";
  raw.isFeatured = values.isFeatured === "on";
  const images = imagesFromForm(form.get("images"));
  if (images !== undefined) raw.images = images;
  const parsed = businessInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Enter a category name.").max(80, "Use at most 80 characters."),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

export function parseCategoryForm(form: FormData): ParseResult<CategoryInput> {
  const values: FormValues = {
    name: typeof form.get("name") === "string" ? (form.get("name") as string) : "",
    sortOrder: typeof form.get("sortOrder") === "string" ? (form.get("sortOrder") as string) : "0",
  };
  // A checkbox sends a hidden "off" first and "on" when ticked, so look at all values.
  const flags = form.getAll("isActive");
  const parsed = categoryInputSchema.safeParse({ ...values, isActive: flags.length ? flags.includes("on") : true });
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export const SORTS = ["featured", "newest", "name"] as const;
export type BusinessSort = (typeof SORTS)[number];

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export type PublicBusinessQuery = { q?: string; gaon?: string; category?: string; sort: BusinessSort; page: unknown };

/** Untrusted URL query for the public list. Anything unexpected falls back to a safe default. */
export function parsePublicBusinessQuery(params: RawParams): PublicBusinessQuery {
  const sort = first(params.sort);
  const category = first(params.category)?.trim().toLowerCase();
  return {
    gaon: parseGaonParam(first(params.gaon)),
    q: normalizeSearch(first(params.q)),
    category: category && isValidSlug(category) ? category : undefined,
    sort: (SORTS as readonly string[]).includes(sort ?? "") ? (sort as BusinessSort) : "featured",
    page: first(params.page),
  };
}

export const ADMIN_STATUS_FILTERS = ["all", "draft", "published", "archived"] as const;
export type AdminStatusFilter = (typeof ADMIN_STATUS_FILTERS)[number];
export type AdminBusinessQuery = { q?: string; status: AdminStatusFilter; categoryId?: string; page: unknown };

export function parseAdminBusinessQuery(params: RawParams): AdminBusinessQuery {
  const status = first(params.status);
  const categoryId = first(params.category);
  return {
    q: normalizeSearch(first(params.q)),
    status: (ADMIN_STATUS_FILTERS as readonly string[]).includes(status ?? "") ? (status as AdminStatusFilter) : "all",
    categoryId: categoryId && objectIdSchema.safeParse(categoryId).success ? categoryId : undefined,
    page: first(params.page),
  };
}

const TRANSITIONS: Record<string, readonly string[]> = {
  draft: ["published", "archived"],
  published: ["draft", "archived"],
  archived: ["draft"],
};
export function canTransition(from: string, to: string): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}
export const statusTargetSchema = z.enum(["draft", "published", "archived"]);