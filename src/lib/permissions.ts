export const ROLES = ["super_admin", "admin", "editor", "ad_manager"] as const;
export type Role = (typeof ROLES)[number];

export const roleLabels: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  editor: "Editor",
  ad_manager: "Advertisement Manager",
};

export const PERMISSIONS = [
  "dashboard:view",
  "businesses:manage",
  "services:manage",
  "news:manage",
  "rentals:manage",
  "health:manage",
  "classifieds:manage",
  "contacts:manage",
  "slides:manage",
  "gold-rates:manage",
  "advertisements:manage",
  "users:manage",
  "settings:manage",
  "activity-logs:view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const content: Permission[] = ["businesses:manage", "services:manage", "news:manage", "rentals:manage", "health:manage", "classifieds:manage", "contacts:manage", "slides:manage", "gold-rates:manage"];

/**
 * Who can do what. Change it here only; every page and server action reads this map.
 * - super_admin: everything
 * - admin: dashboard + all content + advertisements (no users, settings or logs)
 * - editor: dashboard + news only. A Super Admin can grant extra content permissions per user (see GRANTABLE_PERMISSIONS)
 * - ad_manager: dashboard + advertisements and payment status
 */
export const rolePermissions: Record<Role, readonly Permission[]> = {
  super_admin: PERMISSIONS,
  admin: ["dashboard:view", ...content, "advertisements:manage"],
  editor: ["dashboard:view", "news:manage"],
  ad_manager: ["dashboard:view", "advertisements:manage"],
};

/**
 * Permissions that may be granted to an individual user on top of their role.
 * Users, settings and logs are deliberately excluded so they can never be handed out one by one.
 */
export const GRANTABLE_PERMISSIONS: readonly Permission[] = [...content, "advertisements:manage"];

export type PermissionHolder = { role: Role; extraPermissions?: readonly Permission[] };

export function can(role: Role, permission: Permission, extra: readonly Permission[] = []): boolean {
  // A role that is not in the table (an old value left in the database) gets nothing, not even extras, and never crashes a page.
  const granted = (rolePermissions as Record<string, readonly Permission[] | undefined>)[role];
  if (!granted) return false;
  if (granted.includes(permission)) return true;
  // Extras are re-checked against the grantable list here, so a bad value in the database cannot escalate privileges.
  return GRANTABLE_PERMISSIONS.includes(permission) && extra.includes(permission);
}

export function userCan(user: PermissionHolder, permission: Permission): boolean {
  return can(user.role, permission, user.extraPermissions ?? []);
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (PERMISSIONS as readonly string[]).includes(value);
}