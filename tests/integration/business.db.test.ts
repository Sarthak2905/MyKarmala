import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Model, Types } from "mongoose";
import { startTestDb, type TestDb } from "../setup/db";
import { ActivityLog, Business, BusinessCategory, User, Village } from "@/models";
import { seedVillage } from "@/lib/db/seed";
import type { AuthUser } from "@/lib/auth/types";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));

const db: TestDb = await startTestDb();
if (!db.available) console.warn(`\n[integration:business] SKIPPED, no test database: ${db.reason}\n`);

describe.skipIf(!db.available)("business directory against a real MongoDB", () => {
  let repo: typeof import("@/server/repositories/business-repository");
  let svc: typeof import("@/server/services/business-service");
  let jeur: { id: string; cat: string };
  let other: { id: string; cat: string };
  let actor: AuthUser;
  let otherActor: AuthUser;

  beforeAll(async () => {
    vi.doMock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: jeur.id, slug: "jeur", name: "जेऊर" }) }));
    repo = await import("@/server/repositories/business-repository");
    svc = await import("@/server/services/business-service");
    for (const m of [Business, BusinessCategory, Village]) await m.syncIndexes();
  });
  afterAll(async () => db.stop());

  beforeEach(async () => {
    for (const m of [Business, BusinessCategory, Village, ActivityLog, User] as unknown as Model<unknown>[]) await m.deleteMany({});
    const a = await seedVillage({ slug: "jeur", name: "जेऊर", district: "d", state: "महाराष्ट्र" });
    const b = await seedVillage({ slug: "other", name: "दुसरे", district: "d", state: "महाराष्ट्र" });
    const ca = await BusinessCategory.findOne({ villageId: a._id, slug: "grocery" });
    const cb = await BusinessCategory.findOne({ villageId: b._id, slug: "grocery" });
    jeur = { id: String(a._id), cat: String(ca!._id) };
    other = { id: String(b._id), cat: String(cb!._id) };
    const u = await User.create({ name: "A", email: "a@example.com", role: "admin", passwordHash: "x".repeat(60) });
    actor = { id: String(u._id), name: "A", email: "a@example.com", role: "admin", extraPermissions: [], villageId: jeur.id };
    otherActor = { ...actor, villageId: other.id };
  });

  const input = (over: Record<string, unknown> = {}) => ({
    name: "जेऊर किराणा", categoryId: jeur.cat, description: "", ownerName: "", address: "", area: "", gaon: "", phone: "", whatsapp: "", openingHours: "", mapsUrl: "",
    status: "published" as const, isFeatured: false, slug: "", ...over,
  });
  const pg = (n = 12) => ({ page: 1, pageSize: n, skip: 0, limit: n });
  const pub = (q: Record<string, unknown> = {}) => repo.listPublicBusinesses(jeur.id, { sort: "featured", page: 1, ...q }, pg());

  it("only published businesses of this village are public", async () => {
    await svc.createBusiness(actor, input({ name: "Visible" }));
    await svc.createBusiness(actor, input({ name: "Draft one", status: "draft" }));
    const archived = await svc.createBusiness(actor, input({ name: "Archived one" }));
    await svc.changeBusinessStatus(actor, archived.id, "archived");
    await svc.createBusiness(otherActor, input({ name: "Foreign", categoryId: other.cat }));
    const { items, total } = await pub();
    expect(items.map((b) => b.name)).toEqual(["Visible"]);
    expect(total).toBe(1);
  });

  it("a slug can repeat across villages but not inside one (unique index)", async () => {
    await svc.createBusiness(actor, input({ slug: "shop" }));
    await svc.createBusiness(otherActor, input({ slug: "shop", categoryId: other.cat }));
    await expect(svc.createBusiness(actor, input({ slug: "shop" }))).rejects.toMatchObject({ field: "slug" });
    expect(await Business.countDocuments({ slug: "shop" })).toBe(2);
  });

  it("detail by slug hides drafts and other villages", async () => {
    await svc.createBusiness(actor, input({ name: "Hidden", status: "draft", slug: "hidden" }));
    await svc.createBusiness(otherActor, input({ name: "Foreign", slug: "foreign", categoryId: other.cat }));
    expect(await repo.getPublicBusinessBySlug(jeur.id, "hidden")).toBeNull();
    expect(await repo.getPublicBusinessBySlug(jeur.id, "foreign")).toBeNull();
    expect((await repo.getPublicBusinessBySlug(other.id, "foreign"))?.name).toBe("Foreign");
  });

  it("search is literal (regex characters and operators do nothing) and finds Marathi text", async () => {
    await svc.createBusiness(actor, input({ name: "जेऊर किराणा", area: "मुख्य रस्ता" }));
    await svc.createBusiness(actor, input({ name: "Plain shop" }));
    expect((await pub({ q: "किराणा" })).total).toBe(1);
    expect((await pub({ q: "रस्ता" })).total).toBe(1);
    expect((await pub({ q: ".*" })).total).toBe(0);
    expect((await pub({ q: "(" })).total).toBe(0);
    expect((await pub({ q: "shop" })).total).toBe(1);
  });

  it("category filter uses the slug, ignores hidden or unknown categories", async () => {
    const med = await repo.insertCategory(jeur.id, { name: "औषधे", slug: "medical-x", sortOrder: 2, isActive: true });
    await svc.createBusiness(actor, input({ name: "Grocer" }));
    await svc.createBusiness(actor, input({ name: "Pharmacy", categoryId: med.id }));
    expect((await pub({ category: "medical-x" })).items.map((b) => b.name)).toEqual(["Pharmacy"]);
    expect((await pub({ category: "nope" })).total).toBe(0);
    await svc.updateCategory(actor, med.id, { name: "औषधे", sortOrder: 2, isActive: false });
    expect((await pub({ category: "medical-x" })).total).toBe(0);
  });

  it("featured first, newest second; name sort is alphabetical", async () => {
    const a = await svc.createBusiness(actor, input({ name: "Alpha" }));
    await svc.createBusiness(actor, input({ name: "Beta" }));
    await svc.createBusiness(actor, input({ name: "Gamma" }));
    await svc.setBusinessFeatured(actor, a.id, true);
    expect((await pub()).items.map((b) => b.name)).toEqual(["Alpha", "Gamma", "Beta"]);
    expect((await pub({ sort: "newest" })).items.map((b) => b.name)).toEqual(["Gamma", "Beta", "Alpha"]);
    expect((await pub({ sort: "name" })).items.map((b) => b.name)).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("paginates with a correct total", async () => {
    for (let i = 0; i < 5; i++) await svc.createBusiness(actor, input({ name: `Shop ${i}` }));
    const page2 = await repo.listPublicBusinesses(jeur.id, { sort: "newest", page: 2 }, { page: 2, pageSize: 2, skip: 2, limit: 2 });
    expect(page2.total).toBe(5);
    expect(page2.items).toHaveLength(2);
    const page3 = await repo.listPublicBusinesses(jeur.id, { sort: "newest", page: 3 }, { page: 3, pageSize: 2, skip: 4, limit: 2 });
    expect(page3.items).toHaveLength(1);
  });

  it("IDOR: ids from another village cannot be read, changed or deleted, even through the repository", async () => {
    const b = await svc.createBusiness(actor, input({ name: "Mine" }));
    expect(await repo.findBusinessById(other.id, b.id)).toBeNull();
    expect(await repo.updateBusinessById(other.id, b.id, { name: "Hacked" }, otherActor.id)).toBeNull();
    expect(await repo.deleteBusinessById(other.id, b.id)).toBe(false);
    expect(await repo.findCategoryById(other.id, jeur.cat)).toBeNull();
    expect((await Business.findById(b.id))?.name).toBe("Mine");
  });

  it("rejects malformed ids without querying", async () => {
    expect(await repo.findBusinessById(jeur.id, "not-an-id")).toBeNull();
    expect(await repo.findBusinessById(jeur.id, "{$ne:1}")).toBeNull();
    expect(await repo.deleteBusinessById(jeur.id, "zzz")).toBe(false);
  });

  it("full lifecycle writes audit entries; delete removes the row", async () => {
    const b = await svc.createBusiness(actor, input());
    await svc.changeBusinessStatus(actor, b.id, "archived");
    await svc.deleteBusiness(actor, b.id);
    expect(await Business.countDocuments({})).toBe(0);
    const actions = (await ActivityLog.find({}).sort({ createdAt: 1 }).lean()).map((l) => l.action);
    expect(actions).toEqual(["business.create", "business.archive", "business.delete"]);
  });

  it("the database enforces slug format and phone/URL shape even if the service is bypassed", async () => {
    const base = { villageId: jeur.id as unknown as Types.ObjectId, categoryId: jeur.cat as unknown as Types.ObjectId, name: "x1", createdBy: actor.id, updatedBy: actor.id };
    await expect(Business.create({ ...base, slug: "Bad Slug!" })).rejects.toThrow();
    await expect(Business.create({ ...base, slug: "ok", phone: "abc" })).rejects.toThrow();
    await expect(Business.create({ ...base, slug: "ok2", mapsUrl: "javascript:alert(1)" })).rejects.toThrow();
  });

  it("category in use cannot be deleted; unused can", async () => {
    await svc.createBusiness(actor, input());
    await expect(svc.deleteCategory(actor, jeur.cat)).rejects.toMatchObject({ name: "ConflictError" });
    const empty = await svc.createCategory(actor, { name: "खाली", sortOrder: 9, isActive: true });
    await svc.deleteCategory(actor, empty.id);
    expect(await BusinessCategory.exists({ _id: empty.id })).toBeNull();
  });
});
