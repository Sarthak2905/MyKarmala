import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb } from "../setup/fake-models";
import type { AuthUser } from "@/lib/auth/types";
import type { NewsInput } from "@/lib/validations/news";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);

const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));

type Row = Record<string, unknown> & { id: string; villageId: string; slug: string; status: string; images: unknown[]; publishedAt: string | null };
const store = { news: [] as Row[], rentals: [] as Row[], seq: 0 };
const nextId = () => (++store.seq).toString(16).padStart(24, "0");

/** One in-memory repository factory for both modules. Scopes by village and returns copies, like the real ones. */
function repoFor(key: "news" | "rentals", names: { find: string; slug: string; insert: string; update: string; del: string; list: string }) {
  const rows = () => store[key];
  return {
    [names.find]: async (v: string, id: string) => { const r = rows().find((x) => x.villageId === v && x.id === id); return r ? { ...r } : null; },
    [names.slug]: async (v: string, slug: string, ex?: string) => rows().some((x) => x.villageId === v && x.slug === slug && x.id !== ex),
    [names.insert]: async (v: string, data: Record<string, unknown>) => {
      const row = { id: nextId(), villageId: v, createdAt: "", updatedAt: "", ...data, publishedAt: data.publishedAt ? (data.publishedAt as Date).toISOString() : null } as unknown as Row;
      rows().push(row);
      return { ...row };
    },
    [names.update]: async (v: string, id: string, data: Record<string, unknown>) => {
      const row = rows().find((x) => x.villageId === v && x.id === id);
      if (!row) return null;
      Object.assign(row, data, data.publishedAt !== undefined ? { publishedAt: data.publishedAt ? (data.publishedAt as Date).toISOString() : null } : {});
      return { ...row };
    },
    [names.del]: async (v: string, id: string) => { const i = rows().findIndex((x) => x.villageId === v && x.id === id); if (i < 0) return false; rows().splice(i, 1); return true; },
    [names.list]: async (v: string) => ({ items: rows().filter((x) => x.villageId === v), total: rows().length }),
  };
}
vi.mock("@/server/repositories/news-repository", () => repoFor("news", { find: "findNewsById", slug: "newsSlugExists", insert: "insertNews", update: "updateNewsById", del: "deleteNewsById", list: "listAdminNews" }));
vi.mock("@/server/repositories/rental-repository", () => repoFor("rentals", { find: "findRentalById", slug: "rentalSlugExists", insert: "insertRental", update: "updateRentalById", del: "deleteRentalById", list: "listAdminRentals" }));

const news = await import("@/server/services/news-service");
const rentals = await import("@/server/services/rental-service");
const { ConflictError, ForbiddenError, NotFoundError } = await import("@/server/errors");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const editor: AuthUser = { ...admin, role: "editor" };
const adManager: AuthUser = { ...admin, role: "ad_manager" };
const logs = () => fakeModels.ActivityLog.docs.map((d) => d.action);

const newsInput = (over: Record<string, unknown> = {}) => ({ title: "ग्रामसभा रविवारी", category: "सूचना", summary: "सर्वांनी यावे", body: "", authorName: "", status: "draft" as const, isFeatured: false, slug: "", seoTitle: "", seoDescription: "", ...over }) as NewsInput;
const rentalInput = (over: Record<string, unknown> = {}) => ({ title: "दोन खोल्यांचे घर", type: "house", description: "", amount: 5000, unit: "month" as const, layout: "" as const, areaSqft: undefined, roadFacing: false, vehicleHire: undefined, address: "", area: "", gaon: "", contactName: "", phone: "9876543210", whatsapp: "", availability: "available" as const, status: "draft" as const, slug: "", ...over });

beforeEach(() => {
  resetFakeDb();
  store.news = [];
  store.rentals = [];
  store.seq = 0;
});

