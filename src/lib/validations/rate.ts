import { z } from "zod";
import { istDateTime } from "@/lib/dates";
import type { FormValues, ParseResult } from "@/lib/validations/business";

export const MAX_GOLD = 10_000_000; // ₹ per 10 g
export const MAX_SILVER = 100_000_000; // ₹ per kg
/** A change bigger than this against the previous entry needs the admin to tick a box: it is nearly always a typo (an extra zero). */
export const LARGE_CHANGE_PERCENT = 20;
const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

const rate = (max: number, label: string) =>
  z
    .string({ error: `Enter the ${label} rate.` })
    .transform((v) => v.replace(/[₹,\s]/g, ""))
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), `Enter the ${label} rate as a number, for example 125000.`)
    .transform(Number)
    .refine((n) => n >= 1, `The ${label} rate must be at least 1.`)
    .refine((n) => n <= max, `That ${label} rate is too high. Check the number.`);

export const rateInputSchema = z
  .object({
    gold24: rate(MAX_GOLD, "24 carat gold"),
    gold22: rate(MAX_GOLD, "22 carat gold"),
    silverPerKg: rate(MAX_SILVER, "silver"),
    effectiveAt: z
      .string()
      .trim()
      .default("")
      .transform((v, ctx) => {
        if (v === "") return null;
        const d = istDateTime(v);
        if (!d) {
          ctx.addIssue({ code: "custom", message: "Choose a valid date and time." });
          return z.NEVER;
        }
        return d;
      }),
    note: z.string().trim().max(300, "Use at most 300 characters.").default(""),
    confirmLargeChange: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.gold22 > v.gold24) ctx.addIssue({ code: "custom", path: ["gold22"], message: "22 carat gold cannot cost more than 24 carat gold." });
    if (v.effectiveAt && v.effectiveAt.getTime() > Date.now() + FUTURE_TOLERANCE_MS) ctx.addIssue({ code: "custom", path: ["effectiveAt"], message: "The time cannot be in the future." });
    if (v.effectiveAt && v.effectiveAt.getFullYear() < 2020) ctx.addIssue({ code: "custom", path: ["effectiveAt"], message: "Choose a more recent date." });
  });
export type RateInput = z.infer<typeof rateInputSchema>;

export const RATE_FORM_FIELDS = ["gold24", "gold22", "silverPerKg", "effectiveAt", "note"] as const;

export function parseRateForm(form: FormData): ParseResult<RateInput> {
  const values: FormValues = {};
  const raw: Record<string, unknown> = {};
  for (const key of RATE_FORM_FIELDS) {
    const v = form.get(key);
    values[key] = typeof v === "string" ? v : "";
    if (typeof v === "string") raw[key] = v;
  }
  values.confirmLargeChange = form.get("confirmLargeChange") === "on" ? "on" : "";
  raw.confirmLargeChange = values.confirmLargeChange === "on";
  const parsed = rateInputSchema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
  return { ok: false, fieldErrors, values };
}

/** Percentage change from `previous` to `next`, rounded to one decimal. */
export function percentChange(previous: number, next: number): number {
  if (previous <= 0) return 0;
  return Math.round(((next - previous) / previous) * 1000) / 10;
}

/** The largest absolute change (in percent) across the three rates. */
export function largestChange(prev: { gold24: number; gold22: number; silverPerKg: number }, next: { gold24: number; gold22: number; silverPerKg: number }): number {
  return Math.max(Math.abs(percentChange(prev.gold24, next.gold24)), Math.abs(percentChange(prev.gold22, next.gold22)), Math.abs(percentChange(prev.silverPerKg, next.silverPerKg)));
}
