import { z } from "zod";
import { gaonSchema, parseGaonParam } from "@/lib/validations/gaon";
import { SERVICE_CATEGORY_SLUGS } from "@/lib/constants";
import { isValidSlug } from "@/lib/slug";
import { normalizeSearch } from "@/lib/search";
import { imageRefsSchema, imagesFromForm } from "@/lib/images";
import { ADMIN_STATUS_FILTERS, normalizePhone, objectIdSchema, type AdminStatusFilter, type FormValues, type ParseResult } from "@/lib/validations/business";

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).default("");

const phone = z
  .string()
  .default("")
  .transform(normalizePhone)
  .refine((v) => v === "" || /^\d{10}$/.test(v), "Enter a 10-digit phone number.");

const optionalSlug = z
  .string()
  .trim()
  .toLowerCase()
  .default("")
  .refine((v) => v === "" || isValidSlug(v), "Use letters, numbers and single hyphens only.");

/** "Jeur, Kendur\nWhole village" -> ["Jeur", "Kendur", "Whole village"]. Trims, drops empties and duplicates. */
export function parseServiceAreas(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of input.split(/[\n,]/)) {
    const value = part.replace(/\s+/g, " ").trim();
    const key = value.toLowerCase();
    if (value && !seen.has(key)) {
      seen.add(key);
      out.push(value);
    }
  }
  return out;
}

const serviceAreas = z
  .string()
  .default("")
  .transform(parseServiceAreas)
  .refine((v) => v.length <= 20, "Add at most 20 areas.")
  .refine((v) => v.every((a) => a.length <= 80), "Each area can have at most 80 characters.");

export const serviceInputSchema = z
  .object({
    providerName: z.string({ error: "Enter the provider name." }).trim().min(2, "Enter the provider name.").max(150, "Use at most 150 characters."),
    category: z.enum(SERVICE_CATEGORY_SLUGS, { error: "Choose a service type from the list." }),
    description: text(2000),
    phone,
    whatsapp: phone,
    address: text(300),
    serviceAreas,
    gaon: gaonSchema,
    status: z.enum(["draft", "published"]).default("draft"),
    slug: optionalSlug,
    // Pictures chosen in the uploader. Left out means "do not change the pictures".
    images: imageRefsSchema.optional(),
  })
  // A provider nobody can contact is useless to visitors, so publishing needs a number.
  .superRefine((v, ctx) => {
    if (v.status === "published" && !v.phone && !v.whatsapp) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "Add a phone or WhatsApp number before publishing." });
    }
  });
export type ServiceInput = z.infer<typeof serviceInputSchema>;

export const SERVICE_FORM_FIELDS = ["providerName", "category", "description", "phone", "whatsapp", "address", "gaon", "serviceAreas", "status", "slug"] as const;

function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/** Reads ONLY the known fields from a form, so extra fields (villageId, createdBy, ...) can never be injected. */
export function parseServiceForm(form: FormData): ParseResult<ServiceInput> {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of SERVICE_FORM_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  const images = imagesFromForm(form.get("images"));
  if (images !== undefined) raw.images = images;
  const parsed = serviceInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export const SERVICE_SORTS = ["newest", "name"] as const;
export type ServiceSort = (typeof SERVICE_SORTS)[number];

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const isCategory = (v: string | undefined): v is string => Boolean(v) && (SERVICE_CATEGORY_SLUGS as readonly string[]).includes(v as string);

export type PublicServiceQuery = { q?: string; gaon?: string; category?: string; sort: ServiceSort; page: unknown };

/** Untrusted URL query for the public list. Anything unexpected falls back to a safe default. */
export function parsePublicServiceQuery(params: RawParams): PublicServiceQuery {
  const sort = first(params.sort);
  const category = first(params.category);
  return {
    gaon: parseGaonParam(first(params.gaon)),
    q: normalizeSearch(first(params.q)),
    category: isCategory(category) ? category : undefined,
    sort: (SERVICE_SORTS as readonly string[]).includes(sort ?? "") ? (sort as ServiceSort) : "newest",
    page: first(params.page),
  };
}

export type AdminServiceQuery = { q?: string; status: AdminStatusFilter; category?: string; page: unknown };

export function parseAdminServiceQuery(params: RawParams): AdminServiceQuery {
  const status = first(params.status);
  const category = first(params.category);
  return {
    q: normalizeSearch(first(params.q)),
    status: (ADMIN_STATUS_FILTERS as readonly string[]).includes(status ?? "") ? (status as AdminStatusFilter) : "all",
    category: isCategory(category) ? category : undefined,
    page: first(params.page),
  };
}

export { objectIdSchema };
