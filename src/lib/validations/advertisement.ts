import { z } from "zod";
import { AD_PLACEMENTS, PAYMENT_METHODS } from "@/lib/constants";
import { istDate, isRealDate } from "@/lib/dates";
import { imageRefsSchema, imagesFromForm } from "@/lib/images";
import { normalizeSearch } from "@/lib/search";
import { normalizePhone, objectIdSchema, type FormValues, type ParseResult } from "@/lib/validations/business";
import { parseAmount } from "@/lib/validations/rental";

export const MAX_AD_AMOUNT = 100_000_000;
export const MAX_AD_DAYS = 400;

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).default("");
const phone = z.string().default("").transform(normalizePhone).refine((v) => v === "" || /^\d{10}$/.test(v), "Enter a 10-digit phone number.");

/** An https link without a username or password. Empty means no link. */
export function isSafeAdLink(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}
const linkUrl = z.string().trim().max(2048, "That link is too long.").default("").refine((v) => v === "" || isSafeAdLink(v), "Use a link that starts with https://");

const money = (label: string, min: number) =>
  z
    .string({ error: `Enter ${label}.` })
    .transform(parseAmount)
    .refine((v) => /^\d+$/.test(v), `Enter ${label} as a whole number, for example 2500.`)
    .transform(Number)
    .refine((n) => n >= min, min === 0 ? "The amount cannot be negative." : "The amount must be at least ₹1.")
    .refine((n) => n <= MAX_AD_AMOUNT, "That amount is too high. Check the number.");

const dateField = (label: string) => z.string({ error: `Choose the ${label}.` }).trim().refine(isRealDate, `Choose a valid ${label}.`);

export const adInputSchema = z
  .object({
    advertiserName: z.string({ error: "Enter the advertiser's name." }).trim().min(2, "Enter the advertiser's name.").max(150, "Use at most 150 characters."),
    businessName: text(150),
    linkUrl,
    placement: z.enum(AD_PLACEMENTS, { error: "Choose where the advertisement appears." }),
    startDate: dateField("start date"),
    endDate: dateField("end date"),
    amount: money("the amount", 0),
    contactNumber: phone,
    notes: text(1000),
    images: imageRefsSchema.max(1, "An advertisement has one banner picture.").optional(),
  })
  .superRefine((v, ctx) => {
    const start = istDate(v.startDate, "start");
    const end = istDate(v.endDate, "end");
    if (!start || !end) return;
    if (end < start) ctx.addIssue({ code: "custom", path: ["endDate"], message: "The end date cannot be before the start date." });
    else if ((end.getTime() - start.getTime()) / 86_400_000 > MAX_AD_DAYS) ctx.addIssue({ code: "custom", path: ["endDate"], message: `An advertisement can run for at most ${MAX_AD_DAYS} days.` });
  });
export type AdInput = z.infer<typeof adInputSchema>;
/** Dates converted to the exact moments stored in the database (IST start and end of day). */
export type AdWrite = Omit<AdInput, "startDate" | "endDate"> & { startDate: Date; endDate: Date };

export const AD_FORM_FIELDS = ["advertiserName", "businessName", "linkUrl", "placement", "startDate", "endDate", "amount", "contactNumber", "notes"] as const;

function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

export function parseAdForm(form: FormData): ParseResult<AdInput> {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of AD_FORM_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  const images = imagesFromForm(form.get("images"));
  if (images !== undefined) raw.images = images;
  const parsed = adInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export function toAdWrite(input: AdInput): AdWrite {
  return { ...input, startDate: istDate(input.startDate, "start")!, endDate: istDate(input.endDate, "end")! };
}

export const paymentInputSchema = z.object({
  amount: money("the payment amount", 1),
  method: z.enum(PAYMENT_METHODS, { error: "Choose how it was paid." }),
  note: text(300),
});
export type PaymentInput = z.infer<typeof paymentInputSchema>;

export function parsePaymentForm(form: FormData): ParseResult<PaymentInput> {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of ["amount", "method", "note"] as const) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  const parsed = paymentInputSchema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
}

export const AD_ADMIN_STATUS_FILTERS = ["all", "draft", "active", "paused", "expired"] as const;
export type AdStatusFilter = (typeof AD_ADMIN_STATUS_FILTERS)[number];
export const AD_PAYMENT_FILTERS = ["all", "paid", "partial", "unpaid"] as const;
export type AdPaymentFilter = (typeof AD_PAYMENT_FILTERS)[number];

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export type AdminAdQuery = { q?: string; status: AdStatusFilter; payment: AdPaymentFilter; page: unknown };
export function parseAdminAdQuery(params: RawParams): AdminAdQuery {
  const status = first(params.status);
  const payment = first(params.payment);
  return {
    q: normalizeSearch(first(params.q)),
    status: (AD_ADMIN_STATUS_FILTERS as readonly string[]).includes(status ?? "") ? (status as AdStatusFilter) : "all",
    payment: (AD_PAYMENT_FILTERS as readonly string[]).includes(payment ?? "") ? (payment as AdPaymentFilter) : "all",
    page: first(params.page),
  };
}

export const adStatusTargetSchema = z.enum(["draft", "active", "paused"]);

export { objectIdSchema };
