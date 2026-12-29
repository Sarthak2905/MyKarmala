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