describe("news permissions", () => {
  it("an editor can manage news (that is their job)", async () => {
    await expect(news.createNews(editor, newsInput())).resolves.toBeTruthy();
  });
  it("an ad manager cannot touch news at all", async () => {
    await expect(news.createNews(adManager, newsInput())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(news.listNewsForAdmin(adManager, { status: "all", page: 1 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(news.changeNewsStatus(adManager, "1".repeat(24), "published")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(news.setNewsFeatured(adManager, "1".repeat(24), true)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(news.deleteNews(adManager, "1".repeat(24))).rejects.toBeInstanceOf(ForbiddenError);
    expect(store.news).toHaveLength(0);
  });
});

describe("news lifecycle", () => {
  it("creates a draft in the actor's village with a slug from the headline, and logs it", async () => {
    const s = await news.createNews(admin, newsInput());
    expect(s.slug).toBe("ग्रामसभा-रविवारी");
    expect(store.news[0].villageId).toBe(V1);
    expect(s.publishedAt).toBeNull();
    expect(logs()).toContain("news.create");
  });
  it("gives the second story with the same headline a different address", async () => {
    const a = await news.createNews(admin, newsInput());
    const b = await news.createNews(admin, newsInput());
    expect(b.slug).toBe(`${a.slug}-2`);
  });
  it("rejects a custom address that is taken", async () => {
    await news.createNews(admin, newsInput({ slug: "sabha" }));
    await expect(news.createNews(admin, newsInput({ slug: "sabha" }))).rejects.toMatchObject({ field: "slug" });
  });
  it("sets the publish date when created as published and never moves it later", async () => {
    const s = await news.createNews(admin, newsInput({ status: "published" }));
    expect(s.publishedAt).not.toBeNull();
    const u = await news.updateNews(admin, s.id, newsInput({ status: "published", title: "Renamed story" }));
    expect(u.publishedAt).toBe(s.publishedAt);
    await news.changeNewsStatus(admin, s.id, "draft");
    const again = await news.changeNewsStatus(admin, s.id, "published");
    expect(again.publishedAt).toBe(s.publishedAt);
  });
  it("keeps the address when the headline changes", async () => {
    const s = await news.createNews(admin, newsInput({ title: "Old headline" }));
    const u = await news.updateNews(admin, s.id, newsInput({ title: "New headline" }));
    expect(u.slug).toBe(s.slug);
  });
  it("cannot edit an archived story", async () => {
    const s = await news.createNews(admin, newsInput());
    await news.changeNewsStatus(admin, s.id, "archived");
    await expect(news.updateNews(admin, s.id, newsInput())).rejects.toBeInstanceOf(ConflictError);
  });
  it("cannot publish a story that has no text", async () => {
    const s = await news.createNews(admin, newsInput({ summary: "", body: "" }));
    await expect(news.changeNewsStatus(admin, s.id, "published")).rejects.toBeInstanceOf(ConflictError);
    expect(store.news[0].status).toBe("draft");
  });
  it("follows the allowed status paths and logs each", async () => {
    const s = await news.createNews(admin, newsInput());
    await news.changeNewsStatus(admin, s.id, "published");
    await expect(news.changeNewsStatus(admin, s.id, "published")).rejects.toBeInstanceOf(ConflictError);
    await news.changeNewsStatus(admin, s.id, "draft");
    await news.changeNewsStatus(admin, s.id, "archived");
    await expect(news.changeNewsStatus(admin, s.id, "published")).rejects.toBeInstanceOf(ConflictError);
    await news.changeNewsStatus(admin, s.id, "draft");
    expect(logs()).toEqual(expect.arrayContaining(["news.publish", "news.unpublish", "news.archive", "news.restore"]));
  });
  it("features and unfeatures, but not an archived story", async () => {
    const s = await news.createNews(admin, newsInput());
    expect((await news.setNewsFeatured(admin, s.id, true)).isFeatured).toBe(true);
    expect((await news.setNewsFeatured(admin, s.id, false)).isFeatured).toBe(false);
    await news.changeNewsStatus(admin, s.id, "archived");
    await expect(news.setNewsFeatured(admin, s.id, true)).rejects.toBeInstanceOf(ConflictError);
    expect(logs()).toEqual(expect.arrayContaining(["news.feature", "news.unfeature"]));
  });
  it("only archived stories can be deleted", async () => {
    const s = await news.createNews(admin, newsInput({ status: "published" }));
    await expect(news.deleteNews(admin, s.id)).rejects.toBeInstanceOf(ConflictError);
    await news.changeNewsStatus(admin, s.id, "archived");
    await news.deleteNews(admin, s.id);
    expect(store.news).toHaveLength(0);
    expect(logs()).toContain("news.delete");
  });
  it("IDOR: another village's admin cannot read or change the story", async () => {
    const s = await news.createNews(admin, newsInput());
    const other: AuthUser = { ...admin, villageId: V2 };
    await expect(news.getNewsForAdmin(other, s.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(news.updateNews(other, s.id, newsInput())).rejects.toBeInstanceOf(NotFoundError);
    await expect(news.changeNewsStatus(other, s.id, "published")).rejects.toBeInstanceOf(NotFoundError);
    await expect(news.setNewsFeatured(other, s.id, true)).rejects.toBeInstanceOf(NotFoundError);
    await expect(news.deleteNews(other, s.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(store.news[0].status).toBe("draft");
  });
  it("a super admin without a village works in the default village", async () => {
    const sup: AuthUser = { ...admin, role: "super_admin", villageId: null };
    const s = await news.createNews(sup, newsInput());
    expect(store.news.find((x) => x.id === s.id)?.villageId).toBe(V1);
  });
  it("turns a duplicate-key race into a friendly conflict", async () => {
    const repo = await import("@/server/repositories/news-repository");
    const spy = vi.spyOn(repo, "insertNews").mockRejectedValueOnce(Object.assign(new Error("dup"), { code: 11000 }));
    await expect(news.createNews(admin, newsInput())).rejects.toBeInstanceOf(ConflictError);
    spy.mockRestore();
  });
});

describe("rental permissions", () => {
  it.each([["editor", editor], ["ad_manager", adManager]])("%s cannot manage rentals", async (_n, user) => {
    await expect(rentals.createRental(user, rentalInput())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(rentals.setRentalAvailability(user, "1".repeat(24), "rented")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(rentals.deleteRental(user, "1".repeat(24))).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("an editor with the extra permission can", async () => {
    await expect(rentals.createRental({ ...editor, extraPermissions: ["rentals:manage"] }, rentalInput())).resolves.toBeTruthy();
  });
});

describe("rental lifecycle", () => {
  it("creates in the actor's village and logs", async () => {
    const r = await rentals.createRental(admin, rentalInput());
    expect(store.rentals[0].villageId).toBe(V1);
    expect(r.publishedAt).toBeNull();
    expect(logs()).toContain("rental.create");
  });
  it("cannot publish without a phone or WhatsApp", async () => {
    const r = await rentals.createRental(admin, rentalInput({ phone: "", whatsapp: "" }));
    await expect(rentals.changeRentalStatus(admin, r.id, "published")).rejects.toBeInstanceOf(ConflictError);
    const w = await rentals.createRental(admin, rentalInput({ phone: "", whatsapp: "9876543210" }));
    await expect(rentals.changeRentalStatus(admin, w.id, "published")).resolves.toMatchObject({ status: "published" });
  });
  it("marks rented and available again, logging each", async () => {
    const r = await rentals.createRental(admin, rentalInput({ status: "published" }));
    expect((await rentals.setRentalAvailability(admin, r.id, "rented")).availability).toBe("rented");
    expect((await rentals.setRentalAvailability(admin, r.id, "available")).availability).toBe("available");
    expect(logs()).toEqual(expect.arrayContaining(["rental.rented", "rental.available"]));
  });
  it("cannot change availability of an archived listing", async () => {
    const r = await rentals.createRental(admin, rentalInput());
    await rentals.changeRentalStatus(admin, r.id, "archived");
    await expect(rentals.setRentalAvailability(admin, r.id, "rented")).rejects.toBeInstanceOf(ConflictError);
  });
  it("only archived listings can be deleted", async () => {
    const r = await rentals.createRental(admin, rentalInput());
    await expect(rentals.deleteRental(admin, r.id)).rejects.toBeInstanceOf(ConflictError);
    await rentals.changeRentalStatus(admin, r.id, "archived");
    await rentals.deleteRental(admin, r.id);
    expect(store.rentals).toHaveLength(0);
  });
  it("IDOR: another village's admin gets 'not found' everywhere", async () => {
    const r = await rentals.createRental(admin, rentalInput());
    const other: AuthUser = { ...admin, villageId: V2 };
    await expect(rentals.getRentalForAdmin(other, r.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(rentals.updateRental(other, r.id, rentalInput())).rejects.toBeInstanceOf(NotFoundError);
    await expect(rentals.setRentalAvailability(other, r.id, "rented")).rejects.toBeInstanceOf(NotFoundError);
    await expect(rentals.deleteRental(other, r.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(store.rentals[0].availability).toBe("available");
  });
});
