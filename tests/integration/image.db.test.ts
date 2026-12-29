import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Model, Types } from "mongoose";
import { startTestDb, type TestDb } from "../setup/db";
import { Business, BusinessCategory, ActivityLog, Service, User, Village } from "@/models";
import { seedVillage } from "@/lib/db/seed";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));

const db: TestDb = await startTestDb();
if (!db.available) console.warn(`\n[integration:image] SKIPPED, no test database: ${db.reason}\n`);

describe.skipIf(!db.available)("picture bookkeeping against a real MongoDB", () => {
  let repo: typeof import("@/server/repositories/image-repository");
  let village: Types.ObjectId;
  let other: Types.ObjectId;
  let categoryId: Types.ObjectId;
  let actor: Types.ObjectId;

  beforeAll(async () => {
    repo = await import("@/server/repositories/image-repository");
    for (const m of [Business, Service, Village]) await m.syncIndexes();
  });
  afterAll(async () => db.stop());

  beforeEach(async () => {
    for (const m of [Business, BusinessCategory, Service, Village, ActivityLog, User] as unknown as Model<unknown>[]) await m.deleteMany({});
    village = (await seedVillage({ slug: "jeur", name: "जेऊर", district: "d", state: "महाराष्ट्र" }))._id as Types.ObjectId;
    other = (await seedVillage({ slug: "other", name: "दुसरे", district: "d", state: "महाराष्ट्र" }))._id as Types.ObjectId;
    actor = (await User.create({ name: "A", email: "a@example.com", role: "admin", passwordHash: "x".repeat(60) }))._id as Types.ObjectId;
    // seedVillage already adds the default categories, grocery included.
    categoryId = (await BusinessCategory.findOne({ villageId: village, slug: "grocery" }).orFail())._id as Types.ObjectId;
  });

  const key = (v: Types.ObjectId, module: string, n: string) => `${v}/${module}/${n.repeat(32)}`;
  const img = (k: string) => ({ key: k, width: 800, height: 600 });
  const business = (images: ReturnType<typeof img>[], v = village) => Business.create({ villageId: v, name: "दुकान", slug: `s-${Math.random().toString(36).slice(2, 8)}`, categoryId, images, createdBy: actor, updatedBy: actor });
  const service = (images: ReturnType<typeof img>[], v = village) => Service.create({ villageId: v, providerName: "राम", slug: `s-${Math.random().toString(36).slice(2, 8)}`, category: "plumber", images, createdBy: actor, updatedBy: actor });

  it("the models store and return the new picture shape", async () => {
    const k = key(village, "businesses", "a");
    const b = await business([img(k)]);
    const found = await Business.findById(b._id).lean();
    expect(found?.images).toEqual([img(k)]);
  });

  it("the database rejects a malformed key and a missing size even if the service layer is bypassed", async () => {
    await expect(business([{ key: "https://evil.example/x.jpg", width: 800, height: 600 }])).rejects.toThrow();
    await expect(business([{ key: key(village, "businesses", "a") } as unknown as ReturnType<typeof img>])).rejects.toThrow();
    expect(await business(Array.from({ length: 11 }, (_, i) => img(key(village, "businesses", i.toString(16))))).catch((e: unknown) => e)).toBeInstanceOf(Error);
  });

  it("isImageKeyInUse sees businesses and services of this village", async () => {
    const kb = key(village, "businesses", "a");
    const ks = key(village, "services", "b");
    await business([img(kb)]);
    await service([img(ks)]);
    expect(await repo.isImageKeyInUse(village.toString(), kb)).toBe(true);
    expect(await repo.isImageKeyInUse(village.toString(), ks)).toBe(true);
    expect(await repo.isImageKeyInUse(village.toString(), key(village, "businesses", "c"))).toBe(false);
  });

  it("a key used in another village does not count as used here", async () => {
    const k = key(other, "businesses", "a");
    await business([img(k)], other);
    expect(await repo.isImageKeyInUse(village.toString(), k)).toBe(false);
  });

  it("the record being edited is excluded from the check", async () => {
    const k = key(village, "businesses", "a");
    const b = await business([img(k)]);
    expect(await repo.isImageKeyInUse(village.toString(), k, { module: "businesses", id: String(b._id) })).toBe(false);
    expect(await repo.isImageKeyInUse(village.toString(), k, { module: "services", id: String(b._id) })).toBe(true); // a service id does not excuse a business
    expect(await repo.isImageKeyInUse(village.toString(), k, { module: "businesses", id: "not-an-id" })).toBe(true);
  });

  it("listReferencedImageKeys returns every key in use in this village only", async () => {
    const a = key(village, "businesses", "a");
    const b = key(village, "services", "b");
    const c = key(village, "businesses", "c");
    const foreign = key(other, "businesses", "d");
    await business([img(a), img(c)]);
    await service([img(b)]);
    await business([img(foreign)], other);
    await business([]);
    expect([...(await repo.listReferencedImageKeys(village.toString()))].sort()).toEqual([a, b, c].sort());
  });
});
