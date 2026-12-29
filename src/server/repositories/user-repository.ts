import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { isPermission, type Permission, type Role } from "@/lib/permissions";
import { User } from "@/models";

export type UserDTO = { id: string; name: string; email: string; role: Role; extraPermissions: Permission[]; isActive: boolean; lastLoginAt: string | null; createdAt: string };

type RawUser = { _id: Types.ObjectId; name: string; email: string; role: Role; extraPermissions?: string[]; isActive: boolean; lastLoginAt?: Date | null; createdAt: Date };

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);

const toDTO = (u: RawUser): UserDTO => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
  extraPermissions: (u.extraPermissions ?? []).filter(isPermission),
  isActive: u.isActive,
  lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
  createdAt: u.createdAt.toISOString(),
});

/** Staff accounts are few, so the whole list is returned (newest last, so the first Super Admin stays on top). The password hash is never selected. */
export async function listUsers(): Promise<UserDTO[]> {
  await connectDB();
  const docs = await User.find({}).sort({ createdAt: 1, _id: 1 }).limit(500).lean();
  return (docs as unknown as RawUser[]).map(toDTO);
}

export async function findUserById(id: string): Promise<UserDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await User.findById(_id).lean();
  return doc ? toDTO(doc as unknown as RawUser) : null;
}

export async function updateUserById(id: string, data: Partial<{ name: string; role: Role; extraPermissions: Permission[]; isActive: boolean }>): Promise<UserDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await User.findOneAndUpdate({ _id }, { $set: data }, { returnDocument: "after", runValidators: true }).lean();
  return doc ? toDTO(doc as unknown as RawUser) : null;
}

export async function countActiveSuperAdmins(): Promise<number> {
  await connectDB();
  return User.countDocuments({ role: "super_admin", isActive: true });
}
