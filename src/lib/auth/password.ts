import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";

// Cost 12 is about 250 ms per hash. Tests use the minimum so the suite stays fast.
const COST = process.env.NODE_ENV === "test" ? 4 : 12;

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_BYTES = 72; // bcrypt silently ignores everything after 72 bytes, so longer passwords are rejected

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

let dummyHash: Promise<string> | undefined;
/** A real hash of a random value. Compared against when the user does not exist, so timing does not reveal valid emails. */
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  return dummyHash;
}

/** A password nobody knows, for accounts that must set their own through a setup link. */
export function hashUnusablePassword(): Promise<string> {
  return hashPassword(randomBytes(32).toString("base64url"));
}

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .refine((v) => Buffer.byteLength(v, "utf8") <= PASSWORD_MAX_BYTES, `Use at most ${PASSWORD_MAX_BYTES} bytes (about 72 English characters).`)
  .refine((v) => new Set(v).size >= 5, "Use a password with more variety.");

/** Extra checks that need the account email. Returns an error message or null. */
export function checkPasswordAgainstEmail(password: string, email: string): string | null {
  const local = email.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && password.toLowerCase().includes(local)) return "Do not include your email name in the password.";
  return null;
}
