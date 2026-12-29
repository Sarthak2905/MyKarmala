import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb } from "../setup/fake-models";
import type { AuthUser } from "@/lib/auth/types";
import type { BusinessDTO, CategoryDTO } from "@/types/business";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);

const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));

/** In-memory stand-in for the repository. It scopes everything by villageId, like the real one. */
const db = { businesses: [] as (BusinessDTO & { villageId: string })[], categories: [] as (CategoryDTO & { villageId: string })[], seq: 0 };
const nextId = () => (++db.seq).toString(16).padStart(24, "0");

vi.mock("@/server/repositories/business-repository", () => ({
  // Return copies, like the real repository (it builds fresh objects), so a later update cannot change what the service already read.
  findBusinessById: async (v: string, id: string) => {
    const row = db.businesses.find((b) => b.villageId === v && b.id === id);
    return row ? { ...row } : null;
  },
  slugExists: async (v: string, slug: string, ex?: string) => db.businesses.some((b) => b.villageId === v && b.slug === slug && b.id !== ex),
  findCategoryById: async (v: string, id: string) => db.categories.find((c) => c.villageId === v && c.id === id) ?? null,
  categorySlugExists: async (v: string, slug: string) => db.categories.some((c) => c.villageId === v && c.slug === slug),
  insertBusiness: async (v: string, data: Record<string, unknown>) => {
    const cat = db.categories.find((c) => c.id === data.categoryId)!;
    const row = { id: nextId(), villageId: v, categoryName: cat.name, categorySlug: cat.slug, ownerName: "", images: [], createdAt: "", updatedAt: "", ...data, publishedAt: data.publishedAt ? (data.publishedAt as Date).toISOString() : null } as unknown as BusinessDTO & { villageId: string };
    db.businesses.push(row);
    return row;
  },
  updateBusinessById: async (v: string, id: string, data: Record<string, unknown>) => {
    const row = db.businesses.find((b) => b.villageId === v && b.id === id);
    if (!row) return null;
    Object.assign(row, data, data.publishedAt !== undefined ? { publishedAt: data.publishedAt ? (data.publishedAt as Date).toISOString() : null } : {});
    return row;
  },
  deleteBusinessById: async (v: string, id: string) => {
    const i = db.businesses.findIndex((b) => b.villageId === v && b.id === id);
    if (i < 0) return false;
    db.businesses.splice(i, 1);
    return true;
  },
  insertCategory: async (v: string, data: Omit<CategoryDTO, "id">) => {
    const row = { id: nextId(), villageId: v, ...data };
    db.categories.push(row);
    return row;
  },
  updateCategoryById: async (v: string, id: string, data: Partial<CategoryDTO>) => {
    const row = db.categories.find((c) => c.villageId === v && c.id === id);
    if (!row) return null;
    Object.assign(row, data);
    return row;
  },
  categoryInUse: async (v: string, id: string) => db.businesses.some((b) => b.villageId === v && b.categoryId === id),
  deleteCategoryById: async (v: string, id: string) => {
    const i = db.categories.findIndex((c) => c.villageId === v && c.id === id);
    if (i < 0) return false;
    db.categories.splice(i, 1);
    return true;
  },
  listAdminBusinesses: async (v: string) => ({ items: db.businesses.filter((b) => b.villageId === v), total: db.businesses.length }),
  listCategories: async (v: string) => db.categories.filter((c) => c.villageId === v),
}));

const svc = await import("@/server/services/business-service");
const { ConflictError, ForbiddenError, NotFoundError, ValidationError } = await import("@/server/errors");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const editor: AuthUser = { ...admin, role: "editor" };
const adManager: AuthUser = { ...admin, role: "ad_manager" };

const input = (over: Record<string, unknown> = {}) => ({
  name: "जेऊर किराणा", categoryId: "", description: "", ownerName: "", address: "", area: "", gaon: "", phone: "", whatsapp: "", openingHours: "", mapsUrl: "",
  status: "draft" as const, isFeatured: false, slug: "", ...over,
});
let catId = "";
const logs = () => fakeModels.ActivityLog.docs.map((d) => d.action);

