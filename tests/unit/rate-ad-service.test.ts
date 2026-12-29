import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb } from "../setup/fake-models";
import type { AuthUser } from "@/lib/auth/types";
import type { AdvertisementDTO, PaymentDTO } from "@/types/advertisement";
import type { GoldRateDTO } from "@/types/rate";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);

const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));

const store = { rates: [] as (GoldRateDTO & { villageId: string })[], ads: [] as (AdvertisementDTO & { villageId: string })[], seq: 0 };
const nextId = () => (++store.seq).toString(16).padStart(24, "0");
const tick = () => new Date(Date.UTC(2026, 11, 1) + ++store.seq * 1000).toISOString();

vi.mock("@/server/repositories/rate-repository", () => ({
  // The newest entry that is not in the future, like the real query.
  getCurrentRate: async (v: string, now = new Date()) => {
    const rows = store.rates.filter((r) => r.villageId === v && new Date(r.effectiveAt) <= now).sort((a, b) => b.effectiveAt.localeCompare(a.effectiveAt));
    return rows[0] ? { ...rows[0] } : null;
  },
  listRates: async (v: string, limit: number) => store.rates.filter((r) => r.villageId === v).sort((a, b) => b.effectiveAt.localeCompare(a.effectiveAt)).slice(0, limit),
  findRateById: async (v: string, id: string) => { const r = store.rates.find((x) => x.villageId === v && x.id === id); return r ? { ...r } : null; },
  insertRate: async (v: string, d: { gold24: number; gold22: number; silverPerKg: number; effectiveAt: Date; note: string }) => {
    const row = { id: nextId(), villageId: v, ...d, effectiveAt: d.effectiveAt.toISOString(), createdAt: "" };
    store.rates.push(row);
    return { ...row };
  },
  deleteRateById: async (v: string, id: string) => { const i = store.rates.findIndex((x) => x.villageId === v && x.id === id); if (i < 0) return false; store.rates.splice(i, 1); return true; },
}));

const withMoney = (ad: AdvertisementDTO): AdvertisementDTO => ({ ...ad, paidAmount: ad.payments.reduce((s, p) => s + p.amount, 0) });
vi.mock("@/server/repositories/ad-repository", () => ({
  findAdById: async (v: string, id: string) => { const a = store.ads.find((x) => x.villageId === v && x.id === id); return a ? withMoney({ ...a, payments: [...a.payments], images: [...a.images] }) : null; },
  listAdminAds: async (v: string) => ({ items: store.ads.filter((a) => a.villageId === v), total: store.ads.length }),
  insertAd: async (v: string, d: Record<string, unknown>) => {
    const row = { id: nextId(), villageId: v, businessName: "", linkUrl: "", contactNumber: "", notes: "", payments: [], paidAmount: 0, status: "draft", createdAt: "", updatedAt: tick(), ...d, startDate: (d.startDate as Date).toISOString(), endDate: (d.endDate as Date).toISOString() } as unknown as AdvertisementDTO & { villageId: string };
    store.ads.push(row);
    return withMoney({ ...row });
  },
  updateAdById: async (v: string, id: string, d: Record<string, unknown>) => {
    const row = store.ads.find((x) => x.villageId === v && x.id === id);
    if (!row) return null;
    Object.assign(row, d, { updatedAt: tick() });
    if (d.startDate instanceof Date) row.startDate = d.startDate.toISOString();
    if (d.endDate instanceof Date) row.endDate = d.endDate.toISOString();
    return withMoney({ ...row });
  },
  // Optimistic concurrency: refuse when the ad changed since it was read.
  pushPaymentIfUnchanged: async (v: string, id: string, expected: string, p: { amount: number; method: string; note: string }, status: AdvertisementDTO["paymentStatus"]) => {
    const row = store.ads.find((x) => x.villageId === v && x.id === id && x.updatedAt === expected);
    if (!row) return null;
    row.payments.push({ id: nextId(), amount: p.amount, method: p.method, note: p.note, paidAt: "" } as PaymentDTO);
    row.paymentStatus = status;
    row.updatedAt = tick();
    return withMoney({ ...row });
  },
  pullPaymentIfUnchanged: async (v: string, id: string, paymentId: string, expected: string, status: AdvertisementDTO["paymentStatus"]) => {
    const row = store.ads.find((x) => x.villageId === v && x.id === id && x.updatedAt === expected);
    if (!row) return null;
    row.payments = row.payments.filter((p) => p.id !== paymentId);
    row.paymentStatus = status;
    row.updatedAt = tick();
    return withMoney({ ...row });
  },
  deleteAdById: async (v: string, id: string) => { const i = store.ads.findIndex((x) => x.villageId === v && x.id === id); if (i < 0) return false; store.ads.splice(i, 1); return true; },
}));

