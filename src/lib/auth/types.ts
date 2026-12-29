import type { Permission, Role } from "@/lib/permissions";

/** The signed-in admin as seen by pages and actions. Always read fresh from the database, never from the cookie. */
export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  extraPermissions: Permission[];
  villageId: string | null;
};
