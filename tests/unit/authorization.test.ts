import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb, seedUser } from "../setup/fake-models";
import { expectRedirect, mockRequest, nextHeadersMock, nextNavigationMock, resetMockRequest } from "../setup/next-mocks";
import { SESSION_COOKIE } from "@/lib/auth/token";
import { PERMISSIONS, ROLES, can } from "@/lib/permissions";
import type { AuthUser } from "@/lib/auth/types";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
vi.mock("next/headers", () => nextHeadersMock());
vi.mock("next/navigation", () => nextNavigationMock());

const dal = await import("@/lib/auth/dal");
const { createSessionRecord } = await import("@/lib/auth/sessions");
const { logActivity } = await import("@/lib/auth/audit");

async function signInAs(role: string, extraPermissions: string[] = []) {
  const { id } = await seedUser({ role, extraPermissions, email: `${role}@example.com` });
  const { token } = await createSessionRecord(id);
  mockRequest.cookies.set(SESSION_COOKIE, token);
  return id;
}

beforeEach(() => {
  resetFakeDb();
  resetMockRequest();
});

describe("requirePermission (pages)", () => {
  it("sends anonymous visitors to the login page", async () => {
    expect(await expectRedirect(() => dal.requirePermission("dashboard:view"))).toBe("/admin/login");
  });
  it("sends a forged or garbage cookie to login", async () => {
    mockRequest.cookies.set(SESSION_COOKIE, "a".repeat(43));
    expect(await expectRedirect(() => dal.requirePermission("dashboard:view"))).toBe("/admin/login");
  });
  it("sends a user without the permission to the forbidden page", async () => {
    await signInAs("editor");
    expect(await expectRedirect(() => dal.requirePermission("users:manage"))).toBe("/admin/forbidden");
  });
  it("returns the user when allowed", async () => {
    await signInAs("admin");
    expect(await dal.requirePermission("businesses:manage")).toMatchObject({ role: "admin" });
  });
});

describe("authorize (server actions)", () => {
  it("throws Unauthorized with no session", async () => {
    await expect(dal.authorize("news:manage")).rejects.toThrow("Unauthorized");
  });
  it("throws Forbidden for a role without the permission", async () => {
    await signInAs("ad_manager");
    await expect(dal.authorize("news:manage")).rejects.toThrow("Forbidden");
  });
  it("allows exactly what the role matrix says, for every role and permission", async () => {
    for (const role of ROLES) {
      resetFakeDb();
      resetMockRequest();
      await signInAs(role);
      for (const permission of PERMISSIONS) {
        const result = dal.authorize(permission);
        if (can(role, permission)) await expect(result, `${role} should have ${permission}`).resolves.toBeTruthy();
        else await expect(result, `${role} must NOT have ${permission}`).rejects.toThrow("Forbidden");
      }
    }
  });
  it("honours a per-user extra permission, but only the grantable ones", async () => {
    await signInAs("editor", ["rentals:manage", "users:manage"]);
    await expect(dal.authorize("rentals:manage")).resolves.toBeTruthy();
    await expect(dal.authorize("users:manage")).rejects.toThrow("Forbidden"); // cannot be self-escalated through the database field
  });
  it("a demotion takes effect on the very next call (no privilege kept from an old session)", async () => {
    await signInAs("admin");
    await expect(dal.authorize("businesses:manage")).resolves.toBeTruthy();
    await fakeModels.User.updateOne({ _id: fakeModels.User.docs[0]._id }, { $set: { role: "editor" } });
    await expect(dal.authorize("businesses:manage")).rejects.toThrow("Forbidden");
  });
  it("a deactivated user is rejected immediately", async () => {
    await signInAs("super_admin");
    await fakeModels.User.updateOne({ _id: fakeModels.User.docs[0]._id }, { $set: { isActive: false } });
    await expect(dal.authorize("dashboard:view")).rejects.toThrow("Unauthorized");
  });
});

describe("assertVillageAccess (IDOR guard)", () => {
  const user = (villageId: string | null): AuthUser => ({ id: "u", name: "n", email: "e@x.com", role: "admin", extraPermissions: [], villageId });
  it("lets a village-scoped user act only inside their village", () => {
    expect(() => dal.assertVillageAccess(user("v1"), "v1")).not.toThrow();
    expect(() => dal.assertVillageAccess(user("v1"), "v2")).toThrow("Forbidden");
  });
  it("lets an all-villages user act anywhere", () => {
    expect(() => dal.assertVillageAccess(user(null), "v9")).not.toThrow();
  });
});

describe("logActivity", () => {
  it("writes an entry", async () => {
    await logActivity({ action: "x.y", summary: "hello", ip: "1.1.1.1" });
    expect(fakeModels.ActivityLog.docs[0]).toMatchObject({ action: "x.y", summary: "hello", ip: "1.1.1.1", actorName: "" });
  });
  it("truncates long summaries", async () => {
    await logActivity({ action: "x", summary: "a".repeat(1000) });
    expect((fakeModels.ActivityLog.docs[0].summary as string).length).toBe(300);
  });
  it("never throws, even if the database write fails", async () => {
    vi.spyOn(fakeModels.ActivityLog, "create").mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(logActivity({ action: "x" })).resolves.toBeUndefined();
  });
});