const rateSvc = await import("@/server/services/rate-service");
const adSvc = await import("@/server/services/ad-service");
const { ConflictError, ForbiddenError, NotFoundError, ValidationError } = await import("@/server/errors");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const editor: AuthUser = { ...admin, role: "editor" };
const adManager: AuthUser = { ...admin, role: "ad_manager" };
const logs = () => fakeModels.ActivityLog.docs.map((d) => d.action);

beforeEach(() => {
  resetFakeDb();
  store.rates = [];
  store.ads = [];
  store.seq = 0;
});

// ---------------------------------------------------------------- rates
const rate = (over: Record<string, unknown> = {}) => ({ gold24: 125000, gold22: 114500, silverPerKg: 230000, effectiveAt: null as Date | null, note: "", confirmLargeChange: false, ...over });

describe("rates: permissions", () => {
  it("an ad manager cannot manage rates; an editor cannot unless granted", async () => {
    await expect(rateSvc.addRate(adManager, rate())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(rateSvc.getRatesForAdmin(adManager)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(rateSvc.deleteRate(adManager, "1".repeat(24))).rejects.toBeInstanceOf(ForbiddenError);
    await expect(rateSvc.addRate(editor, rate())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(rateSvc.addRate({ ...editor, extraPermissions: ["gold-rates:manage"] }, rate())).resolves.toBeTruthy();
  });
});

describe("rates: add", () => {
  it("saves in the actor's village and logs", async () => {
    const r = await rateSvc.addRate(admin, rate());
    expect(r.gold24).toBe(125000);
    expect(store.rates[0].villageId).toBe(V1);
    expect(logs()).toContain("rate.create");
  });
  it("defaults the time to now", async () => {
    const before = Date.now();
    const r = await rateSvc.addRate(admin, rate());
    expect(new Date(r.effectiveAt).getTime()).toBeGreaterThanOrEqual(before - 5);
  });
  it("accepts a normal daily move without confirmation", async () => {
    await rateSvc.addRate(admin, rate({ effectiveAt: new Date("2026-12-01T05:00:00Z") }));
    await expect(rateSvc.addRate(admin, rate({ gold24: 126500, effectiveAt: new Date("2026-12-02T05:00:00Z") }))).resolves.toBeTruthy();
  });
  it("blocks a jump of more than 20% (an extra zero) until it is confirmed", async () => {
    await rateSvc.addRate(admin, rate({ effectiveAt: new Date("2026-12-01T05:00:00Z") }));
    const typo = rate({ gold24: 1250000, effectiveAt: new Date("2026-12-02T05:00:00Z") });
    await expect(rateSvc.addRate(admin, typo)).rejects.toBeInstanceOf(ValidationError);
    expect(store.rates).toHaveLength(1);
    await expect(rateSvc.addRate(admin, { ...typo, confirmLargeChange: true })).resolves.toBeTruthy();
    expect(store.rates).toHaveLength(2);
  });
  it("the very first entry needs no confirmation", async () => {
    await expect(rateSvc.addRate(admin, rate({ gold24: 9000000, gold22: 8000000 }))).resolves.toBeTruthy();
  });
  it("the large-change check compares with the entry BEFORE the given time, not the newest one", async () => {
    await rateSvc.addRate(admin, rate({ gold24: 100000, gold22: 90000, effectiveAt: new Date("2026-12-10T05:00:00Z") }));
    // A back-dated entry is compared with nothing earlier, so it is allowed.
    await expect(rateSvc.addRate(admin, rate({ gold24: 500000, gold22: 450000, effectiveAt: new Date("2026-12-01T05:00:00Z") }))).resolves.toBeTruthy();
  });
});

describe("rates: delete and read", () => {
  it("the previous entry becomes current again after deleting the latest", async () => {
    const first = await rateSvc.addRate(admin, rate({ effectiveAt: new Date("2026-12-01T05:00:00Z") }));
    const second = await rateSvc.addRate(admin, rate({ gold24: 126000, effectiveAt: new Date("2026-12-02T05:00:00Z") }));
    expect((await rateSvc.getRatesForAdmin(admin)).current?.id).toBe(second.id);
    await rateSvc.deleteRate(admin, second.id);
    expect((await rateSvc.getRatesForAdmin(admin)).current?.id).toBe(first.id);
    expect(logs()).toContain("rate.delete");
  });
  it("with no entries there is no current rate", async () => expect((await rateSvc.getRatesForAdmin(admin)).current).toBeNull());
  it("IDOR: another village's admin cannot delete it", async () => {
    const r = await rateSvc.addRate(admin, rate());
    await expect(rateSvc.deleteRate({ ...admin, villageId: V2 }, r.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(store.rates).toHaveLength(1);
  });
});

// ---------------------------------------------------------------- ads
const adInput = (over: Record<string, unknown> = {}) => ({
  advertiserName: "राम स्टोअर्स", businessName: "", linkUrl: "", placement: "homepage_banner" as const,
  startDate: "2026-12-01", endDate: "2027-12-01", amount: 2500, contactNumber: "", notes: "", ...over,
});
const banner = [{ key: `${"a".repeat(24)}/advertisements/${"1".repeat(32)}`, width: 970, height: 250, url: "u", thumbUrl: "t" }];
/** Put a picture on a stored ad, as the image upload flow would have. */
const withBanner = (id: string) => { const a = store.ads.find((x) => x.id === id)!; a.images = banner; };
const NOW = new Date("2026-12-23T10:00:00Z");

describe("ads: permissions", () => {
  it("an ad manager can manage ads; an editor cannot", async () => {
    await expect(adSvc.createAd(adManager, adInput())).resolves.toBeTruthy();
    await expect(adSvc.createAd(editor, adInput())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(adSvc.recordPayment(editor, "1".repeat(24), { amount: 1, method: "cash", note: "" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(adSvc.deleteAd(editor, "1".repeat(24))).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("ads: create and edit", () => {
  it("creates a draft with the right payment status, in the actor's village, and logs it", async () => {
    const a = await adSvc.createAd(admin, adInput());
    expect(a.status).toBe("draft");
    expect(a.paymentStatus).toBe("unpaid");
    expect(store.ads[0].villageId).toBe(V1);
    expect(logs()).toContain("ad.create");
  });
  it("a free advertisement counts as paid", async () => expect((await adSvc.createAd(admin, adInput({ amount: 0 }))).paymentStatus).toBe("paid"));
  it("stores the dates as IST start and end of day", async () => {
    const a = await adSvc.createAd(admin, adInput({ startDate: "2026-12-24", endDate: "2026-12-25" }));
    expect(a.startDate).toBe("2026-12-23T18:30:00.000Z");
    expect(a.endDate).toBe("2026-12-25T18:29:59.999Z");
  });
  it("the amount can never be lowered below what was already paid", async () => {
    const a = await adSvc.createAd(admin, adInput());
    await adSvc.recordPayment(admin, a.id, { amount: 1500, method: "cash", note: "" });
    await expect(adSvc.updateAd(admin, a.id, adInput({ amount: 1000 }))).rejects.toBeInstanceOf(ValidationError);
    expect((await adSvc.updateAd(admin, a.id, adInput({ amount: 1500 }))).paymentStatus).toBe("paid");
  });
  it("raising the amount turns 'paid' back into 'partial'", async () => {
    const a = await adSvc.createAd(admin, adInput());
    await adSvc.recordPayment(admin, a.id, { amount: 2500, method: "upi", note: "" });
    expect((await adSvc.updateAd(admin, a.id, adInput({ amount: 4000 }))).paymentStatus).toBe("partial");
  });
});

describe("ads: going live", () => {
  it("cannot go live without a banner", async () => {
    const a = await adSvc.createAd(admin, adInput());
    await expect(adSvc.changeAdStatus(admin, a.id, "active", NOW)).rejects.toBeInstanceOf(ConflictError);
    expect(store.ads[0].status).toBe("draft");
  });
  it("cannot go live after the end date", async () => {
    const a = await adSvc.createAd(admin, adInput({ startDate: "2026-01-01", endDate: "2026-02-01" }));
    withBanner(a.id);
    await expect(adSvc.changeAdStatus(admin, a.id, "active", NOW)).rejects.toBeInstanceOf(ConflictError);
  });
  it("goes live with a banner and a future end, then pauses and resumes", async () => {
    const a = await adSvc.createAd(admin, adInput());
    withBanner(a.id);
    expect((await adSvc.changeAdStatus(admin, a.id, "active", NOW)).status).toBe("active");
    expect((await adSvc.changeAdStatus(admin, a.id, "paused", NOW)).status).toBe("paused");
    expect((await adSvc.changeAdStatus(admin, a.id, "active", NOW)).status).toBe("active");
    expect(logs()).toEqual(expect.arrayContaining(["ad.activate", "ad.pause"]));
  });
  it("refuses impossible moves (draft straight to paused, no-op)", async () => {
    const a = await adSvc.createAd(admin, adInput());
    await expect(adSvc.changeAdStatus(admin, a.id, "paused", NOW)).rejects.toBeInstanceOf(ConflictError);
    await expect(adSvc.changeAdStatus(admin, a.id, "draft", NOW)).rejects.toBeInstanceOf(ConflictError);
  });
  it("an ad past its end date counts as expired: it can only go back to draft", async () => {
    const a = await adSvc.createAd(admin, adInput({ startDate: "2026-01-01", endDate: "2026-12-01" }));
    store.ads[0].status = "active"; // was live, nobody switched it off
    await expect(adSvc.changeAdStatus(admin, a.id, "paused", NOW)).rejects.toBeInstanceOf(ConflictError);
    expect((await adSvc.changeAdStatus(admin, a.id, "draft", NOW)).status).toBe("draft");
  });
  it("a live ad cannot lose its banner", async () => {
    const a = await adSvc.createAd(admin, adInput());
    withBanner(a.id);
    await adSvc.changeAdStatus(admin, a.id, "active", NOW);
    // prepareImagesForSave is real here; an empty list means "remove all pictures".
    await expect(adSvc.updateAd(admin, a.id, { ...adInput(), images: [] })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("ads: payments", () => {
  it("records partial then full payment and updates the status each time", async () => {
    const a = await adSvc.createAd(admin, adInput());
    const p1 = await adSvc.recordPayment(admin, a.id, { amount: 1000, method: "cash", note: "advance" });
    expect(p1.paymentStatus).toBe("partial");
    expect(p1.paidAmount).toBe(1000);
    const p2 = await adSvc.recordPayment(admin, a.id, { amount: 1500, method: "upi", note: "" });
    expect(p2.paymentStatus).toBe("paid");
    expect(logs().filter((l) => l === "ad.payment")).toHaveLength(2);
  });
  it("refuses more than is still due", async () => {
    const a = await adSvc.createAd(admin, adInput());
    await expect(adSvc.recordPayment(admin, a.id, { amount: 2501, method: "cash", note: "" })).rejects.toBeInstanceOf(ValidationError);
    expect(store.ads[0].payments).toHaveLength(0);
  });
  it("refuses a payment on a fully paid or free advertisement", async () => {
    const a = await adSvc.createAd(admin, adInput({ amount: 0 }));
    await expect(adSvc.recordPayment(admin, a.id, { amount: 1, method: "cash", note: "" })).rejects.toBeInstanceOf(ConflictError);
  });
  it("two clerks paying at the same moment cannot overpay: the second one is told to reload", async () => {
    const a = await adSvc.createAd(admin, adInput({ amount: 1000 }));
    const repo = await import("@/server/repositories/ad-repository");
    const realPush = repo.pushPaymentIfUnchanged;
    // Simulate another person saving between this request's read and its write.
    const spy = vi.spyOn(repo, "pushPaymentIfUnchanged").mockImplementationOnce(async (...args) => {
      await realPush(args[0], args[1], args[2], { amount: 1000, method: "cash", note: "other clerk" }, "paid", "x");
      return realPush(...args);
    });
    await expect(adSvc.recordPayment(admin, a.id, { amount: 1000, method: "cash", note: "" })).rejects.toBeInstanceOf(ConflictError);
    expect(store.ads[0].payments).toHaveLength(1);
    spy.mockRestore();
  });
  it("removes a mistaken payment and recomputes the status", async () => {
    const a = await adSvc.createAd(admin, adInput());
    const paid = await adSvc.recordPayment(admin, a.id, { amount: 2500, method: "cash", note: "" });
    const after = await adSvc.removePayment(admin, a.id, paid.payments[0].id);
    expect(after.paymentStatus).toBe("unpaid");
    expect(after.paidAmount).toBe(0);
    expect(logs()).toContain("ad.payment_removed");
  });
  it("removing a payment that does not exist is 'not found'", async () => {
    const a = await adSvc.createAd(admin, adInput());
    await expect(adSvc.removePayment(admin, a.id, "9".repeat(24))).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("ads: delete and isolation", () => {
  it("a live ad cannot be deleted; a paused or draft one can", async () => {
    const a = await adSvc.createAd(admin, adInput());
    withBanner(a.id);
    await adSvc.changeAdStatus(admin, a.id, "active", NOW);
    await expect(adSvc.deleteAd(admin, a.id, NOW)).rejects.toBeInstanceOf(ConflictError);
    await adSvc.changeAdStatus(admin, a.id, "paused", NOW);
    await adSvc.deleteAd(admin, a.id, NOW);
    expect(store.ads).toHaveLength(0);
    expect(logs()).toContain("ad.delete");
  });
  it("an ad that already ended can be deleted even if its stored status is still active", async () => {
    const a = await adSvc.createAd(admin, adInput({ startDate: "2026-01-01", endDate: "2026-02-01" }));
    store.ads[0].status = "active";
    await expect(adSvc.deleteAd(admin, a.id, NOW)).resolves.toBeUndefined();
  });
  it("IDOR: another village's admin gets 'not found' for read, edit, status, payment and delete", async () => {
    const a = await adSvc.createAd(admin, adInput());
    const other: AuthUser = { ...admin, villageId: V2 };
    await expect(adSvc.getAdForAdmin(other, a.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(adSvc.updateAd(other, a.id, adInput())).rejects.toBeInstanceOf(NotFoundError);
    await expect(adSvc.changeAdStatus(other, a.id, "active", NOW)).rejects.toBeInstanceOf(NotFoundError);
    await expect(adSvc.recordPayment(other, a.id, { amount: 1, method: "cash", note: "" })).rejects.toBeInstanceOf(NotFoundError);
    await expect(adSvc.deleteAd(other, a.id, NOW)).rejects.toBeInstanceOf(NotFoundError);
    expect(store.ads[0].payments).toHaveLength(0);
  });
});
