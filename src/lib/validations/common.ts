import { z } from "zod";
import { isAllowedMapsUrl } from "@/lib/links";
import { isValidSlug } from "@/lib/slug";
import { normalizePhone } from "@/lib/validations/business";

/** Field rules shared by the newer modules (health, buy and sell). */

export const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).default("");

export const phone = z.string().default("").transform(normalizePhone).refine((v) => v === "" || /^\d{10}$/.test(v), "Enter a 10-digit phone number.");

export const mapsUrl = z.string().trim().default("").refine((v) => v === "" || isAllowedMapsUrl(v), "Use a Google Maps link that starts with https://");

export const optionalSlug = z.string().trim().toLowerCase().default("").refine((v) => v === "" || isValidSlug(v), "Use letters, numbers and single hyphens only.");

/** "bore, well" or one per line -> ["bore", "well"]. Trimmed, de-duplicated (ignoring case), empty items dropped. */
export function splitList(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of input.split(/[\n,;]+/)) {
    const item = part.trim().replace(/\s+/g, " ");
    const key = item.toLowerCase();
    if (item && !seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

/** A list typed into one box. Each item at most `each` characters, at most `max` items. */
export const listField = (max: number, each: number, noun: string) =>
  z
    .string()
    .default("")
    .transform(splitList)
    .refine((v) => v.length <= max, `Add at most ${max} ${noun}.`)
    .refine((v) => v.every((i) => i.length <= each), `Each item can be at most ${each} characters.`);

/** "5,000", "₹ 5000", "5000.00" -> "5000". Anything else is left as is and fails the check. */
export const cleanNumber = (input: string) => input.replace(/[₹,\s]/g, "").replace(/\.0+$/, "");

/** An optional whole or decimal number typed into a box. Empty means "not given" (undefined). */
export function optionalNumber(opts: { min: number; max: number; integer?: boolean; label: string }) {
  return z
    .string()
    .default("")
    .transform(cleanNumber)
    .refine((v) => v === "" || (opts.integer ? /^\d+$/.test(v) : /^\d+(\.\d+)?$/.test(v)), `Enter ${opts.label} as a number.`)
    .transform((v) => (v === "" ? undefined : Number(v)))
    .refine((n) => n === undefined || (n >= opts.min && n <= opts.max), `${opts.label[0].toUpperCase()}${opts.label.slice(1)} must be between ${opts.min} and ${opts.max}.`);
}

export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

export type RawParams = Record<string, string | string[] | undefined>;
export const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
