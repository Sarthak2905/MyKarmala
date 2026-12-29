import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb } from "../setup/fake-models";
import type { AuthUser } from "@/lib/auth/types";
import type { ServiceDTO } from "@/types/service";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);

const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));

/** In-memory stand-in for the repository. It scopes everything by villageId, like the real one. */
const db = { rows: [] as (ServiceDTO & { villageId: string })[], seq: 0 };
const nextId = () => (++db.seq).toString(16).padStart(24, "0");

vi.mock("@/server/repositories/service-repository", () => ({
  // Return copies, like the real repository, so a later update cannot change what the service already read.
  findServiceById: async (v: string, id: string) => {
    const row = db.rows.find((s) => s.villageId === v && s.id === id);
    return row ? { ...row } : null;
  },
  serviceSlugExists: async (v: string, slug: string, ex?: string) => db.rows.some((s) => s.villageId === v && s.slug === slug && s.id !== ex),
  insertService: async (v: string, data: Record<string, unknown>) => {
    const row = { id: nextId(), villageId: v, categoryLabel: "x", images: [], createdAt: "", updatedAt: "", ...data, publishedAt: data.publishedAt ? (data.publishedAt as Date).toISOString() : null } as unknown as ServiceDTO & { villageId: string };
    db.rows.push(row);
    return { ...row };
  },
  updateServiceById: async (v: string, id: string, data: Record<string, unknown>) => {
    const row = db.rows.find((s) => s.villageId === v && s.id === id);
    if (!row) return null;
    Object.assign(row, data, data.publishedAt !== undefined ? { publishedAt: data.publishedAt ? (data.publishedAt as Date).toISOString() : null } : {});
    return { ...row };
  },
  deleteServiceById: async (v: string, id: string) => {
    const i = db.rows.findIndex((s) => s.villageId === v && s.id === id);
    if (i < 0) return false;
    db.rows.splice(i, 1);
    return true;
  },
  listAdminServices: async (v: string) => ({ items: db.rows.filter((s) => s.villageId === v), total: db.rows.length }),
}));

const svc = await import("@/server/services/service-service");
const { ConflictError, ForbiddenError, NotFoundError } = await import("@/server/errors");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const editor: AuthUser = { ...admin, role: "editor" };
const adManager: AuthUser = { ...admin, role: "ad_manager" };

const input = (over: Record<string, unknown> = {}) => ({
  providerName: "राम इलेक्ट्रिशियन", category: "electrician", description: "", phone: "9876543210", whatsapp: "", address: "", serviceAreas: [] as string[], gaon: "",
  status: "draft" as const, slug: "", ...over,
});
const logs = () => fakeModels.ActivityLog.docs.map((d) => d.action);

beforeEach(() => {
  resetFakeDb();
  db.rows = [];
  db.seq = 0;
});