beforeEach(async () => {
  resetFakeDb();
  db.businesses = [];
  db.categories = [];
  db.seq = 0;
  const repo = await import("@/server/repositories/business-repository");
  catId = (await repo.insertCategory(V1, { name: "किराणा", slug: "grocery", sortOrder: 1, isActive: true })).id;
});

describe("permissions", () => {
  it.each([["editor", editor], ["ad_manager", adManager]])("%s cannot manage businesses", async (_n, user) => {
    await expect(svc.createBusiness(user, input({ categoryId: catId }))).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.listCategoriesForAdmin(user)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.deleteBusiness(user, "1".repeat(24))).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.businesses).toHaveLength(0);
  });
  it("an editor given the extra permission can manage", async () => {
    const e = { ...editor, extraPermissions: ["businesses:manage" as const] };
    await expect(svc.createBusiness(e, input({ categoryId: catId }))).resolves.toBeTruthy();
  });
});

describe("createBusiness", () => {
  it("creates a draft with a slug made from the name, scoped to the actor's village, and logs it", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId }));
    expect(b.slug).toBe("जेऊर-किराणा");
    expect(db.businesses[0].villageId).toBe(V1);
    expect(b.publishedAt).toBeNull();
    expect(logs()).toContain("business.create");
  });
  it("sets publishedAt when created as published", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId, status: "published" }));
    expect(b.publishedAt).not.toBeNull();
  });
  it("makes slugs unique within the village", async () => {
    const a = await svc.createBusiness(admin, input({ categoryId: catId }));
    const b = await svc.createBusiness(admin, input({ categoryId: catId }));
    expect(b.slug).toBe(`${a.slug}-2`);
  });
  it("rejects a custom slug that is taken", async () => {
    await svc.createBusiness(admin, input({ categoryId: catId, slug: "shop" }));
    await expect(svc.createBusiness(admin, input({ categoryId: catId, slug: "shop" }))).rejects.toMatchObject({ field: "slug" });
  });
  it("rejects a category from another village or an inactive one", async () => {
    const repo = await import("@/server/repositories/business-repository");
    const foreign = await repo.insertCategory(V2, { name: "x-category", slug: "x", sortOrder: 0, isActive: true });
    await expect(svc.createBusiness(admin, input({ categoryId: foreign.id }))).rejects.toBeInstanceOf(ValidationError);
    const off = await repo.insertCategory(V1, { name: "hidden", slug: "hidden", sortOrder: 0, isActive: false });
    await expect(svc.createBusiness(admin, input({ categoryId: off.id }))).rejects.toBeInstanceOf(ValidationError);
    expect(db.businesses).toHaveLength(0);
  });
});

describe("updateBusiness", () => {
  it("keeps the slug when the name changes", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId, name: "Old name" }));
    const u = await svc.updateBusiness(admin, b.id, input({ categoryId: catId, name: "New name" }));
    expect(u.slug).toBe(b.slug);
    expect(u.name).toBe("New name");
  });
  it("changes the slug only when asked, and not to a taken one", async () => {
    const a = await svc.createBusiness(admin, input({ categoryId: catId, name: "A shop" }));
    const b = await svc.createBusiness(admin, input({ categoryId: catId, name: "B shop" }));
    await expect(svc.updateBusiness(admin, b.id, input({ categoryId: catId, name: "B shop", slug: a.slug }))).rejects.toBeInstanceOf(ConflictError);
    expect((await svc.updateBusiness(admin, b.id, input({ categoryId: catId, name: "B shop", slug: "b-new" }))).slug).toBe("b-new");
  });
  it("keeps the original publishedAt when edited again", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId, status: "published" }));
    const u = await svc.updateBusiness(admin, b.id, input({ categoryId: catId, status: "published", name: "Renamed" }));
    expect(u.publishedAt).toBe(b.publishedAt);
  });
  it("cannot edit an archived business", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId }));
    await svc.changeBusinessStatus(admin, b.id, "archived");
    await expect(svc.updateBusiness(admin, b.id, input({ categoryId: catId }))).rejects.toBeInstanceOf(ConflictError);
  });
  it("IDOR: an admin of village 2 cannot read or edit a business of village 1", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId }));
    const other: AuthUser = { ...admin, villageId: V2 };
    await expect(svc.getBusinessForAdmin(other, b.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.updateBusiness(other, b.id, input({ categoryId: catId }))).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.changeBusinessStatus(other, b.id, "published")).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.setBusinessFeatured(other, b.id, true)).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.deleteBusiness(other, b.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(db.businesses[0]).toMatchObject({ status: "draft", isFeatured: false });
  });
});

