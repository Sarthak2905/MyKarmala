import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { fakeModels, resetFakeDb, seedUser } from "../setup/fake-models";
import { expectRedirect, mockRequest, nextHeadersMock, nextNavigationMock, resetMockRequest } from "../setup/next-mocks";
import { SESSION_COOKIE } from "@/lib/auth/token";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
vi.mock("next/headers", () => nextHeadersMock());
vi.mock("next/navigation", () => nextNavigationMock());
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

const service = {
  createBusiness: vi.fn(), updateBusiness: vi.fn(), changeBusinessStatus: vi.fn(), setBusinessFeatured: vi.fn(), deleteBusiness: vi.fn(),
  createCategory: vi.fn(), updateCategory: vi.fn(), deleteCategory: vi.fn(),
};
vi.mock("@/server/services/business-service", () => service);

const actions = await import("@/actions/business");
const { createSessionRecord } = await import("@/lib/auth/sessions");
const { ConflictError, NotFoundError } = await import("@/server/errors");

async function signInAs(role: string) {
  const { id } = await seedUser({ role, email: `${role}@example.com` });
  mockRequest.cookies.set(SESSION_COOKIE, (await createSessionRecord(id)).token);
}
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const catId = new Types.ObjectId().toString();
const bizId = new Types.ObjectId().toString();
void fakeModels;

beforeEach(() => {
  resetFakeDb();
  resetMockRequest();
  Object.values(service).forEach((f) => f.mockReset());
  revalidatePath.mockClear();
});

describe("authorization (every action checks, not just the page)", () => {
  it("anonymous callers never reach the service", async () => {
    expect(await actions.createBusinessAction(undefined, form({ name: "Shop", categoryId: catId }))).toMatchObject({ error: expect.stringContaining("permission") });
    expect(await expectRedirect(() => actions.changeStatusAction(form({ id: bizId, to: "published" })))).toBe("/admin/businesses?error=forbidden");
    expect(await expectRedirect(() => actions.deleteBusinessAction(form({ id: bizId })))).toBe("/admin/businesses?error=forbidden");
    expect(await expectRedirect(() => actions.toggleFeaturedAction(form({ id: bizId, featured: "true" })))).toBe("/admin/businesses?error=forbidden");
    expect(await expectRedirect(() => actions.createCategoryAction(form({ name: "औषधे" })))).toBe("/admin/businesses/categories?error=forbidden");
    expect(await expectRedirect(() => actions.updateCategoryAction(form({ id: catId, name: "औषधे" })))).toBe("/admin/businesses/categories?error=forbidden");
    expect(await expectRedirect(() => actions.deleteCategoryAction(form({ id: catId })))).toBe("/admin/businesses/categories?error=forbidden");
    Object.values(service).forEach((f) => expect(f).not.toHaveBeenCalled());
  });
  it.each(["editor", "ad_manager"])("%s is refused", async (role) => {
    await signInAs(role);
    expect(await actions.createBusinessAction(undefined, form({ name: "Shop", categoryId: catId }))).toMatchObject({ error: expect.stringContaining("permission") });
    expect(await expectRedirect(() => actions.deleteBusinessAction(form({ id: bizId })))).toBe("/admin/businesses?error=forbidden");
    expect(service.createBusiness).not.toHaveBeenCalled();
    expect(service.deleteBusiness).not.toHaveBeenCalled();
  });
});

describe("createBusinessAction", () => {
  it("passes only validated data and the signed-in user, then redirects and refreshes the public pages", async () => {
    await signInAs("admin");
    service.createBusiness.mockResolvedValue({ id: bizId });
    const url = await expectRedirect(() => actions.createBusinessAction(undefined, form({ name: "Shop", categoryId: catId, villageId: "evil", phone: "98765 43210" })));
    expect(url).toBe("/admin/businesses?notice=created");
    const [user, data] = service.createBusiness.mock.calls[0];
    expect(user).toMatchObject({ email: "admin@example.com" });
    expect(data).toMatchObject({ name: "Shop", phone: "9876543210" });
    expect(data).not.toHaveProperty("villageId");
    expect(revalidatePath).toHaveBeenCalled();
  });
  it("returns field errors and the typed values without calling the service", async () => {
    await signInAs("admin");
    const state = await actions.createBusinessAction(undefined, form({ name: "S", categoryId: "bad", description: "keep me" }));
    expect(state?.fieldErrors).toMatchObject({ name: expect.any(String), categoryId: expect.any(String) });
    expect(state?.values?.description).toBe("keep me");
    expect(service.createBusiness).not.toHaveBeenCalled();
  });
  it("shows a slug conflict on the slug field", async () => {
    await signInAs("admin");
    service.createBusiness.mockRejectedValue(new ConflictError("taken", "slug"));
    expect(await actions.createBusinessAction(undefined, form({ name: "Shop", categoryId: catId }))).toMatchObject({ fieldErrors: { slug: "taken" } });
  });
  it("hides internal errors from the user", async () => {
    await signInAs("admin");
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    service.createBusiness.mockRejectedValue(new Error("connection string mongodb+srv://user:pw@host failed"));
    const state = await actions.createBusinessAction(undefined, form({ name: "Shop", categoryId: catId }));
    expect(state).toEqual({ error: "Something went wrong. Please try again.", fieldErrors: undefined, values: undefined });
    expect(JSON.stringify(spy.mock.calls)).not.toContain("pw@host");
    spy.mockRestore();
  });
});

