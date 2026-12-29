/** Short text for cards: the first `max` characters, cut at a space, with an ellipsis when shortened. */
export function summarize(text: string, max = 90): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Stable 0-3 value from a slug, so each placeholder picture keeps its colour between visits. */
export function toneFor(slug: string): number {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return hash % 4;
}
