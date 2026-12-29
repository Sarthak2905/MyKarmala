/**
 * Slugs keep letters and combining marks from any script, so Marathi (Devanagari) titles stay readable.
 * Browsers percent-encode non-ASCII URLs; admins can edit a slug if they prefer an English one.
 */
export const SLUG_PATTERN = /^[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*$/u;
export const MAX_SLUG_LENGTH = 80;

export function slugify(input: string, maxLength = MAX_SLUG_LENGTH): string {
  const slug = input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g, "") // zero-width characters
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{M}\p{N}-]+/gu, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.slice(0, maxLength).replace(/-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= MAX_SLUG_LENGTH && SLUG_PATTERN.test(slug);
}

/**
 * Returns `base`, or `base-2`, `base-3`... until `exists` says the slug is free.
 * The caller's database unique index is still the final guard against races.
 */
export async function generateUniqueSlug(
  title: string,
  exists: (slug: string) => Promise<boolean>,
  options: { fallback?: string; maxAttempts?: number } = {},
): Promise<string> {
  const { fallback = "item", maxAttempts = 50 } = options;
  const base = slugify(title) || fallback;
  if (!(await exists(base))) return base;

  for (let n = 2; n <= maxAttempts; n++) {
    const suffix = `-${n}`;
    const candidate = slugify(base, MAX_SLUG_LENGTH - suffix.length) + suffix;
    if (!(await exists(candidate))) return candidate;
  }
  const random = Math.random().toString(36).slice(2, 8);
  return `${slugify(base, MAX_SLUG_LENGTH - random.length - 1)}-${random}`;
}

/** A slug from the address bar. Marathi slugs can arrive percent-encoded ("%E0%A4..."), so decode them once; a broken escape gives "" (not found) instead of an error. */
export function decodeSlug(raw: string): string {
  if (!raw.includes("%")) return raw;
  try {
    return decodeURIComponent(raw).normalize("NFC");
  } catch {
    return "";
  }
}