/**
 * Security headers for every response. Kept free of Next.js imports so it can be unit-tested and used from next.config.ts.
 *
 * Content-Security-Policy honesty note: script-src still contains 'unsafe-inline'. Next.js needs inline scripts to start the page,
 * and the only way to remove 'unsafe-inline' is a per-request nonce, which makes every page dynamic (no static/ISR caching, slower and costlier).
 * Everything else is locked down: no plugins, no framing, no foreign scripts, pictures only from this site and our media domain, forms only to this site.
 */
export type HeaderPair = { key: string; value: string };

export function mediaOrigin(baseUrl: string | undefined): string | null {
  if (!baseUrl || !URL.canParse(baseUrl)) return null;
  const url = new URL(baseUrl);
  return url.protocol === "https:" ? url.origin : null;
}

export function buildCsp({ isProd, media }: { isProd: boolean; media: string | null }): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${media ? ` ${media}` : ""}`,
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (isProd) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export function buildSecurityHeaders({ isProd, mediaBaseUrl }: { isProd: boolean; mediaBaseUrl?: string }): HeaderPair[] {
  const headers: HeaderPair[] = [
    { key: "Content-Security-Policy", value: buildCsp({ isProd, media: mediaOrigin(mediaBaseUrl) }) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  // HSTS only in production: on http://localhost it would make the browser refuse plain http for a year.
  if (isProd) headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
  return headers;
}
