import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb } from "../setup/fake-models";
import type { AuthUser } from "@/lib/auth/types";
import type { ClassifiedInput } from "@/lib/validations/classified";
import type { HealthInput } from "@/lib/validations/health";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));

type Row = Record<string, unknown> & { id: string; villageId: string; slug: string; status: string; images: unknown[]; publishedAt: string | null };
const store = { health: [] as Row[], market: [] as Row[], seq: 0 };
const nextId = () => (++store.seq).toString(16).padStart(24, "0");

function repoFor(key: "health" | "market", n: { find: string; slug: string; insert: string; update: string; del: string; list: string }) {
  const rows = () => store[key];
  return {
    [n.find]: async (v: string, id: string) => { const r = rows().find((x) => x.villageId === v && x.id === id); return r ? { ...r } : null; },
    [n.slug]: async (v: string, slug: string, ex?: string) => rows().some((x) => x.villageId === v && x.slug === slug && x.id !== ex),
    [n.insert]: async (v: string, data: Record<string, unknown>) => {
      const row = { id: nextId(), villageId: v, saleState: "available", ...data, publishedAt: data.publishedAt ? (data.publishedAt as Date).toISOString() : null } as unknown as Row;
      rows().push(row);
      return { ...row };
    },
    [n.update]: async (v: string, id: string, data: Record<string, unknown>) => {
      const row = rows().find((x) => x.villageId === v && x.id === id);
      if (!row) return null;
      Object.assign(row, data, data.publishedAt !== undefined ? { publishedAt: data.publishedAt ? (data.publishedAt as Date).toISOString() : null } : {});
      return { ...row };
    },
    [n.del]: async (v: string, id: string) => { const i = rows().findIndex((x) => x.villageId === v && x.id === id); if (i < 0) return false; rows().splice(i, 1); return true; },
    [n.list]: async (v: string) => ({ items: rows().filter((x) => x.villageId === v), total: rows().length }),
  };
}
vi.mock("@/server/repositories/health-repository", () => repoFor("health", { find: "findHealthById", slug: "healthSlugExists", insert: "insertHealth", update: "updateHealthById", del: "deleteHealthById", list: "listAdminHealth" }));
vi.mock("@/server/repositories/classified-repository", () => repoFor("market", { find: "findClassifiedById", slug: "classifiedSlugExists", insert: "insertClassified", update: "updateClassifiedById", del: "deleteClassifiedById", list: "listAdminClassifieds" }));

const health = await import("@/server/services/health-service");
const market = await import("@/server/services/classified-service");
const { ConflictError, ForbiddenError, NotFoundError } = await import("@/server/errors");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const editor: AuthUser = { ...admin, role: "editor" };
const adManager: AuthUser = { ...admin, role: "ad_manager" };
const other: AuthUser = { ...admin, villageId: V2 };
const logs = () => fakeModels.ActivityLog.docs.map((d) => d.action);

const healthIn = (over: Record<string, unknown> = {}) => ({ kind: "clinic", name: "पाटील दवाखाना", description: "", address: "", mapsUrl: "", phone: "9876543210", whatsapp: "", open24x7: false, openingHours: "", facilities: [], doctorName: "", specialization: "", schemes: [], ownerName: "", tests: [], ambulanceType: "", vehicleNumber: "", driverName: "", chargeType: "", chargeNote: "", status: "draft", slug: "", ...over }) as unknown as HealthInput;
const marketIn = (over: Record<string, unknown> = {}) => ({ category: "land_residential", title: "प्लॉट विक्रीसाठी", description: "", locality: "", ownerName: "", phone: "9876543210", whatsapp: "", price: undefined, negotiable: false, mapsUrl: "", saleState: "available", status: "draft", slug: "", ...over }) as unknown as ClassifiedInput;

beforeEach(() => {
  resetFakeDb();
  store.health = [];
  store.market = [];
  store.seq = 0;
});

