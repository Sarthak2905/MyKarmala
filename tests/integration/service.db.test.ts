import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Model, Types } from "mongoose";
import { startTestDb, type TestDb } from "../setup/db";
import { ActivityLog, Service, User, Village } from "@/models";
import { seedVillage } from "@/lib/db/seed";
import type { AuthUser } from "@/lib/auth/types";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));

const db: TestDb = await startTestDb();
if (!db.available) console.warn(`\n[integration:service] SKIPPED, no test database: ${db.reason}\n`);

describe.skipIf(!db.available)("service providers against a real MongoDB", () => {
  let repo: typeof import("@/server/repositories/service-repository");
  let svc: typeof import("@/server/services/service-service");
  let jeur: { id: string };
  let other: { id: string };
  let actor: AuthUser;
  let otherActor: AuthUser;

  beforeAll(async () => {
    vi.doMock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: jeur.id, slug: "jeur", name: "जेऊर" }) }));
    repo = await import("@/server/repositories/service-repository");
    svc = await import("@/server/services/service-service");
    for (const m of [Service, Village]) await m.syncIndexes();
  });
  afterAll(async () => db.stop());

  beforeEach(async () => {
    for (const m of [Service, Village, ActivityLog, User] as unknown as Model<unknown>[]) await m.deleteMany({});
    const a = await seedVillage({ slug: "jeur", name: "जेऊर", district: "d", state: "महाराष्ट्र" });
    const b = await seedVillage({ slug: "other", name: "दुसरे", district: "d", state: "महाराष्ट्र" });
    jeur = { id: String(a._id) };
    other = { id: String(b._id) };
    const u = await User.create({ name: "A", email: "a@example.com", role: "admin", passwordHash: "x".repeat(60) });
    actor = { id: String(u._id), name: "A", email: "a@example.com", role: "admin", extraPermissions: [], villageId: jeur.id };
    otherActor = { ...actor, villageId: other.id };
  });

  const input = (over: Record<string, unknown> = {}) => ({
    providerName: "राम इलेक्ट्रिशियन", category: "electrician", description: "", phone: "9876543210", whatsapp: "", address: "", serviceAreas: [] as string[], gaon: "",
    status: "published" as const, slug: "", ...over,
  });
  const pg = (n = 12) => ({ page: 1, pageSize: n, skip: 0, limit: n });
  const pub = (q: Record<string, unknown> = {}) => repo.listPublicServices(jeur.id, { sort: "newest", page: 1, ...q }, pg());

  it("only published services of this village are public", async () => {
    await svc.createService(actor, input({ providerName: "Visible" }));
    await svc.createService(actor, input({ providerName: "Draft one", status: "draft" }));
    const archived = await svc.createService(actor, input({ providerName: "Archived one" }));
    await svc.changeServiceStatus(actor, archived.id, "archived");
    await svc.createService(otherActor, input({ providerName: "Foreign" }));
    const { items, total } = await pub();
    expect(items.map((s) => s.providerName)).toEqual(["Visible"]);
    expect(total).toBe(1);
  });

  it("empty optional fields are accepted by the database", async () => {
    const s = await svc.createService(actor, input({ status: "draft", phone: "", whatsapp: "", address: "", description: "" }));
    expect(s.phone).toBe("");
  });

  it("a slug can repeat across villages but not inside one (unique index)", async () => {
    await svc.createService(actor, input({ slug: "ram" }));
    await svc.createService(otherActor, input({ slug: "ram" }));
    await expect(svc.createService(actor, input({ slug: "ram" }))).rejects.toMatchObject({ field: "slug" });
    expect(await Service.countDocuments({ slug: "ram" })).toBe(2);
  });

  it("detail by slug hides drafts and other villages", async () => {
    await svc.createService(actor, input({ status: "draft", slug: "hidden" }));
    await svc.createService(otherActor, input({ slug: "foreign" }));
    expect(await repo.getPublicServiceBySlug(jeur.id, "hidden")).toBeNull();
    expect(await repo.getPublicServiceBySlug(jeur.id, "foreign")).toBeNull();
    expect((await repo.getPublicServiceBySlug(other.id, "foreign"))?.providerName).toBe("राम इलेक्ट्रिशियन");
  });

  it("search is literal and finds names, descriptions and service areas, including Marathi", async () => {
    await svc.createService(actor, input({ providerName: "राम इलेक्ट्रिशियन", serviceAreas: ["केंदूर"] }));
    await svc.createService(actor, input({ providerName: "Plain plumber", category: "plumber", description: "pipe repair" }));
    expect((await pub({ q: "इलेक्ट्रिशियन" })).total).toBe(1);
    expect((await pub({ q: "केंदूर" })).total).toBe(1);
    expect((await pub({ q: "pipe" })).total).toBe(1);
    expect((await pub({ q: ".*" })).total).toBe(0);
    expect((await pub({ q: "(" })).total).toBe(0);
  });

  it("filters by service type and sorts newest first or by name", async () => {
    await svc.createService(actor, input({ providerName: "Beta", category: "plumber" }));
    await svc.createService(actor, input({ providerName: "Alpha", category: "electrician" }));
    await svc.createService(actor, input({ providerName: "Gamma", category: "plumber" }));
    expect((await pub({ category: "plumber" })).items.map((s) => s.providerName)).toEqual(["Gamma", "Beta"]);
    expect((await pub({ sort: "name" })).items.map((s) => s.providerName)).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("paginates with a correct total", async () => {
    for (let i = 0; i < 5; i++) await svc.createService(actor, input({ providerName: `Provider ${i}` }));
    const p2 = await repo.listPublicServices(jeur.id, { sort: "newest", page: 2 }, { page: 2, pageSize: 2, skip: 2, limit: 2 });
    expect(p2.total).toBe(5);
    expect(p2.items).toHaveLength(2);
    const p3 = await repo.listPublicServices(jeur.id, { sort: "newest", page: 3 }, { page: 3, pageSize: 2, skip: 4, limit: 2 });
    expect(p3.items).toHaveLength(1);
  });

  it("related services share the type, are published and exclude the current one", async () => {
    const a = await svc.createService(actor, input({ providerName: "A" }));
    await svc.createService(actor, input({ providerName: "B" }));
    await svc.createService(actor, input({ providerName: "C", status: "draft" }));
    await svc.createService(actor, input({ providerName: "D", category: "plumber" }));
    expect((await repo.listRelatedPublicServices(jeur.id, "electrician", a.id)).map((s) => s.providerName)).toEqual(["B"]);
  });

  it("IDOR: ids from another village cannot be read, changed or deleted, even through the repository", async () => {
    const s = await svc.createService(actor, input({ providerName: "Mine" }));
    expect(await repo.findServiceById(other.id, s.id)).toBeNull();
    expect(await repo.updateServiceById(other.id, s.id, { providerName: "Hacked" }, otherActor.id)).toBeNull();
    expect(await repo.deleteServiceById(other.id, s.id)).toBe(false);
    expect((await Service.findById(s.id))?.providerName).toBe("Mine");
  });

  it("rejects malformed ids without querying", async () => {
    expect(await repo.findServiceById(jeur.id, "not-an-id")).toBeNull();
    expect(await repo.findServiceById(jeur.id, "{$ne:1}")).toBeNull();
    expect(await repo.deleteServiceById(jeur.id, "zzz")).toBe(false);
  });

  it("full lifecycle writes audit entries; delete removes the row", async () => {
    const s = await svc.createService(actor, input());
    await svc.changeServiceStatus(actor, s.id, "archived");
    await svc.deleteService(actor, s.id);
    expect(await Service.countDocuments({})).toBe(0);
    const actions = (await ActivityLog.find({}).sort({ createdAt: 1 }).lean()).map((l) => l.action);
    expect(actions).toEqual(["service.create", "service.archive", "service.delete"]);
  });

  it("the database enforces the service type, slug format and area limit even if the service layer is bypassed", async () => {
    const base = { villageId: jeur.id as unknown as Types.ObjectId, providerName: "x1", createdBy: actor.id, updatedBy: actor.id };
    await expect(Service.create({ ...base, slug: "ok", category: "wizard" })).rejects.toThrow();
    await expect(Service.create({ ...base, slug: "Bad Slug!", category: "plumber" })).rejects.toThrow();
    await expect(Service.create({ ...base, slug: "ok2", category: "plumber", serviceAreas: Array.from({ length: 21 }, (_, i) => `a${i}`) })).rejects.toThrow();
  });
});
