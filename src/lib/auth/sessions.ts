import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { Session, User } from "@/models";
import { isPermission } from "@/lib/permissions";
import { SESSION_ABSOLUTE_MS, SESSION_IDLE_MS, SESSION_REFRESH_AFTER_MS, generateToken, hashToken, isWellFormedToken } from "./token";
import type { AuthUser } from "./types";

/** Create a session row and return the raw token to put in the cookie. Only its hash is stored. */
export async function createSessionRecord(userId: string, meta: { ip?: string; userAgent?: string } = {}) {
  await connectDB();
  const token = generateToken();
  const now = Date.now();
  await Session.create({
    userId: new Types.ObjectId(userId),
    tokenHash: hashToken(token),
    expiresAt: new Date(now + SESSION_IDLE_MS),
    absoluteExpiresAt: new Date(now + SESSION_ABSOLUTE_MS),
    lastSeenAt: new Date(now),
    ip: meta.ip,
    userAgent: meta.userAgent?.slice(0, 200),
  });
  return { token, expiresAt: new Date(now + SESSION_ABSOLUTE_MS) };
}

/**
 * Turn a cookie token into the current user, or null.
 * The role, active flag and extra permissions are read from the database on every call,
 * so deactivating or demoting someone takes effect on their very next request.
 */
export async function resolveSession(rawToken: string | undefined | null): Promise<AuthUser | null> {
  if (!isWellFormedToken(rawToken)) return null;
  await connectDB();
  const tokenHash = hashToken(rawToken);
  const session = await Session.findOne({ tokenHash });
  if (!session) return null;

  const now = Date.now();
  if (session.expiresAt.getTime() <= now || session.absoluteExpiresAt.getTime() <= now) {
    await Session.deleteOne({ _id: session._id });
    return null;
  }

  const user = await User.findById(session.userId);
  if (!user || !user.isActive) {
    await Session.deleteMany({ userId: session.userId });
    return null;
  }

  // Slide the idle timeout forward, but never past the absolute limit, and not on every request.
  if (now - session.lastSeenAt.getTime() > SESSION_REFRESH_AFTER_MS) {
    const expiresAt = new Date(Math.min(now + SESSION_IDLE_MS, session.absoluteExpiresAt.getTime()));
    await Session.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date(now), expiresAt } });
  }

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    extraPermissions: (user.extraPermissions ?? []).filter(isPermission),
    villageId: user.villageId ? String(user.villageId) : null,
  };
}

export async function revokeSessionByToken(rawToken: string | undefined | null): Promise<void> {
  if (!isWellFormedToken(rawToken)) return;
  await connectDB();
  await Session.deleteOne({ tokenHash: hashToken(rawToken) });
}

/** Sign a user out everywhere (password reset, deactivation, "log out all devices"). */
export async function revokeAllSessions(userId: string): Promise<number> {
  await connectDB();
  const result = await Session.deleteMany({ userId: new Types.ObjectId(userId) });
  return result.deletedCount ?? 0;
}
