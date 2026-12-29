import "server-only";
import { logActivity } from "@/lib/auth/audit";
import { createPasswordResetToken } from "@/lib/auth/password-reset";
import { revokeAllSessions } from "@/lib/auth/sessions";
import type { AuthUser } from "@/lib/auth/types";
import { DuplicateEmailError, createUserRecord } from "@/lib/auth/users";
import { GRANTABLE_PERMISSIONS, rolePermissions, userCan, type Permission, type Role } from "@/lib/permissions";
import type { UserInput, UserUpdateInput } from "@/lib/validations/user";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/errors";
import * as repo from "@/server/repositories/user-repository";

/** Staff account management. Only people with users:manage (Super Admins). Every rule is enforced here, not in the page. */

export const INVITE_TTL_MINUTES = 24 * 60;

function guard(actor: AuthUser) {
  if (!userCan(actor, "users:manage")) throw new ForbiddenError();
}

/** Only grantable permissions the role does not already have. Anything else a form sends is dropped. */
export function cleanExtras(role: Role, extras: readonly Permission[]): Permission[] {
  const have = new Set(rolePermissions[role]);
  return [...new Set(extras)].filter((p) => GRANTABLE_PERMISSIONS.includes(p) && !have.has(p));
}

const audit = (actor: AuthUser, action: string, id: string, summary: string) => logActivity({ action, actor, villageId: actor.villageId, entityType: "User", entityId: id, summary });

export async function listUsersForAdmin(actor: AuthUser) {
  guard(actor);
  return repo.listUsers();
}

export async function getUserForAdmin(actor: AuthUser, id: string) {
  guard(actor);
  const user = await repo.findUserById(id);
  if (!user) throw new NotFoundError("User");
  return user;
}

/** Create an account and return a one-time setup link. The person chooses their own password; nobody ever sees it. */
export async function inviteUser(actor: AuthUser, input: UserInput) {
  guard(actor);
  try {
    const user = await createUserRecord({ name: input.name, email: input.email, role: input.role, villageId: actor.villageId, extraPermissions: cleanExtras(input.role, input.extraPermissions) });
    const { token, expiresAt } = await createPasswordResetToken(user.id, INVITE_TTL_MINUTES);
    await audit(actor, "user.create", user.id, `Created ${input.role} account for ${user.email}`);
    return { user, token, expiresAt };
  } catch (error) {
    if (error instanceof DuplicateEmailError) throw new ConflictError("A user with this email already exists.", "email");
    throw error;
  }
}

/** Last line of defence against locking everyone out: at least one active Super Admin must always remain. */
async function assertNotLastSuperAdmin(target: { id: string; role: Role; isActive: boolean }) {
  if (target.role === "super_admin" && target.isActive && (await repo.countActiveSuperAdmins()) <= 1) {
    throw new ConflictError("This is the only active Super Admin. Create or activate another one first.");
  }
}

export async function updateUser(actor: AuthUser, id: string, input: UserUpdateInput) {
  guard(actor);
  const target = await repo.findUserById(id);
  if (!target) throw new NotFoundError("User");
  const isSelf = target.id === actor.id;

  // Nobody changes their own role or permissions: it is the easiest way to lock yourself out (or, with a bug, to promote yourself).
  if (isSelf && (input.role !== target.role || cleanExtras(input.role, input.extraPermissions).join() !== target.extraPermissions.join())) {
    throw new ConflictError("You cannot change your own role or permissions. Ask another Super Admin.");
  }
  if (target.role === "super_admin" && input.role !== "super_admin") await assertNotLastSuperAdmin(target);

  const updated = await repo.updateUserById(id, { name: input.name, role: input.role, extraPermissions: cleanExtras(input.role, input.extraPermissions) });
  if (!updated) throw new NotFoundError("User");
  await audit(actor, "user.update", updated.id, `Updated ${updated.email} (role ${updated.role})`);
  return updated;
}

export async function setUserActive(actor: AuthUser, id: string, isActive: boolean) {
  guard(actor);
  const target = await repo.findUserById(id);
  if (!target) throw new NotFoundError("User");
  if (target.id === actor.id && !isActive) throw new ConflictError("You cannot deactivate your own account.");
  if (!isActive) await assertNotLastSuperAdmin(target);
  const updated = await repo.updateUserById(id, { isActive });
  if (!updated) throw new NotFoundError("User");
  if (!isActive) await revokeAllSessions(id); // signed out on the very next request
  await audit(actor, isActive ? "user.activate" : "user.deactivate", updated.id, `${isActive ? "Activated" : "Deactivated"} ${updated.email}`);
  return updated;
}

/** A fresh one-time link for someone who forgot their password. Older links stop working. */
export async function createResetLink(actor: AuthUser, id: string) {
  guard(actor);
  const target = await repo.findUserById(id);
  if (!target) throw new NotFoundError("User");
  if (!target.isActive) throw new ConflictError("Activate this account before creating a link.");
  const { token, expiresAt } = await createPasswordResetToken(target.id, 60);
  await audit(actor, "user.reset_link", target.id, `Created a password reset link for ${target.email}`);
  return { user: target, token, expiresAt };
}
