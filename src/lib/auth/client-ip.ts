import { isIP } from "node:net";

/**
 * Best-effort client IP. Only meaningful behind a proxy that overwrites these headers (Vercel and nginx do).
 * Rate limiting never depends on the IP alone, because it can be spoofed on a misconfigured host.
 */
export function getClientIp(headers: Pick<Headers, "get">): string {
  const candidates = [headers.get("x-real-ip"), headers.get("x-forwarded-for")?.split(",")[0]];
  for (const raw of candidates) {
    const value = raw?.trim();
    if (value && isIP(value)) return value;
  }
  return "unknown";
}