describe("updateBusinessAction", () => {
  it("rejects a malformed id as not found", async () => {
    await signInAs("admin");
    expect(await actions.updateBusinessAction("not-an-id", undefined, form({ name: "Shop", categoryId: catId }))).toMatchObject({ error: "This item no longer exists." });
    expect(service.updateBusiness).not.toHaveBeenCalled();
  });
  it("updates and redirects", async () => {
    await signInAs("admin");
    service.updateBusiness.mockResolvedValue({});
    expect(await expectRedirect(() => actions.updateBusinessAction(bizId, undefined, form({ name: "Shop", categoryId: catId })))).toBe("/admin/businesses?notice=updated");
    expect(service.updateBusiness.mock.calls[0][1]).toBe(bizId);
  });
});

describe("row actions", () => {
  beforeEach(() => signInAs("admin"));
  it("publish/unpublish/archive/restore redirect with the right notice", async () => {
    service.changeBusinessStatus.mockResolvedValue({});
    expect(await expectRedirect(() => actions.changeStatusAction(form({ id: bizId, to: "published" })))).toBe("/admin/businesses?notice=published");
    expect(await expectRedirect(() => actions.changeStatusAction(form({ id: bizId, to: "draft" })))).toBe("/admin/businesses?notice=unpublished");
    expect(await expectRedirect(() => actions.changeStatusAction(form({ id: bizId, to: "archived" })))).toBe("/admin/businesses?notice=archived");
    expect(await expectRedirect(() => actions.changeStatusAction(form({ id: bizId, to: "draft", from: "archived" })))).toBe("/admin/businesses?notice=restored");
  });
  it("refuses an unknown target status or bad id before calling the service", async () => {
    expect(await expectRedirect(() => actions.changeStatusAction(form({ id: bizId, to: "deleted" })))).toBe("/admin/businesses?error=notfound");
    expect(await expectRedirect(() => actions.changeStatusAction(form({ id: "{$ne:1}", to: "published" })))).toBe("/admin/businesses?error=notfound");
    expect(service.changeBusinessStatus).not.toHaveBeenCalled();
  });
  it("maps service conflicts and not-found to error codes", async () => {
    service.deleteBusiness.mockRejectedValueOnce(new ConflictError("Archive first"));
    expect(await expectRedirect(() => actions.deleteBusinessAction(form({ id: bizId })))).toBe("/admin/businesses?error=conflict");
    service.deleteBusiness.mockRejectedValueOnce(new NotFoundError("Business"));
    expect(await expectRedirect(() => actions.deleteBusinessAction(form({ id: bizId })))).toBe("/admin/businesses?error=notfound");
  });
  it("feature toggles", async () => {
    service.setBusinessFeatured.mockResolvedValue({});
    expect(await expectRedirect(() => actions.toggleFeaturedAction(form({ id: bizId, featured: "true" })))).toBe("/admin/businesses?notice=featured");
    expect(await expectRedirect(() => actions.toggleFeaturedAction(form({ id: bizId, featured: "false" })))).toBe("/admin/businesses?notice=unfeatured");
  });
  it("delete succeeds", async () => {
    service.deleteBusiness.mockResolvedValue(undefined);
    expect(await expectRedirect(() => actions.deleteBusinessAction(form({ id: bizId })))).toBe("/admin/businesses?notice=deleted");
  });
});

describe("category actions", () => {
  beforeEach(() => signInAs("admin"));
  it("create / update / delete", async () => {
    service.createCategory.mockResolvedValue({});
    service.updateCategory.mockResolvedValue({});
    service.deleteCategory.mockResolvedValue(undefined);
    expect(await expectRedirect(() => actions.createCategoryAction(form({ name: "औषधे" })))).toBe("/admin/businesses/categories?notice=category-created");
    expect(await expectRedirect(() => actions.updateCategoryAction(form({ id: catId, name: "औषधे", sortOrder: "3" })))).toBe("/admin/businesses/categories?notice=category-updated");
    expect(await expectRedirect(() => actions.deleteCategoryAction(form({ id: catId })))).toBe("/admin/businesses/categories?notice=category-deleted");
  });
  it("invalid input and in-use conflicts become error codes", async () => {
    expect(await expectRedirect(() => actions.createCategoryAction(form({ name: "a" })))).toBe("/admin/businesses/categories?error=invalid");
    service.deleteCategory.mockRejectedValue(new ConflictError("in use"));
    expect(await expectRedirect(() => actions.deleteCategoryAction(form({ id: catId })))).toBe("/admin/businesses/categories?error=conflict");
  });
});
