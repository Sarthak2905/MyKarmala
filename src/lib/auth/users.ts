import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { User } from "@/models";
import { isPermission, type Permission, type Role } from "@/lib/permissions";
import { getDummyHash, hashUnusablePassword, verifyPassword } from "./password";
import type { AuthUser } from "./types";

/**
 * Check an email and password. Returns the user, or null for EVERY kind of failure
 * (unknown email, wrong password, inactive account) so callers can show one generic message.
 * One bcrypt comparison always runs, so response time does not reveal whether the email exists.
 */
export async function verifyCredentials(email: string, password: string): Promise<AuthUser | null> {
  // Defence in depth: callers validate with Zod, but an object such as { $ne: "" } must never reach a query.
  if (typeof email !== "string" || typeof password !== "string") return null;
  await connectDB();
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !passwordOk || !user.isActive) return null;
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    extraPermissions: (user.extraPermissions ?? []).filter(isPermission),
    villageId: user.villageId ? String(user.villageId) : null,
  };
}

export async function markLoggedIn(userId: string) {
  await connectDB();
  await User.updateOne({ _id: new Types.ObjectId(userId) }, { $set: { lastLoginAt: new Date() } });
}

export class DuplicateEmailError extends Error {
  constructor() {
    super("A user with this email already exists.");
    this.name = "DuplicateEmailError";
  }
}

/**
 * Create an account with an unusable password. The person sets their own through a one-time setup link
 * (see password-reset.ts), so no password is ever typed into a terminal, chat or spreadsheet.
 */
export async function createUserRecord(input: {
  name: string;
  email: string;
  role: Role;
  villageId?: string | null;
  extraPermissions?: Permission[];
}) {
  await connectDB();
  try {
    const user = await User.create({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash: await hashUnusablePassword(),
      role: input.role,
      villageId: input.villageId ? new Types.ObjectId(input.villageId) : null,
      extraPermissions: input.extraPermissions ?? [],
      isActive: true,
    });
    return { id: String(user._id), email: user.email, name: user.name, role: user.role };
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new DuplicateEmailError();
    throw error;
  }
}
