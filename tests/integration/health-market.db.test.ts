import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Model } from "mongoose";
import { startTestDb, type TestDb } from "../setup/db";
import { ActivityLog, Classified, HealthListing, Rental, User, Village } from "@/models";
import { seedVillage } from "@/lib/db/seed";
import type { AuthUser } from "@/lib/auth/types";
import type { ClassifiedInput } from "@/lib/validations/classified";
import type { HealthInput } from "@/lib/validations/health";
import { FakeStorage } from "../setup/fake-storage";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
const storage = new FakeStorage();
vi.mock("@/server/storage", () => ({ getImageStorage: () => storage, mediaBaseUrl: () => "https://media.test" }));

const db: TestDb = await startTestDb();
if (!db.available) console.warn(`\n[integration:health-market] SKIPPED, no test database: ${db.reason}\n`);

/** Health listings and buy & sell against a real MongoDB: indexes, filters, sorting, masking-free storage, village isolation. */
describe.skipIf(!db.available)("health and buy & sell against a real MongoDB", () => {
  let health: typeof import("@/server/services/health-service");
  let market: typeof import("@/server/services/classified-service");
  let healthRepo: typeof import("@/server/repositories/health-repository");
  let marketRepo: typeof import("@/server/repositories/classified-repository");
  let jeur: { id: string };
  let other: { id: string };
  let actor: AuthUser;
  let otherActor: AuthUser;

  beforeAll(async () => {
    vi.doMock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: jeur.id, slug: "jeur", name: "जेऊर" }) }));
    health = await import("@/server/services/health-service");
    market = await import("@/server/services/classified-service");
    healthRepo = await import("@/server/repositories/health-repository");
    marketRepo = await import("@/server/repositories/classified-repository");
    for (const m of [HealthListing, Classified, Rental, Village]) await m.syncIndexes();
  });
  afterAll(async () => db.stop());

  beforeEach(async () => {
    for (const m of [HealthListing, Classified, Rental, Village, ActivityLog, User] as unknown as Model<unknown>[]) await m.deleteMany({});
    const a = await seedVillage({ slug: "jeur", name: "जेऊर", district: "d", state: "महाराष्ट्र" });
    const b = await seedVillage({ slug: "other", name: "दुसरे", district: "d", state: "महाराष्ट्र" });
    jeur = { id: String(a._id) };
    other = { id: String(b._id) };
    storage.reset();
    const u = await User.create({ name: "A", email: "a@example.com", role: "admin", passwordHash: "x".repeat(60) });
    actor = { id: String(u._id), name: "A", email: "a@example.com", role: "admin", extraPermissions: [], villageId: jeur.id };
    otherActor = { ...actor, villageId: other.id };
  });

  const pg = (n = 12) => ({ page: 1, pageSize: n, skip: 0, limit: n });
  const healthIn = (over: Record<string, unknown> = {}) => ({ kind: "clinic", name: "दवाखाना", description: "", address: "", mapsUrl: "", phone: "9876543210", whatsapp: "", open24x7: false, openingHours: "", facilities: [], doctorName: "", specialization: "", schemes: [], ownerName: "", tests: [], ambulanceType: "", vehicleNumber: "", driverName: "", chargeType: "", chargeNote: "", status: "published", slug: "", ...over }) as unknown as HealthInput;
  const marketIn = (over: Record<string, unknown> = {}) => ({ category: "land_residential", title: "प्लॉट", description: "", locality: "", ownerName: "", phone: "9876543210", whatsapp: "", price: undefined, negotiable: false, mapsUrl: "", saleState: "available", status: "published", slug: "", ...over }) as unknown as ClassifiedInput;

  describe("health", () => {
    it("filters by kind, test and scheme, and isolates villages", async () => {
      await health.createHealth(actor, healthIn({ name: "Clinic A", schemes: ["महात्मा फुले"] }));
      await health.createHealth(actor, healthIn({ name: "Clinic B" }));
      await health.createHealth(actor, healthIn({ name: "Lab", kind: "diagnostic", tests: ["mri", "sonography"] }));
      await health.createHealth(otherActor, healthIn({ name: "Other lab", kind: "diagnostic", tests: ["mri"] }));
      const q = (x: Record<string, unknown>) => healthRepo.listPublicHealth(jeur.id, { scheme: false, ...x } as never, pg());
      expect((await q({})).total).toBe(3);
      expect((await q({ kind: "diagnostic", test: "mri" })).items.map((i) => i.name)).toEqual(["Lab"]);
      expect((await q({ scheme: true })).items.map((i) => i.name)).toEqual(["Clinic A"]);
    });
    it("drafts are not public and 24x7 listings come first", async () => {
      await health.createHealth(actor, healthIn({ name: "Draft", status: "draft" }));
      await health.createHealth(actor, healthIn({ name: "Normal" }));
      await health.createHealth(actor, healthIn({ name: "Always open", open24x7: true }));
      const r = await healthRepo.listPublicHealth(jeur.id, { scheme: false }, pg());
      expect(r.items.map((i) => i.name)).toEqual(["Always open", "Normal"]);
    });
    it("slugs are unique per village, not globally", async () => {
      await health.createHealth(actor, healthIn({ slug: "same" }));
      await expect(health.createHealth(actor, healthIn({ slug: "same" }))).rejects.toThrow();
      await expect(health.createHealth(otherActor, healthIn({ slug: "same" }))).resolves.toBeTruthy();
    });
    it("the database rejects an eleventh picture", async () => {
      const imgs = Array.from({ length: 11 }, (_, i) => ({ key: `${jeur.id}/health/${String(i).padStart(32, "0")}`, width: 800, height: 600 }));
      await expect(HealthListing.create({ villageId: jeur.id, slug: "x", kind: "clinic", name: "n", images: imgs })).rejects.toThrow();
    });
  });

  describe("classifieds", () => {
    it("sold listings are hidden by default and shown with show=all", async () => {
      await market.createClassified(actor, marketIn({ title: "Free plot" }));
      const sold = await market.createClassified(actor, marketIn({ title: "Sold plot" }));
      await market.setClassifiedSaleState(actor, sold.id, "sold");
      expect((await marketRepo.listPublicClassifieds(jeur.id, { state: "available", sort: "newest" }, pg())).total).toBe(1);
      expect((await marketRepo.listPublicClassifieds(jeur.id, { state: "all", sort: "newest" }, pg())).total).toBe(2);
    });
    it("price sort puts listings without a price last in both directions", async () => {
      await market.createClassified(actor, marketIn({ title: "No price" }));
      for (const price of [700000, 300000, 500000]) await market.createClassified(actor, marketIn({ title: `Plot ${price}`, price }));
      const low = await marketRepo.listPublicClassifieds(jeur.id, { state: "all", sort: "price_low" }, pg());
      const high = await marketRepo.listPublicClassifieds(jeur.id, { state: "all", sort: "price_high" }, pg());
      expect(low.items.map((i) => i.price)).toEqual([300000, 500000, 700000, null]);
      expect(high.items.map((i) => i.price)).toEqual([700000, 500000, 300000, null]);
    });
    it("clearing the price on edit really clears it", async () => {
      const c = await market.createClassified(actor, marketIn({ price: 500000 }));
      const updated = await market.updateClassified(actor, c.id, marketIn({ price: undefined }));
      expect(updated.price).toBeNull();
    });
    it("a vehicle keeps its details and a land listing has none; filters by category; isolates villages", async () => {
      const vehicle = await market.createClassified(actor, marketIn({ category: "vehicle", title: "Bike", vehicle: { vehicleKind: "passenger", wheels: 2, number: "MH42AB1234", model: "", fuel: "petrol", hasLoan: "no", hasInsurance: "yes", hasRcBook: "yes" } }));
      expect(vehicle.vehicle?.number).toBe("MH42AB1234");
      expect(vehicle.land).toBeNull();
      await market.createClassified(otherActor, marketIn({ category: "vehicle", title: "Other bike", vehicle: { vehicleKind: "passenger", wheels: 2, number: "MH42AB9999" } }));
      const r = await marketRepo.listPublicClassifieds(jeur.id, { state: "all", sort: "newest", category: "vehicle" }, pg());
      expect(r.items.map((i) => i.title)).toEqual(["Bike"]);
    });
    it("changing the category of a listing clears the old details", async () => {
      const c = await market.createClassified(actor, marketIn({ land: { gatNo: "5", ctsNo: "", gpHouseNo: "", naStatus: "unknown", ctsStatus: "unknown", areaName: "", plotType: "", ownership: "" } }));
      expect(c.land?.gatNo).toBe("5");
      const v = await market.updateClassified(actor, c.id, marketIn({ category: "vehicle", vehicle: { vehicleKind: "goods", wheels: 4, number: "MH42AB1234" } }));
      expect(v.land).toBeNull();
      expect(v.vehicle?.wheels).toBe(4);
    });
  });

  describe("rentals: new details", () => {
    it("stores vehicle-hire details, clears them when the type changes, and filters by passenger/goods", async () => {
      const rentals = await import("@/server/services/rental-service");
      const rentalRepo = await import("@/server/repositories/rental-repository");
      const base = { title: "Tempo", type: "vehicle", description: "", amount: 1500, unit: "trip" as const, layout: "" as const, areaSqft: undefined, roadFacing: false, address: "", area: "", contactName: "", phone: "9876543210", whatsapp: "", availability: "available" as const, status: "published" as const, slug: "" };
      const goods = await rentals.createRental(actor, { ...base, vehicleHire: { vehicleKind: "goods", number: "MH42AB1234", model: "", capacityKg: 1000, seats: undefined, ac: "", fuel: "diesel", driverExperienceYears: 5 } } as never);
      await rentals.createRental(actor, { ...base, title: "Jeep", vehicleHire: { vehicleKind: "passenger", number: "", model: "", seats: 7, capacityKg: undefined, ac: "ac", fuel: "", driverExperienceYears: undefined } } as never);
      const r = await rentalRepo.listPublicRentals(jeur.id, { availability: "all", sort: "newest", type: "vehicle", vehicleKind: "goods" }, pg());
      expect(r.items.map((i) => i.title)).toEqual(["Tempo"]);
      expect(goods.vehicleHire?.capacityKg).toBe(1000);
      const house = await rentals.updateRental(actor, goods.id, { ...base, title: "Tempo", type: "house", vehicleHire: undefined } as never);
      expect(house.vehicleHire).toBeNull();
    });
  });
});
