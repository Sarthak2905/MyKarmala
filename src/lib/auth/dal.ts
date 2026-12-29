import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "./token";
import { resolveSession } from "./sessions";
import { userCan, type Permission } from "@/lib/permissions";
import type { AuthUser } from "./types";

/** Current admin user, read from the database session. Cached per request. */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => resolveSession((await cookies()).get(SESSION_COOKIE)?.value));

/** Use at the top of every admin PAGE. Layouts do not re-run on client navigation, so never rely on them alone. */
export async function requirePermission(permission: Permission) {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (!userCan(user, permission)) redirect("/admin/forbidden");
  return user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  return user;
}

/** Use at the top of every sensitive SERVER ACTION or API handler. Throws instead of redirecting. */
export async function authorize(permission: Permission) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  if (!userCan(user, permission)) throw new Error("Forbidden");
  return user;
}

/**
 * Village scope check. A user tied to one village may only touch that village; a null villageId means "all villages".
 * Call this whenever an action receives a villageId or loads a record by id.
 */
export function assertVillageAccess(user: AuthUser, villageId: string) {
  if (user.villageId !== null && user.villageId !== villageId) throw new Error("Forbidden");
}
