import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb, seedUser } from "../setup/fake-models";
import type { AuthUser } from "@/lib/auth/types";
import type { Permission, Role } from "@/lib/permissions";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);

/** Repository stand-in that reads and writes the same fake User collection the account code uses. */
type U = { _id: unknown; name: string; email: string; role: Role; extraPermissions: Permission[]; isActive: boolean };
const dto = (u: U) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, extraPermissions: [...u.extraPermissions], isActive: u.isActive, lastLoginAt: null, createdAt: "" });
const find = (id: string) => fakeModels.User.docs.find((d) => String(d._id) === id) as unknown as U | undefined;
vi.mock("@/server/repositories/user-repository", () => ({
  listUsers: async () => fakeModels.User.docs.map((d) => dto(d as unknown as U)),
  findUserById: async (id: string) => { const u = find(id); return u ? dto(u) : null; },
  updateUserById: async (id: string, patch: Partial<U>) => { const u = find(id); if (!u) return null; Object.assign(u, patch); return dto(u); },
  countActiveSuperAdmins: async () => fakeModels.User.docs.filter((d) => d.role === "super_admin" && d.isActive).length,
}));

const svc = await import("@/server/services/user-service");
const { createSessionRecord, resolveSession } = await import("@/lib/auth/sessions");
const { isResetTokenUsable } = await import("@/lib/auth/password-reset");
const { ConflictError, ForbiddenError, NotFoundError } = await import("@/server/errors");

const asActor = (u: { id: string }, role: Role): AuthUser => ({ id: u.id, name: "Actor", email: `${role}@example.com`, role, extraPermissions: [], villageId: null });
const logs = () => fakeModels.ActivityLog.docs.map((d) => d.action);

let boss: AuthUser;
beforeEach(async () => {
  resetFakeDb();
  const { id } = await seedUser({ role: "super_admin", email: "boss@example.com" });
  boss = asActor({ id }, "super_admin");
});

const invite = (over: Record<string, unknown> = {}) => ({ name: "रवी पाटील", email: "ravi@example.com", role: "editor" as Role, extraPermissions: [] as Permission[], ...over });