describe("health permissions", () => {
  it.each([["editor", editor], ["ad_manager", adManager]])("%s cannot manage health listings", async (_n, user) => {
    await expect(health.createHealth(user, healthIn())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(health.listHealthForAdmin(user, { status: "all", page: 1 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(health.changeHealthStatus(user, "1".repeat(24), "published")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(health.deleteHealth(user, "1".repeat(24))).rejects.toBeInstanceOf(ForbiddenError);
    expect(store.health).toHaveLength(0);
  });
  it("an editor with the extra permission can", async () => {
    await expect(health.createHealth({ ...editor, extraPermissions: ["health:manage"] }, healthIn())).resolves.toBeTruthy();
    await expect(health.createHealth({ ...editor, extraPermissions: ["classifieds:manage"] }, healthIn())).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("health lifecycle", () => {
  it("creates a draft in the actor's village and logs it", async () => {
    const h = await health.createHealth(admin, healthIn());
    expect(store.health[0].villageId).toBe(V1);
    expect(h.publishedAt).toBeNull();
    expect(h.slug).toBeTruthy();
    expect(logs()).toContain("health.create");
  });
  it("two listings with the same name get different slugs", async () => {
    const a = await health.createHealth(admin, healthIn());
    const b = await health.createHealth(admin, healthIn());
    expect(a.slug).not.toBe(b.slug);
  });
  it("rejects a custom slug that is taken", async () => {
    await health.createHealth(admin, healthIn({ slug: "patil" }));
    await expect(health.createHealth(admin, healthIn({ slug: "patil" }))).rejects.toBeInstanceOf(ConflictError);
  });
  it("cannot publish without a phone", async () => {
    const h = await health.createHealth(admin, healthIn({ phone: "" }));
    await expect(health.changeHealthStatus(admin, h.id, "published")).rejects.toBeInstanceOf(ConflictError);
  });
  it("publish sets publishedAt once; archive then restore keeps it", async () => {
    const h = await health.createHealth(admin, healthIn());
    const p = await health.changeHealthStatus(admin, h.id, "published");
    expect(p.publishedAt).not.toBeNull();
    await health.changeHealthStatus(admin, h.id, "archived");
    const back = await health.changeHealthStatus(admin, h.id, "draft");
    expect(back.publishedAt).toBe(p.publishedAt);
    expect(logs()).toEqual(expect.arrayContaining(["health.publish", "health.archive", "health.restore"]));
  });
  it("only archived listings can be deleted", async () => {
    const h = await health.createHealth(admin, healthIn());
    await expect(health.deleteHealth(admin, h.id)).rejects.toBeInstanceOf(ConflictError);
    await health.changeHealthStatus(admin, h.id, "archived");
    await health.deleteHealth(admin, h.id);
    expect(store.health).toHaveLength(0);
    expect(logs()).toContain("health.delete");
  });
  it("an archived listing cannot be edited", async () => {
    const h = await health.createHealth(admin, healthIn());
    await health.changeHealthStatus(admin, h.id, "archived");
    await expect(health.updateHealth(admin, h.id, healthIn({ name: "नवे" }))).rejects.toBeInstanceOf(ConflictError);
  });
  it("another village cannot see, change or delete it", async () => {
    const h = await health.createHealth(admin, healthIn());
    await expect(health.getHealthForAdmin(other, h.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(health.changeHealthStatus(other, h.id, "published")).rejects.toBeInstanceOf(NotFoundError);
    await expect(health.deleteHealth(other, h.id)).rejects.toBeInstanceOf(NotFoundError);
    expect((await health.listHealthForAdmin(other, { status: "all", page: 1 })).items).toHaveLength(0);
  });
});

describe("classified permissions", () => {
  it.each([["editor", editor], ["ad_manager", adManager]])("%s cannot manage buy & sell", async (_n, user) => {
    await expect(market.createClassified(user, marketIn())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(market.setClassifiedSaleState(user, "1".repeat(24), "sold")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(market.deleteClassified(user, "1".repeat(24))).rejects.toBeInstanceOf(ForbiddenError);
    expect(store.market).toHaveLength(0);
  });
  it("an editor with the extra permission can", async () => {
    await expect(market.createClassified({ ...editor, extraPermissions: ["classifieds:manage"] }, marketIn())).resolves.toBeTruthy();
  });
});

describe("classified lifecycle", () => {
  it("creates in the actor's village and logs", async () => {
    const c = await market.createClassified(admin, marketIn());
    expect(store.market[0].villageId).toBe(V1);
    expect(c.publishedAt).toBeNull();
    expect(logs()).toContain("classified.create");
  });
  it("cannot publish without contact; WhatsApp alone is enough", async () => {
    const c = await market.createClassified(admin, marketIn({ phone: "", whatsapp: "" }));
    await expect(market.changeClassifiedStatus(admin, c.id, "published")).rejects.toBeInstanceOf(ConflictError);
    const w = await market.createClassified(admin, marketIn({ phone: "", whatsapp: "9876543210" }));
    await expect(market.changeClassifiedStatus(admin, w.id, "published")).resolves.toMatchObject({ status: "published" });
  });
  it("marks sold and available again, logging each", async () => {
    const c = await market.createClassified(admin, marketIn({ status: "published" }));
    expect((await market.setClassifiedSaleState(admin, c.id, "sold")).saleState).toBe("sold");
    expect((await market.setClassifiedSaleState(admin, c.id, "available")).saleState).toBe("available");
    expect(logs()).toEqual(expect.arrayContaining(["classified.sold", "classified.available"]));
  });
  it("cannot change the sale state of an archived listing", async () => {
    const c = await market.createClassified(admin, marketIn());
    await market.changeClassifiedStatus(admin, c.id, "archived");
    await expect(market.setClassifiedSaleState(admin, c.id, "sold")).rejects.toBeInstanceOf(ConflictError);
  });
  it("only archived listings can be deleted", async () => {
    const c = await market.createClassified(admin, marketIn());
    await expect(market.deleteClassified(admin, c.id)).rejects.toBeInstanceOf(ConflictError);
    await market.changeClassifiedStatus(admin, c.id, "archived");
    await market.deleteClassified(admin, c.id);
    expect(store.market).toHaveLength(0);
  });
  it("another village cannot touch it", async () => {
    const c = await market.createClassified(admin, marketIn());
    await expect(market.setClassifiedSaleState(other, c.id, "sold")).rejects.toBeInstanceOf(NotFoundError);
    await expect(market.updateClassified(other, c.id, marketIn())).rejects.toBeInstanceOf(NotFoundError);
    expect(store.market[0].saleState).toBe("available");
  });
  it("turns a duplicate-key race into a friendly conflict", async () => {
    const repo = await import("@/server/repositories/classified-repository");
    const spy = vi.spyOn(repo, "insertClassified").mockRejectedValueOnce(Object.assign(new Error("dup"), { code: 11000 }));
    await expect(market.createClassified(admin, marketIn())).rejects.toBeInstanceOf(ConflictError);
    spy.mockRestore();
  });
});
