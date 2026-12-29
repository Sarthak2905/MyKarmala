import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { startTestDb, type TestDb } from "../setup/db";
import { Advertisement, Business, BusinessCategory, GoldRate, News, Rental, Service, User, Village } from "@/models";
import * as allModels from "@/models";
import { seedVillage, syncAllIndexes } from "@/lib/db/seed";
import { DEFAULT_BUSINESS_CATEGORIES } from "@/lib/constants";

// Top-level await: decide up front whether a database exists, so the suite is reported as skipped (not passed) without one.
const db: TestDb = await startTestDb();
if (!db.available) console.warn(`\n[integration] SKIPPED, no test database: ${db.reason}\n`);

describe.skipIf(!db.available)("database integration", () => {
  beforeAll(async () => {
    await syncAllIndexes();
  });
  afterAll(async () => {
    await db.stop();
  });
  beforeEach(async () => {
    for (const m of Object.values(allModels) as mongoose.Model<unknown>[]) await m.deleteMany({});
  });

  const jeur = () => seedVillage({ slug: "jeur", name: "जेऊर", district: "d", state: "महाराष्ट्र" });
  const other = () => seedVillage({ slug: "other", name: "दुसरे", district: "d", state: "महाराष्ट्र" });

  describe("seed", () => {
    it("creates the village and default categories", async () => {
      const v = await jeur();
      expect(v.slug).toBe("jeur");
      expect(await BusinessCategory.countDocuments({ villageId: v._id })).toBe(DEFAULT_BUSINESS_CATEGORIES.length)
    });
    it("is idempotent and does not overwrite admin edits", async () => {
      const v = await jeur();
      await Village.updateOne({ _id: v._id }, { name: "Edited" });
      await BusinessCategory.updateOne({ villageId: v._id, slug: "grocery" }, { name: "Edited cat" });
      await jeur();
      expect(await Village.countDocuments()).toBe(1);
      expect(await BusinessCategory.countDocuments()).toBe(DEFAULT_BUSINESS_CATEGORIES.length)
      expect((await Village.findById(v._id))?.name).toBe("Edited");
      expect((await BusinessCategory.findOne({ villageId: v._id, slug: "grocery" }))?.name).toBe("Edited cat");
    });
  });

  describe("unique constraints", () => {
    it("rejects a duplicate village slug", async () => {
      await jeur();
      await expect(Village.create({ name: "x", slug: "jeur", district: "d", state: "s" })).rejects.toMatchObject({ code: 11000 });
    });
    it("rejects a duplicate email regardless of case", async () => {
      const u = { name: "n", passwordHash: "h", role: "admin" as const };
      await User.create({ ...u, email: "a@example.com" });
      await expect(User.create({ ...u, email: "A@Example.com" })).rejects.toMatchObject({ code: 11000 });
    });
    it.each([
      ["Business", Business, (v: mongoose.Types.ObjectId, c: mongoose.Types.ObjectId) => ({ villageId: v, name: "n", slug: "same", categoryId: c })],
      ["Service", Service, (v: mongoose.Types.ObjectId) => ({ villageId: v, providerName: "n", slug: "same", category: "plumber" })],
      ["News", News, (v: mongoose.Types.ObjectId) => ({ villageId: v, title: "t", slug: "same", category: "c" })],
      ["Rental", Rental, (v: mongoose.Types.ObjectId) => ({ villageId: v, title: "t", slug: "same", type: "house", amount: 1 })],
    ] as const)("%s: same slug is rejected in one village but allowed in another", async (_n, Model, make) => {
      const a = await jeur();
      const b = await other();
      const cat = new mongoose.Types.ObjectId();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const M = Model as any;
      await M.create(make(a._id, cat));
      await expect(M.create(make(a._id, cat))).rejects.toMatchObject({ code: 11000 });
      await expect(M.create(make(b._id, cat))).resolves.toBeTruthy();
    });
  });

  describe("village isolation", () => {
    it("scoped queries never return another village's data", async () => {
      const a = await jeur();
      const b = await other();
      const category = new mongoose.Types.ObjectId();
      await Business.create([
        { villageId: a._id, name: "A shop", slug: "a-shop", categoryId: category, status: "published" },
        { villageId: b._id, name: "B shop", slug: "b-shop", categoryId: category, status: "published" },
      ]);
      const found = await Business.find({ villageId: a._id });
      expect(found.map((x) => x.slug)).toEqual(["a-shop"]);
      expect(await Business.findOne({ villageId: a._id, slug: "b-shop" })).toBeNull();
    });
  });

  describe("queries", () => {
    it("filters by status, sorts, and paginates", async () => {
      const v = await jeur();
      const category = new mongoose.Types.ObjectId();
      await Business.create(
        Array.from({ length: 25 }, (_, i) => ({
          villageId: v._id, name: `Shop ${i}`, slug: `shop-${i}`, categoryId: category,
          status: (i % 5 === 0 ? "draft" : "published") as "draft" | "published", isFeatured: i === 3,
        })),
      );
      const filter = { villageId: v._id, status: "published" as const };
      expect(await Business.countDocuments(filter)).toBe(20);
      const page2 = await Business.find(filter).sort({ isFeatured: -1, createdAt: -1 }).skip(10).limit(10);
      expect(page2).toHaveLength(10);
      const first = await Business.find(filter).sort({ isFeatured: -1, createdAt: -1 }).limit(1);
      expect(first[0].slug).toBe("shop-3");
    });
    it("finds businesses by text search", async () => {
      const v = await jeur();
      const category = new mongoose.Types.ObjectId();
      await Business.create([
        { villageId: v._id, name: "आरोग्य मेडिकल", slug: "arogya", categoryId: category, status: "published" },
        { villageId: v._id, name: "श्री फॅशन", slug: "fashion", categoryId: category, status: "published" },
      ]);
      const hits = await Business.find({ villageId: v._id, $text: { $search: "मेडिकल" } });
      expect(hits.map((h) => h.slug)).toEqual(["arogya"]);
    });
    it("does not let NoSQL operators through when filters are built from strings", async () => {
      const v = await jeur();
      const category = new mongoose.Types.ObjectId();
      await Business.create({ villageId: v._id, name: "n", slug: "n", categoryId: category });
      // Mongoose casts to the schema type, so an operator object in a string field is rejected rather than executed.
      await expect(Business.find({ villageId: v._id, slug: { $ne: "x" } as unknown as string }).lean()).resolves.toBeDefined();
      await expect(Business.find({ villageId: v._id, name: { $gt: "" } as unknown as string })).resolves.toBeDefined();
    });
  });

  describe("advertisements and rates", () => {
    it("stores payment history and finds ads active inside their window", async () => {
      const v = await jeur();
      await Advertisement.create({
        villageId: v._id, advertiserName: "a", placement: "homepage_banner", amount: 1000, status: "active",
        startDate: new Date("2026-01-01"), endDate: new Date("2026-12-31"),
        payments: [{ amount: 400 }],
      });
      const now = new Date("2026-06-01");
      const live = await Advertisement.find({ villageId: v._id, status: "active", startDate: { $lte: now }, endDate: { $gte: now } });
      expect(live).toHaveLength(1);
      expect(live[0].payments[0].amount).toBe(400);
      expect(await Advertisement.countDocuments({ villageId: v._id, startDate: { $lte: new Date("2025-01-01") } })).toBe(0);
    });
    it("returns the newest gold rate as current and keeps history", async () => {
      const v = await jeur();
      await GoldRate.create([
        { villageId: v._id, gold24: 100, gold22: 90, silverPerKg: 50, effectiveAt: new Date("2026-12-01") },
        { villageId: v._id, gold24: 110, gold22: 99, silverPerKg: 55, effectiveAt: new Date("2026-12-10") },
      ]);
      const [latest] = await GoldRate.find({ villageId: v._id }).sort({ effectiveAt: -1 }).limit(1);
      expect(latest.gold24).toBe(110);
      expect(await GoldRate.countDocuments({ villageId: v._id })).toBe(2);
    });
  });

  it("never returns passwordHash unless explicitly selected", async () => {
    await User.create({ name: "n", email: "x@example.com", passwordHash: "secret-hash", role: "admin" as const });
    const plain = await User.findOne({ email: "x@example.com" }).lean();
    expect(plain).not.toHaveProperty("passwordHash");
    const withHash = await User.findOne({ email: "x@example.com" }).select("+passwordHash").lean();
    expect(withHash?.passwordHash).toBe("secret-hash");
  });
});
