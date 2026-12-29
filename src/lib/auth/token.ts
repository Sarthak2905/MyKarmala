// No "server-only" here: proxy.ts also imports this file.
import { createHash, randomBytes } from "node:crypto";

// "__Host-" cookies must be Secure, path=/ and have no Domain, so another subdomain cannot overwrite them.
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-jlh_session" : "jlh_session";
export const SESSION_IDLE_MS = 8 * 60 * 60 * 1000; // signed out after 8 hours of inactivity
export const SESSION_ABSOLUTE_MS = 24 * 60 * 60 * 1000; // and always after 24 hours
export const SESSION_REFRESH_AFTER_MS = 10 * 60 * 1000; // only write to the database every 10 minutes

/** 32 random bytes as base64url = 43 characters. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isWellFormedToken(value: string | undefined | null): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}
