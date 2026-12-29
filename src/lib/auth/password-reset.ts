import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { PasswordReset, User } from "@/models";
import { generateToken, hashToken, isWellFormedToken } from "./token";
import { hashPassword, passwordSchema } from "./password";
import { revokeAllSessions } from "./sessions";

export const RESET_TTL_MINUTES = 60;

/** Make a one-time link token for a user. Older unused tokens for that user stop working. */
export async function createPasswordResetToken(userId: string, ttlMinutes = RESET_TTL_MINUTES) {
  await connectDB();
  const uid = new Types.ObjectId(userId);
  await PasswordReset.deleteMany({ userId: uid });
  const token = generateToken();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
  await PasswordReset.create({ userId: uid, tokenHash: hashToken(token), expiresAt, usedAt: null });
  return { token, expiresAt };
}

/** Look without using it up (lets the page say "this link has expired" before the form is filled in). */
export async function isResetTokenUsable(rawToken: string | undefined | null): Promise<boolean> {
  if (!isWellFormedToken(rawToken)) return false;
  await connectDB();
  const doc = await PasswordReset.findOne({ tokenHash: hashToken(rawToken), usedAt: null, expiresAt: { $gt: new Date() } });
  return Boolean(doc);
}

export type ResetResult = { ok: true; userId: string } | { ok: false; reason: "invalid_token" | "weak_password" };

/**
 * Set a new password from a one-time token.
 * The token is marked used in the same atomic step that checks it, so two requests cannot both succeed.
 * All of the user's sessions are revoked, so anyone holding an old session is signed out.
 */
export async function resetPasswordWithToken(rawToken: string, newPassword: string): Promise<ResetResult> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, reason: "weak_password" };
  // Hash before touching the token, so valid and invalid tokens take the same time.
  const passwordHash = await hashPassword(parsed.data);
  if (!isWellFormedToken(rawToken)) return { ok: false, reason: "invalid_token" };

  await connectDB();
  const now = new Date();
  const claimed = await PasswordReset.findOneAndUpdate(
    { tokenHash: hashToken(rawToken), usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
  );
  if (!claimed) return { ok: false, reason: "invalid_token" };

  await User.updateOne({ _id: claimed.userId }, { $set: { passwordHash, passwordChangedAt: now, mustChangePassword: false } });
  await PasswordReset.deleteMany({ userId: claimed.userId });
  await revokeAllSessions(String(claimed.userId));
  return { ok: true, userId: String(claimed.userId) };
}
