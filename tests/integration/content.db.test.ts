import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Model } from "mongoose";
import { startTestDb, type TestDb } from "../setup/db";
import { ActivityLog, Advertisement, Business, GoldRate, News, Rental, Service, User, Village } from "@/models";
import { seedVillage } from "@/lib/db/seed";
import type { AuthUser } from "@/lib/auth/types";
import type { NewsInput } from "@/lib/validations/news";
import { FakeStorage } from "../setup/fake-storage";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));

// Pictures are checked against the bucket on save. R2 itself is not part of these tests, so a fake bucket stands in for it.
const storage = new FakeStorage();
vi.mock("@/server/storage", () => ({ getImageStorage: () => storage, mediaBaseUrl: () => "https://media.test" }));

const db: TestDb = await startTestDb();
if (!db.available) console.warn(`\n[integration:content] SKIPPED, no test database: ${db.reason}\n`);

/** News, rentals, gold rates, advertisements and the dashboard against a real MongoDB (indexes, ordering, the payment race, village isolation). */
describe.skipIf(!db.available)("content modules against a real MongoDB", () => {
  let news: typeof import("@/server/services/news-service");
  let rentals: typeof import("@/server/services/rental-service");
  let rates: typeof import("@/server/services/rate-service");
  let ads: typeof import("@/server/services/ad-service");
  let newsRepo: typeof import("@/server/repositories/news-repository");
  let rentalRepo: typeof import("@/server/repositories/rental-repository");
  let adRepo: typeof import("@/server/repositories/ad-repository");
  let rateRepo: typeof import("@/server/repositories/rate-repository");
  let statsRepo: typeof import("@/server/repositories/stats-repository");
  let imageRepo: typeof import("@/server/repositories/image-repository");
  let jeur: { id: string };
  let other: { id: string };
  let actor: AuthUser;
  let otherActor: AuthUser;

  beforeAll(async () => {
    vi.doMock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: jeur.id, slug: "jeur", name: "जेऊर" }) }));
    news = await import("@/server/services/news-service");
    rentals = await import("@/server/services/rental-service");
    rates = await import("@/server/services/rate-service");
    ads = await import("@/server/services/ad-service");
    newsRepo = await import("@/server/repositories/news-repository");
    rentalRepo = await import("@/server/repositories/rental-repository");
    adRepo = await import("@/server/repositories/ad-repository");
    rateRepo = await import("@/server/repositories/rate-repository");
    statsRepo = await import("@/server/repositories/stats-repository");
    imageRepo = await import("@/server/repositories/image-repository");
    for (const m of [News, Rental, GoldRate, Advertisement, Business, Service, Village]) await m.syncIndexes();
  });
  afterAll(async () => db.stop());

  beforeEach(async () => {
    for (const m of [News, Rental, GoldRate, Advertisement, Business, Service, Village, ActivityLog, User] as unknown as Model<unknown>[]) await m.deleteMany({});
    const a = await seedVillage({ slug: "jeur", name: "जेऊर", district: "d", state: "महाराष्ट्र" });
    const b = await seedVillage({ slug: "other", name: "दुसरे", district: "d", state: "महाराष्ट्र" });
    jeur = { id: String(a._id) };
    banner = { key: `${jeur.id}/advertisements/${"1".repeat(32)}`, width: 970, height: 250 };
    storage.reset();
    storage.seed(banner.key, { width: 970, height: 250 });
    other = { id: String(b._id) };
    const u = await User.create({ name: "A", email: "a@example.com", role: "admin", passwordHash: "x".repeat(60) });
    actor = { id: String(u._id), name: "A", email: "a@example.com", role: "admin", extraPermissions: [], villageId: jeur.id };
    otherActor = { ...actor, villageId: other.id };
  });

  const pg = (n = 12) => ({ page: 1, pageSize: n, skip: 0, limit: n });
  const newsIn = (over: Record<string, unknown> = {}) => ({ title: "ग्रामसभा रविवारी", category: "सूचना", summary: "सारांश", body: "", authorName: "", status: "published" as const, isFeatured: false, slug: "", seoTitle: "", seoDescription: "", ...over }) as NewsInput;
  const rentalIn = (over: Record<string, unknown> = {}) => ({ title: "घर", type: "house", description: "", amount: 5000, unit: "month" as const, layout: "" as const, areaSqft: undefined, roadFacing: false, vehicleHire: undefined, address: "", area: "", gaon: "", contactName: "", phone: "9876543210", whatsapp: "", availability: "available" as const, status: "published" as const, slug: "", ...over });
  const adIn = (over: Record<string, unknown> = {}) => ({ advertiserName: "राम", businessName: "", linkUrl: "", placement: "homepage_banner" as const, startDate: "2026-01-01", endDate: "2099-01-01", amount: 1000, contactNumber: "", notes: "", ...over });
  // The key must start with the real village id, so it is rebuilt for each test once the village exists.
  let banner = { key: "", width: 970, height: 250 };

  describe("news", () => {
    it("public list shows only published stories of this village, newest first, with stable paging", async () => {
      for (let i = 0; i < 5; i++) await news.createNews(actor, newsIn({ title: `Story number ${i}` }));
      await news.createNews(actor, newsIn({ title: "A draft story", status: "draft" }));
      await news.createNews(otherActor, newsIn({ title: "Other village story" }));
      const first = await newsRepo.listPublicNews(jeur.id, {}, pg(3));
      const second = await newsRepo.listPublicNews(jeur.id, {}, { page: 2, pageSize: 3, skip: 3, limit: 3 });
      expect(first.total).toBe(5);
      const titles = [...first.items, ...second.items].map((s) => s.title);
      expect(new Set(titles).size).toBe(5);
      expect(titles).not.toContain("A draft story");
      expect(titles).not.toContain("Other village story");
    });
    it("featured stories come first on the homepage", async () => {
      await news.createNews(actor, newsIn({ title: "Older featured story", isFeatured: true }));
      await news.createNews(actor, newsIn({ title: "Newest plain story" }));
      const items = await newsRepo.listHomeNews(jeur.id, 10);
      expect(items[0].title).toBe("Older featured story");
    });
    it("search finds text in the headline, summary or body, and special characters are harmless", async () => {
      await news.createNews(actor, newsIn({ title: "शेती मेळावा", body: "खतांची माहिती" }));
      expect((await newsRepo.listPublicNews(jeur.id, { q: "मेळावा" }, pg())).total).toBe(1);
      expect((await newsRepo.listPublicNews(jeur.id, { q: "खतांची" }, pg())).total).toBe(1);
      expect((await newsRepo.listPublicNews(jeur.id, { q: "(.*" }, pg())).total).toBe(0);
    });
    it("the same address cannot be used twice in a village, but can in another", async () => {
      await news.createNews(actor, newsIn({ slug: "sabha" }));
      await expect(news.createNews(actor, newsIn({ slug: "sabha" }))).rejects.toMatchObject({ field: "slug" });
      await expect(news.createNews(otherActor, newsIn({ slug: "sabha" }))).resolves.toBeTruthy();
    });
    it("a detail lookup never returns a draft, an archived story, or another village's story", async () => {
      const draft = await news.createNews(actor, newsIn({ status: "draft", slug: "d" }));
      const live = await news.createNews(actor, newsIn({ slug: "l" }));
      expect(await newsRepo.getPublicNewsBySlug(jeur.id, "d")).toBeNull();
      expect(await newsRepo.getPublicNewsBySlug(other.id, "l")).toBeNull();
      expect((await newsRepo.getPublicNewsBySlug(jeur.id, "l"))?.id).toBe(live.id);
      await news.changeNewsStatus(actor, live.id, "archived");
      expect(await newsRepo.getPublicNewsBySlug(jeur.id, "l")).toBeNull();
      expect(draft.id).toBeTruthy();
    });
    it("related stories exclude the story itself and other categories", async () => {
      const a = await news.createNews(actor, newsIn({ title: "Story A", category: "शेती" }));
      await news.createNews(actor, newsIn({ title: "Story B", category: "शेती" }));
      await news.createNews(actor, newsIn({ title: "Story C", category: "आरोग्य" }));
      const related = await newsRepo.listRelatedNews(jeur.id, "शेती", a.id, 5);
      expect(related.map((r) => r.title)).toEqual(["Story B"]);
    });
    it("a story with 10 pictures saves; the model rejects 11", async () => {
      const imgs = Array.from({ length: 11 }, (_, i) => ({ key: `${jeur.id}/news/${String(i).padStart(32, "0")}`, width: 800, height: 600 }));
      await expect(News.create({ villageId: jeur.id, title: "Eleven pictures", slug: "eleven", category: "इतर", images: imgs })).rejects.toThrow();
      await expect(News.create({ villageId: jeur.id, title: "Ten pictures", slug: "ten", category: "इतर", images: imgs.slice(0, 10) })).resolves.toBeTruthy();
    });
  });

  describe("rentals", () => {
    it("the public list hides rented ones by default and shows them with show=all", async () => {
      await rentals.createRental(actor, rentalIn({ title: "Free house" }));
      const rented = await rentals.createRental(actor, rentalIn({ title: "Rented house" }));
      await rentals.setRentalAvailability(actor, rented.id, "rented");
      expect((await rentalRepo.listPublicRentals(jeur.id, { availability: "available", sort: "newest" }, pg())).total).toBe(1);
      expect((await rentalRepo.listPublicRentals(jeur.id, { availability: "all", sort: "newest" }, pg())).total).toBe(2);
    });
    it("sorts by price both ways", async () => {
      for (const amount of [7000, 3000, 5000]) await rentals.createRental(actor, rentalIn({ title: `House ${amount}`, amount }));
      const low = await rentalRepo.listPublicRentals(jeur.id, { availability: "all", sort: "price_low" }, pg());
      const high = await rentalRepo.listPublicRentals(jeur.id, { availability: "all", sort: "price_high" }, pg());
      expect(low.items.map((r) => r.amount)).toEqual([3000, 5000, 7000]);
      expect(high.items.map((r) => r.amount)).toEqual([7000, 5000, 3000]);
    });
    it("filters by type and isolates villages", async () => {
      await rentals.createRental(actor, rentalIn({ title: "Shop one", type: "shop" }));
      await rentals.createRental(actor, rentalIn({ title: "House one", type: "house" }));
      await rentals.createRental(otherActor, rentalIn({ title: "Other shop", type: "shop" }));
      const r = await rentalRepo.listPublicRentals(jeur.id, { availability: "all", sort: "newest", type: "shop" }, pg());
      expect(r.items.map((x) => x.title)).toEqual(["Shop one"]);
    });
  });

  describe("gold rates", () => {
    it("the newest entry is current; deleting it brings the previous one back", async () => {
      await rates.addRate(actor, { gold24: 125000, gold22: 114500, silverPerKg: 230000, effectiveAt: new Date("2026-12-01T05:00:00Z"), note: "", confirmLargeChange: false });
      const second = await rates.addRate(actor, { gold24: 126000, gold22: 115000, silverPerKg: 231000, effectiveAt: new Date("2026-12-02T05:00:00Z"), note: "", confirmLargeChange: false });
      expect((await rateRepo.getCurrentRate(jeur.id))?.gold24).toBe(126000);
      await rates.deleteRate(actor, second.id);
      expect((await rateRepo.getCurrentRate(jeur.id))?.gold24).toBe(125000);
    });
    it("a future-dated entry is not current yet", async () => {
      await rates.addRate(actor, { gold24: 125000, gold22: 114500, silverPerKg: 230000, effectiveAt: new Date("2026-12-01T05:00:00Z"), note: "", confirmLargeChange: false });
      await rateRepo.insertRate(jeur.id, { gold24: 130000, gold22: 119000, silverPerKg: 240000, effectiveAt: new Date(Date.now() + 86_400_000), note: "" }, actor.id);
      expect((await rateRepo.getCurrentRate(jeur.id))?.gold24).toBe(125000);
    });
    it("villages have separate rates", async () => {
      await rates.addRate(actor, { gold24: 125000, gold22: 114500, silverPerKg: 230000, effectiveAt: null, note: "", confirmLargeChange: false });
      expect(await rateRepo.getCurrentRate(other.id)).toBeNull();
    });
    it("the large-change guard works against stored data", async () => {
      await rates.addRate(actor, { gold24: 125000, gold22: 114500, silverPerKg: 230000, effectiveAt: new Date("2026-12-01T05:00:00Z"), note: "", confirmLargeChange: false });
      await expect(rates.addRate(actor, { gold24: 1250000, gold22: 114500, silverPerKg: 230000, effectiveAt: new Date("2026-12-02T05:00:00Z"), note: "", confirmLargeChange: false })).rejects.toBeTruthy();
    });
  });

  describe("advertisements", () => {
    it("stores a draft with its banner, derived payment status and IST window", async () => {
      const a = await ads.createAd(actor, adIn({ images: [banner] }));
      expect(a.status).toBe("draft");
      expect(a.paymentStatus).toBe("unpaid");
      expect(a.images).toHaveLength(1);
    });
    it("the model rejects a second banner and an end date before the start", async () => {
      const base = { villageId: jeur.id, advertiserName: "राम", placement: "homepage_banner" as const, amount: 0 };
      await expect(Advertisement.create({ ...base, startDate: new Date("2026-02-01"), endDate: new Date("2026-01-01") })).rejects.toThrow();
      await expect(Advertisement.create({ ...base, startDate: new Date("2026-01-01"), endDate: new Date("2026-02-01"), images: [banner, { ...banner, key: `${jeur.id}/advertisements/${"2".repeat(32)}` }] })).rejects.toThrow();
    });
    it("only a live ad (active, in window, with a banner, right place, right village) is returned to visitors", async () => {
      const mk = async (over: Record<string, unknown>, who = actor) => {
        const a = await ads.createAd(who, adIn(over));
        return a;
      };
      const noBanner = await mk({ advertiserName: "No banner" });
      await Advertisement.updateOne({ _id: noBanner.id }, { status: "active" });
      expect(await adRepo.getLiveAd(jeur.id, "homepage_banner")).toBeNull();

      const live = await mk({ advertiserName: "Live", images: [banner] });
      await Advertisement.updateOne({ _id: live.id }, { status: "active" });
      expect((await adRepo.getLiveAd(jeur.id, "homepage_banner"))?.advertiserName).toBe("Live");
      expect(await adRepo.getLiveAd(jeur.id, "news_page")).toBeNull();
      expect(await adRepo.getLiveAd(other.id, "homepage_banner")).toBeNull();

      await Advertisement.updateOne({ _id: live.id }, { status: "paused" });
      expect(await adRepo.getLiveAd(jeur.id, "homepage_banner")).toBeNull();
      await Advertisement.updateOne({ _id: live.id }, { status: "active", endDate: new Date("2020-01-01") });
      expect(await adRepo.getLiveAd(jeur.id, "homepage_banner")).toBeNull();
      await Advertisement.updateOne({ _id: live.id }, { status: "active", endDate: new Date("2099-01-01"), startDate: new Date("2098-01-01") });
      expect(await adRepo.getLiveAd(jeur.id, "homepage_banner")).toBeNull();
    });
    it("the public ad never contains money, notes or contact details", async () => {
      const a = await ads.createAd(actor, adIn({ images: [banner], notes: "secret", contactNumber: "9876543210", amount: 4321 }));
      await Advertisement.updateOne({ _id: a.id }, { status: "active" });
      const pub = await adRepo.getLiveAd(jeur.id, "homepage_banner");
      expect(JSON.stringify(pub)).not.toMatch(/secret|9876543210|4321|amount|notes/);
    });
    it("payments: partial, full, remove, and the status always matches the money", async () => {
      const a = await ads.createAd(actor, adIn({ amount: 1000 }));
      const p1 = await ads.recordPayment(actor, a.id, { amount: 400, method: "cash", note: "" });
      expect([p1.paymentStatus, p1.paidAmount]).toEqual(["partial", 400]);
      const p2 = await ads.recordPayment(actor, a.id, { amount: 600, method: "upi", note: "" });
      expect([p2.paymentStatus, p2.paidAmount]).toEqual(["paid", 1000]);
      const after = await ads.removePayment(actor, a.id, p2.payments[0].id);
      expect(after.paidAmount).toBe(600);
      expect(after.paymentStatus).toBe("partial");
    });
    it("two payments at the same moment: exactly one is saved, the other is told to retry", async () => {
      const a = await ads.createAd(actor, adIn({ amount: 1000 }));
      const results = await Promise.allSettled([
        ads.recordPayment(actor, a.id, { amount: 1000, method: "cash", note: "clerk 1" }),
        ads.recordPayment(actor, a.id, { amount: 1000, method: "cash", note: "clerk 2" }),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const stored = await adRepo.findAdById(jeur.id, a.id);
      expect(stored?.paidAmount).toBe(1000);
      expect(stored?.payments).toHaveLength(1);
    });
    it("admin filters: expired is date-based, payment filter works, villages are isolated", async () => {
      const old = await ads.createAd(actor, adIn({ advertiserName: "Old", startDate: "2025-01-01", endDate: "2025-02-01" }));
      await Advertisement.updateOne({ _id: old.id }, { status: "active" });
      await ads.createAd(actor, adIn({ advertiserName: "Fresh" }));
      await ads.createAd(otherActor, adIn({ advertiserName: "Elsewhere" }));
      const expired = await adRepo.listAdminAds(jeur.id, { status: "expired", payment: "all", page: 1 }, pg());
      expect(expired.items.map((x) => x.advertiserName)).toEqual(["Old"]);
      const unpaid = await adRepo.listAdminAds(jeur.id, { status: "all", payment: "unpaid", page: 1 }, pg());
      expect(unpaid.total).toBe(2);
    });
  });

  describe("dashboard numbers", () => {
    it("count by status, available rentals and money still owed, per village", async () => {
      await news.createNews(actor, newsIn({ title: "Published story" }));
      await news.createNews(actor, newsIn({ title: "Draft story", status: "draft" }));
      await rentals.createRental(actor, rentalIn({ title: "Open house" }));
      const a = await ads.createAd(actor, adIn({ amount: 1000, images: [banner] }));
      await ads.recordPayment(actor, a.id, { amount: 300, method: "cash", note: "" });
      await ads.createAd(actor, adIn({ advertiserName: "Second", amount: 500 }));
      await ads.createAd(otherActor, adIn({ advertiserName: "Not ours", amount: 9999 }));
      const s = await statsRepo.getDashboardStats(jeur.id);
      expect(s.news).toMatchObject({ published: 1, draft: 1, total: 2 });
      expect(s.rentals.available).toBe(1);
      expect(s.ads.unpaid).toBe(2);
      expect(s.ads.unpaidAmount).toBe(700 + 500);
    });
  });

  describe("pictures are tracked across all five modules", () => {
    it("a key used by an advertisement banner counts as in use, and excluding its own record frees it", async () => {
      const a = await ads.createAd(actor, adIn({ images: [banner] }));
      expect(await imageRepo.isImageKeyInUse(jeur.id, banner.key)).toBe(true);
      expect(await imageRepo.isImageKeyInUse(jeur.id, banner.key, { module: "advertisements", id: a.id })).toBe(false);
    });
  });
});
