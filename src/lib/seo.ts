import { site } from "@/lib/site";

/**
 * JSON-LD is written inside a <script> tag, so "<" is escaped: a headline such as "</script><script>..." can never close the tag.
 * U+2028 and U+2029 are escaped too because older parsers treat them as line breaks inside strings.
 */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

/** Absolute address for a path on this site. */
export function absoluteUrl(path: string): string {
  return `${site.url.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Page description for search results: one line, at most `max` characters. */
export function metaDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export const SITEMAP_LIMIT = 2000;
