import { z } from "zod";
import { NEWS_CATEGORIES } from "@/lib/constants";
import { imageRefsSchema, imagesFromForm } from "@/lib/images";
import { isValidSlug } from "@/lib/slug";
import { normalizeSearch } from "@/lib/search";
import { ADMIN_STATUS_FILTERS, objectIdSchema, type AdminStatusFilter, type FormValues, type ParseResult } from "@/lib/validations/business";

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).default("");
const optionalSlug = z.string().trim().toLowerCase().default("").refine((v) => v === "" || isValidSlug(v), "Use letters, numbers and single hyphens only.");

export const newsInputSchema = z
  .object({
    title: z.string({ error: "Enter the headline." }).trim().min(3, "Enter the headline (at least 3 characters).").max(200, "Use at most 200 characters."),
    category: z.enum(NEWS_CATEGORIES, { error: "Choose a category from the list." }),
    summary: text(500),
    body: text(50_000),
    authorName: text(120),
    status: z.enum(["draft", "published"]).default("draft"),
    isFeatured: z.boolean().default(false),
    slug: optionalSlug,
    seoTitle: text(70),
    seoDescription: text(170),
    images: imageRefsSchema.optional(),
  })
  // A story with no text is not worth showing to visitors.
  .superRefine((v, ctx) => {
    if (v.status === "published" && !v.summary && !v.body) ctx.addIssue({ code: "custom", path: ["body"], message: "Write the story (or at least a summary) before publishing." });
  });
export type NewsInput = z.infer<typeof newsInputSchema>;

export const NEWS_FORM_FIELDS = ["title", "category", "summary", "body", "authorName", "status", "slug", "seoTitle", "seoDescription"] as const;

function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/** Reads ONLY the known fields from a form, so extra fields (villageId, createdBy, ...) can never be injected. */
export function parseNewsForm(form: FormData): ParseResult<NewsInput> {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of NEWS_FORM_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  values.isFeatured = form.get("isFeatured") === "on" ? "on" : "";
  raw.isFeatured = values.isFeatured === "on";
  const images = imagesFromForm(form.get("images"));
  if (images !== undefined) raw.images = images;
  const parsed = newsInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const isCategory = (v: string | undefined): v is (typeof NEWS_CATEGORIES)[number] => Boolean(v) && (NEWS_CATEGORIES as readonly string[]).includes(v as string);

export type PublicNewsQuery = { q?: string; category?: string; page: unknown };
export function parsePublicNewsQuery(params: RawParams): PublicNewsQuery {
  const category = first(params.category);
  return { q: normalizeSearch(first(params.q)), category: isCategory(category) ? category : undefined, page: first(params.page) };
}

export type AdminNewsQuery = { q?: string; status: AdminStatusFilter; category?: string; page: unknown };
export function parseAdminNewsQuery(params: RawParams): AdminNewsQuery {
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