describe("permissions", () => {
  it.each([["editor", editor], ["ad_manager", adManager]])("%s cannot manage services", async (_n, user) => {
    await expect(svc.createService(user, input())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.listServicesForAdmin(user, { status: "all", page: 1 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.deleteService(user, "1".repeat(24))).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.rows).toHaveLength(0);
  });
  it("an editor given the extra permission can manage", async () => {
    const e = { ...editor, extraPermissions: ["services:manage" as const] };
    await expect(svc.createService(e, input())).resolves.toBeTruthy();
  });
});

describe("createService", () => {
  it("creates a draft with a slug from the name, scoped to the actor's village, and logs it", async () => {
    const s = await svc.createService(admin, input());
    expect(s.slug).toBe("राम-इलेक्ट्रिशियन");
    expect(db.rows[0].villageId).toBe(V1);
    expect(s.publishedAt).toBeNull();
    expect(logs()).toContain("service.create");
  });
  it("sets publishedAt when created as published", async () => {
    expect((await svc.createService(admin, input({ status: "published" }))).publishedAt).not.toBeNull();
  });
  it("makes slugs unique within the village", async () => {
    const a = await svc.createService(admin, input());
    const b = await svc.createService(admin, input());
    expect(b.slug).toBe(`${a.slug}-2`);
  });
  it("rejects a custom slug that is taken", async () => {
    await svc.createService(admin, input({ slug: "ram" }));
    await expect(svc.createService(admin, input({ slug: "ram" }))).rejects.toMatchObject({ field: "slug" });
  });
  it("a slug may repeat in another village", async () => {
    await svc.createService(admin, input({ slug: "ram" }));
    await expect(svc.createService({ ...admin, villageId: V2 }, input({ slug: "ram" }))).resolves.toBeTruthy();
  });
});

describe("updateService", () => {
  it("keeps the slug when the name changes", async () => {
    const s = await svc.createService(admin, input({ providerName: "Old" }));
    const u = await svc.updateService(admin, s.id, input({ providerName: "New" }));
    expect(u.slug).toBe(s.slug);
    expect(u.providerName).toBe("New");
  });
  it("changes the slug only when asked, and not to a taken one", async () => {
    const a = await svc.createService(admin, input({ providerName: "A" }));
    const b = await svc.createService(admin, input({ providerName: "B" }));
    await expect(svc.updateService(admin, b.id, input({ providerName: "B", slug: a.slug }))).rejects.toBeInstanceOf(ConflictError);
    expect((await svc.updateService(admin, b.id, input({ providerName: "B", slug: "b-new" }))).slug).toBe("b-new");
  });
  it("keeps the original publishedAt when edited again", async () => {
    const s = await svc.createService(admin, input({ status: "published" }));
    const u = await svc.updateService(admin, s.id, input({ status: "published", providerName: "Renamed" }));
    expect(u.publishedAt).toBe(s.publishedAt);
  });
  it("cannot edit an archived service", async () => {
    const s = await svc.createService(admin, input());
    await svc.changeServiceStatus(admin, s.id, "archived");
    await expect(svc.updateService(admin, s.id, input())).rejects.toBeInstanceOf(ConflictError);
  });
  it("IDOR: an admin of village 2 cannot read, edit, publish or delete a village 1 service", async () => {
    const s = await svc.createService(admin, input());
    const other: AuthUser = { ...admin, villageId: V2 };
    await expect(svc.getServiceForAdmin(other, s.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.updateService(other, s.id, input())).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.changeServiceStatus(other, s.id, "published")).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.deleteService(other, s.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(db.rows[0].status).toBe("draft");
  });
});

describe("status changes", () => {
  it("publish, unpublish, archive, restore follow the allowed paths and are logged", async () => {
    const s = await svc.createService(admin, input());
    expect((await svc.changeServiceStatus(admin, s.id, "published")).publishedAt).not.toBeNull();
    expect((await svc.changeServiceStatus(admin, s.id, "draft")).status).toBe("draft");
    await svc.changeServiceStatus(admin, s.id, "archived");
    await expect(svc.changeServiceStatus(admin, s.id, "published")).rejects.toBeInstanceOf(ConflictError); // must restore first
    expect((await svc.changeServiceStatus(admin, s.id, "draft")).status).toBe("draft");
    expect(logs()).toEqual(expect.arrayContaining(["service.publish", "service.unpublish", "service.archive", "service.restore"]));
  });
  it("rejects a no-op change", async () => {
    const s = await svc.createService(admin, input());
    await expect(svc.changeServiceStatus(admin, s.id, "draft")).rejects.toBeInstanceOf(ConflictError);
  });
  it("cannot publish a draft that has no phone or WhatsApp number", async () => {
    const s = await svc.createService(admin, input({ phone: "", whatsapp: "" }));
    await expect(svc.changeServiceStatus(admin, s.id, "published")).rejects.toBeInstanceOf(ConflictError);
    expect(db.rows[0].status).toBe("draft");
    const w = await svc.createService(admin, input({ phone: "", whatsapp: "9876543210" }));
    await expect(svc.changeServiceStatus(admin, w.id, "published")).resolves.toMatchObject({ status: "published" });
  });
});

describe("deleteService", () => {
  it("only deletes archived services", async () => {
    const s = await svc.createService(admin, input({ status: "published" }));
    await expect(svc.deleteService(admin, s.id)).rejects.toBeInstanceOf(ConflictError);
    expect(db.rows).toHaveLength(1);
    await svc.changeServiceStatus(admin, s.id, "archived");
    await svc.deleteService(admin, s.id);
    expect(db.rows).toHaveLength(0);
    expect(logs()).toContain("service.delete");
  });
});

describe("village resolution", () => {
  it("a super admin without a village works in the default village", async () => {
    const sup: AuthUser = { ...admin, role: "super_admin", villageId: null };
    const s = await svc.createService(sup, input());
    expect(db.rows.find((x) => x.id === s.id)?.villageId).toBe(V1);
  });
});