describe("status changes", () => {
  it("publish, unpublish, archive, restore follow the allowed paths and are logged", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId }));
    expect((await svc.changeBusinessStatus(admin, b.id, "published")).publishedAt).not.toBeNull();
    expect((await svc.changeBusinessStatus(admin, b.id, "draft")).status).toBe("draft");
    await svc.changeBusinessStatus(admin, b.id, "archived");
    await expect(svc.changeBusinessStatus(admin, b.id, "published")).rejects.toBeInstanceOf(ConflictError); // must restore first
    expect((await svc.changeBusinessStatus(admin, b.id, "draft")).status).toBe("draft");
    expect(logs()).toEqual(expect.arrayContaining(["business.publish", "business.unpublish", "business.archive", "business.restore"]));
  });
  it("rejects a no-op change", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId }));
    await expect(svc.changeBusinessStatus(admin, b.id, "draft")).rejects.toBeInstanceOf(ConflictError);
  });
  it("feature and unfeature", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId }));
    expect((await svc.setBusinessFeatured(admin, b.id, true)).isFeatured).toBe(true);
    expect((await svc.setBusinessFeatured(admin, b.id, false)).isFeatured).toBe(false);
    expect(logs()).toEqual(expect.arrayContaining(["business.feature", "business.unfeature"]));
  });
});

describe("deleteBusiness", () => {
  it("only deletes archived businesses", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId, status: "published" }));
    await expect(svc.deleteBusiness(admin, b.id)).rejects.toBeInstanceOf(ConflictError);
    expect(db.businesses).toHaveLength(1);
    await svc.changeBusinessStatus(admin, b.id, "archived");
    await svc.deleteBusiness(admin, b.id);
    expect(db.businesses).toHaveLength(0);
    expect(logs()).toContain("business.delete");
  });
});

describe("categories", () => {
  it("creates with a unique slug and logs", async () => {
    const c = await svc.createCategory(admin, { name: "किराणा", sortOrder: 2, isActive: true });
    expect(c.slug).not.toBe("grocery");
    const d = await svc.createCategory(admin, { name: "किराणा", sortOrder: 3, isActive: true });
    expect(d.slug).toBe(`${c.slug}-2`);
    expect(logs()).toContain("category.create");
  });
  it("updates and hides", async () => {
    const u = await svc.updateCategory(admin, catId, { name: "नवे नाव", sortOrder: 5, isActive: false });
    expect(u).toMatchObject({ name: "नवे नाव", isActive: false });
  });
  it("cannot delete a category that still has businesses, but can once empty", async () => {
    const b = await svc.createBusiness(admin, input({ categoryId: catId }));
    await expect(svc.deleteCategory(admin, catId)).rejects.toBeInstanceOf(ConflictError);
    await svc.changeBusinessStatus(admin, b.id, "archived");
    await expect(svc.deleteCategory(admin, catId)).rejects.toBeInstanceOf(ConflictError); // archived still counts
    await svc.deleteBusiness(admin, b.id);
    await svc.deleteCategory(admin, catId);
    expect(db.categories.find((c) => c.id === catId)).toBeUndefined();
  });
  it("other villages' categories are untouchable", async () => {
    const other: AuthUser = { ...admin, villageId: V2 };
    await expect(svc.updateCategory(other, catId, { name: "hack", sortOrder: 0, isActive: true })).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.deleteCategory(other, catId)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("village resolution", () => {
  it("a super admin without a village works in the default village", async () => {
    const sup: AuthUser = { ...admin, role: "super_admin", villageId: null };
    const b = await svc.createBusiness(sup, input({ categoryId: catId }));
    expect(db.businesses.find((x) => x.id === b.id)?.villageId).toBe(V1);
  });
});
