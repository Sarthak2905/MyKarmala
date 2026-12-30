import { phoneticPattern } from "@/lib/search-phonetic";
import { alternativesFor } from "@/lib/search-words";

const MAX_SEARCH_LENGTH = 50;

/** Escape characters that have a meaning inside a regular expression, so user text is matched literally. */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
}

/** Trim, collapse spaces and cap the length of a search box value. Returns undefined when nothing is left. */
export function normalizeSearch(input: unknown): string | undefined {
  if (typeof input !== "string") return undefined;
  const value = input.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, MAX_SEARCH_LENGTH);
  return value || undefined;
}

/**
 * The pattern every search box uses. It matches what was typed, and also the other spelling of each known word:
 * "tractor" also finds "ट्रॅक्टर", "ghar" finds "घर", and Marathi finds listings written in English letters.
 * Names the dictionary does not know are matched by how they sound (see search-phonetic.ts); anything typed is always still matched exactly as typed, so nothing that worked before stops working.
 */
export function searchRegex(q: string): RegExp {
  const words = q.split(" ");
  let changed = false;
  const parts = words.map((w) => {
    const alts = alternativesFor(w).map(escapeRegex);
    const sounds = phoneticPattern(w);
    if (alts.length === 0 && !sounds) return escapeRegex(w);
    changed = true;
    return `(?:${[escapeRegex(w), ...alts, ...(sounds ? [sounds] : [])].join("|")})`;
  });
  const whole = escapeRegex(q);
  // Words of a name may have other words between them ("शुभम झेरॉक्स अँड जनरल स्टोअर्स" for "shubham xerox general stores"), so up to two are allowed in between.
  return new RegExp(changed ? `${whole}|${parts.join("\\s+(?:\\S+\\s+){0,2}")}` : whole, "i");
}

/** Plain-text version of the same idea, for lists that are filtered in code instead of in the database. */
export function matchesSearch(text: string, q: string): boolean {
  return searchRegex(q).test(text);
}