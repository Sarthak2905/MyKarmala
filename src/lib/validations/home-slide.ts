import { z } from "zod";
import { MAX_SLIDES } from "@/lib/slide-limits";
import { imageRefsSchema, imagesFromForm } from "@/lib/images";
import { normalizeSearch } from "@/lib/search";
import { ADMIN_STATUS_FILTERS, type AdminStatusFilter } from "@/lib/validations/business";
import { type RawParams, fieldErrorsOf, first } from "@/lib/validations/common";
import { objectIdSchema } from "@/lib/validations/health";

export { MAX_SLIDES };

export const slideInputSchema = z
  .object({
    title: z.string({ error: "Enter a name for this photo." }).trim().min(2, "Enter a name for this photo.").max(80, "Use at most 80 characters."),
    sortOrder: z.coerce.number({ error: "Enter a number from 0 to 9999." }).int("Enter a whole number.").min(0, "Enter a number from 0 to 9999.").max(9999, "Enter a number from 0 to 9999.").default(100),
    status: z.enum(["draft", "published"]).default("draft"),
    images: imageRefsSchema.max(1, "A slide has one photo.").optional(),
  })
  .superRefine((v, ctx) => {
    // `images` left out means "keep the photo that is already saved", so the service checks that case against the saved record.
    if (v.status === "published" && v.images !== undefined && v.images.length === 0) ctx.addIssue({ code: "custom", path: ["images"], message: "Add a photo before publishing." });
  });
export type SlideInput = z.output<typeof slideInputSchema>;

export const SLIDE_FORM_FIELDS = ["title", "sortOrder", "status"] as const;
export type FormValues = Record<string, string>;
export type SlideParse = { ok: true; data: SlideInput } | { ok: false; fieldErrors: Record<string, string>; values: FormValues };

/** Reads ONLY the known fields, so nothing else (villageId, createdBy ...) can be injected through the form. */
export function parseSlideForm(form: FormData): SlideParse {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of SLIDE_FORM_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  const images = imagesFromForm(form.get("images"));
  if (images !== undefined) raw.images = images;
  const parsed = slideInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export type AdminSlideQuery = { q?: string; status: AdminStatusFilter; page: unknown };
export function parseAdminSlideQuery(params: RawParams): AdminSlideQuery {
  const status = first(params.status);
  return {
    q: normalizeSearch(first(params.q)),
    status: (ADMIN_STATUS_FILTERS as readonly string[]).includes(status ?? "") ? (status as AdminStatusFilter) : "all",
    page: first(params.page),
  };
}
export { objectIdSchema };