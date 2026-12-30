import { describe, expect, it } from "vitest";
import { GRANTABLE_PERMISSIONS, PERMISSIONS, ROLES, can, isPermission, isRole, rolePermissions, userCan, type Permission, type Role } from "@/lib/permissions";

// The full intended matrix, written out by hand so a change to rolePermissions has to be a conscious edit here too.
const expected: Record<Role, Permission[]> = {
  super_admin: [...PERMISSIONS],
  admin: ["dashboard:view", "businesses:manage", "services:manage", "news:manage", "rentals:manage", "health:manage", "contacts:manage", "slides:manage", "classifieds:manage", "gold-rates:manage", "advertisements:manage"],
  editor: ["dashboard:view", "news:manage"],
  ad_manager: ["dashboard:view", "advertisements:manage"],
};

describe("role permission matrix", () => {
  for (const role of ROLES) {
    it(`${role} has exactly the intended permissions`, () => {
      for (const p of PERMISSIONS) expect(can(role, p), `${role} / ${p}`).toBe(expected[role].includes(p));
    });
  }
  it("only the Super Admin can manage users, settings and logs", () => {
    for (const p of ["users:manage", "settings:manage", "activity-logs:view"] as const) {
      expect(ROLES.filter((r) => can(r, p))).toEqual(["super_admin"]);
    }
  });
  it("every role can open the dashboard", () => {
    for (const r of ROLES) expect(can(r, "dashboard:view")).toBe(true);
  });
  it("rolePermissions covers every role", () => expect(Object.keys(rolePermissions).sort()).toEqual([...ROLES].sort()));
});

describe("extra permissions (privilege escalation guard)", () => {
  it("lets an Editor be granted rentals", () => {
    expect(can("editor", "rentals:manage")).toBe(false);
    expect(can("editor", "rentals:manage", ["rentals:manage"])).toBe(true);
    expect(userCan({ role: "editor", extraPermissions: ["rentals:manage"] }, "rentals:manage")).toBe(true);
  });
  it("an extra does not grant anything else", () => {
    expect(can("editor", "businesses:manage", ["rentals:manage"])).toBe(false);
  });
  it.each(["users:manage", "settings:manage", "activity-logs:view"] as const)("ignores %s even if it appears in the database extras", (p) => {
    expect(GRANTABLE_PERMISSIONS).not.toContain(p);
    for (const role of ["admin", "editor", "ad_manager"] as const) expect(can(role, p, [p])).toBe(false);
  });
  it("lets an Editor be granted health and buy & sell, and nothing else with it", () => {
    for (const p of ["health:manage", "classifieds:manage"] as const) {
      expect(GRANTABLE_PERMISSIONS).toContain(p);
      expect(can("editor", p)).toBe(false);
      expect(can("editor", p, [p])).toBe(true);
      expect(can("ad_manager", p)).toBe(false);
    }
    expect(can("editor", "classifieds:manage", ["health:manage"])).toBe(false);
  });
  it("treats missing extras as none", () => expect(userCan({ role: "editor" }, "rentals:manage")).toBe(false));
});

describe("type guards", () => {
  it("isRole", () => {
    expect(isRole("admin")).toBe(true);
    for (const bad of ["root", "", null, undefined, 1, {}, "ADMIN"]) expect(isRole(bad)).toBe(false);
  });
  it("isPermission", () => {
    expect(isPermission("news:manage")).toBe(true);
    for (const bad of ["news", "*", null, 3]) expect(isPermission(bad)).toBe(false);
  });
});