describe("permissions", () => {
  it.each(["admin", "editor", "ad_manager"] as const)("%s cannot manage users", async (role) => {
    const actor = asActor({ id: "1".repeat(24) }, role);
    await expect(svc.listUsersForAdmin(actor)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.inviteUser(actor, invite())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.updateUser(actor, boss.id, { name: "x y", role: "admin", extraPermissions: [] })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.setUserActive(actor, boss.id, false)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.createResetLink(actor, boss.id)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("cleanExtras", () => {
  it("drops non-grantable permissions, duplicates and ones the role already has", () => {
    expect(svc.cleanExtras("editor", ["news:manage", "rentals:manage", "rentals:manage", "users:manage", "settings:manage", "activity-logs:view", "dashboard:view"])).toEqual(["rentals:manage"]);
    expect(svc.cleanExtras("admin", ["news:manage", "advertisements:manage"])).toEqual([]);
  });
});

describe("inviteUser", () => {
  it("creates the account with an unusable password and returns a working one-time link token", async () => {
    const { user, token } = await svc.inviteUser(boss, invite());
    expect(user.email).toBe("ravi@example.com");
    const stored = fakeModels.User.docs.find((d) => d.email === "ravi@example.com")!;
    expect(String(stored.passwordHash)).not.toContain("ravi");
    expect(await isResetTokenUsable(token)).toBe(true);
    expect(logs()).toContain("user.create");
  });
  it("the audit entry never contains the token", async () => {
    const { token } = await svc.inviteUser(boss, invite());
    expect(JSON.stringify(fakeModels.ActivityLog.docs)).not.toContain(token);
  });
  it("the link lasts 24 hours", async () => {
    const { expiresAt } = await svc.inviteUser(boss, invite());
    const hours = (expiresAt.getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(23.9);
    expect(hours).toBeLessThanOrEqual(24);
  });
  it("saves only grantable extras that the role lacks", async () => {
    await svc.inviteUser(boss, invite({ extraPermissions: ["rentals:manage", "users:manage", "news:manage"] }));
    expect(fakeModels.User.docs.find((d) => d.email === "ravi@example.com")?.extraPermissions).toEqual(["rentals:manage"]);
  });
  it("a duplicate email is a friendly conflict on the email field, case-insensitively", async () => {
    await svc.inviteUser(boss, invite());
    await expect(svc.inviteUser(boss, invite({ email: "RAVI@example.com" }))).rejects.toMatchObject({ field: "email" });
    await expect(svc.inviteUser(boss, invite({ email: "RAVI@example.com" }))).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("updateUser: lock-out guards", () => {
  it("cannot change your own role or extra permissions", async () => {
    await expect(svc.updateUser(boss, boss.id, { name: "Boss", role: "admin", extraPermissions: [] })).rejects.toBeInstanceOf(ConflictError);
    // A Super Admin already has every permission, so "extras" for them are cleaned to nothing and change nothing.
    await expect(svc.updateUser(boss, boss.id, { name: "Boss", role: "super_admin", extraPermissions: ["rentals:manage"] })).resolves.toMatchObject({ extraPermissions: [] });
    expect(find(boss.id)?.role).toBe("super_admin");
  });
  it("but can rename yourself", async () => {
    await expect(svc.updateUser(boss, boss.id, { name: "नवीन नाव", role: "super_admin", extraPermissions: [] })).resolves.toMatchObject({ name: "नवीन नाव" });
  });
  it("cannot demote the last active super admin", async () => {
    const { id } = await seedUser({ role: "admin", email: "admin@example.com" });
    const other = asActor({ id }, "super_admin"); // pretend a second super admin is acting; the only super admin in the DB is `boss`
    await expect(svc.updateUser(other, boss.id, { name: "Boss", role: "admin", extraPermissions: [] })).rejects.toBeInstanceOf(ConflictError);
    expect(find(boss.id)?.role).toBe("super_admin");
  });
  it("can demote a super admin when another active one exists", async () => {
    const second = await seedUser({ role: "super_admin", email: "second@example.com" });
    await expect(svc.updateUser(boss, second.id, { name: "Second", role: "admin", extraPermissions: [] })).resolves.toMatchObject({ role: "admin" });
    expect(logs()).toContain("user.update");
  });
  it("a deactivated super admin does not count as 'another one'", async () => {
    const second = await seedUser({ role: "super_admin", email: "second@example.com", isActive: false });
    void second;
    const third = await seedUser({ role: "admin", email: "t@example.com" });
    await expect(svc.updateUser(asActor({ id: third.id }, "super_admin"), boss.id, { name: "Boss", role: "admin", extraPermissions: [] })).rejects.toBeInstanceOf(ConflictError);
  });
  it("promotes an editor and cleans extras for the new role", async () => {
    const e = await seedUser({ role: "editor", email: "e@example.com" });
    const u = await svc.updateUser(boss, e.id, { name: "E User", role: "admin", extraPermissions: ["news:manage", "users:manage"] });
    expect(u.role).toBe("admin");
    expect(u.extraPermissions).toEqual([]);
  });
  it("unknown user is 'not found'", async () => expect(svc.updateUser(boss, "9".repeat(24), { name: "Nobody", role: "editor", extraPermissions: [] })).rejects.toBeInstanceOf(NotFoundError));
});

describe("setUserActive", () => {
  it("cannot deactivate yourself", async () => {
    await expect(svc.setUserActive(boss, boss.id, false)).rejects.toBeInstanceOf(ConflictError);
    expect(find(boss.id)?.isActive).toBe(true);
  });
  it("cannot deactivate the last active super admin", async () => {
    const { id } = await seedUser({ role: "admin", email: "t@example.com" });
    await expect(svc.setUserActive(asActor({ id }, "super_admin"), boss.id, false)).rejects.toBeInstanceOf(ConflictError);
  });
  it("deactivating signs the person out everywhere at once", async () => {
    const e = await seedUser({ role: "editor", email: "e@example.com" });
    const { token } = await createSessionRecord(e.id);
    expect(await resolveSession(token)).not.toBeNull();
    await svc.setUserActive(boss, e.id, false);
    expect(find(e.id)?.isActive).toBe(false);
    expect(await resolveSession(token)).toBeNull();
    expect(logs()).toContain("user.deactivate");
  });
  it("reactivating works and is logged", async () => {
    const e = await seedUser({ role: "editor", email: "e@example.com", isActive: false });
    await svc.setUserActive(boss, e.id, true);
    expect(find(e.id)?.isActive).toBe(true);
    expect(logs()).toContain("user.activate");
  });
  it("deactivating someone who is already inactive is harmless", async () => {
    const e = await seedUser({ role: "editor", email: "e@example.com", isActive: false });
    await expect(svc.setUserActive(boss, e.id, false)).resolves.toBeTruthy();
  });
});

describe("createResetLink", () => {
  it("makes a usable token for an active user and logs it without the token", async () => {
    const e = await seedUser({ role: "editor", email: "e@example.com" });
    const { token } = await svc.createResetLink(boss, e.id);
    expect(await isResetTokenUsable(token)).toBe(true);
    expect(logs()).toContain("user.reset_link");
    expect(JSON.stringify(fakeModels.ActivityLog.docs)).not.toContain(token);
  });
  it("refuses for a deactivated account and for an unknown one", async () => {
    const e = await seedUser({ role: "editor", email: "e@example.com", isActive: false });
    await expect(svc.createResetLink(boss, e.id)).rejects.toBeInstanceOf(ConflictError);
    await expect(svc.createResetLink(boss, "9".repeat(24))).rejects.toBeInstanceOf(NotFoundError);
  });
});
