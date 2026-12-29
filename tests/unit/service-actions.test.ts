import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { resetFakeDb, seedUser } from "../setup/fake-models";
import { expectRedirect, mockRequest, nextHeadersMock, nextNavigationMock, resetMockRequest } from "../setup/next-mocks";
import { SESSION_COOKIE } from "@/lib/auth/token";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
vi.mock("next/headers", () => nextHeadersMock());
vi.mock("next/navigation", () => nextNavigationMock());
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

const service = { createService: vi.fn(), updateService: vi.fn(), changeServiceStatus: vi.fn(), deleteService: vi.fn() };
vi.mock("@/server/services/service-service", () => service);

const actions = await import("@/actions/service");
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
const id = new Types.ObjectId().toString();
const valid = { providerName: "राम", category: "electrician", phone: "9876543210" };

beforeEach(() => {
  resetFakeDb();
  resetMockRequest();
  Object.values(service).forEach((f) => f.mockReset());
  revalidatePath.mockClear();
});

describe("authorization (every action checks, not just the page)", () => {
  it("anonymous callers never reach the service", async () => {
    expect(await actions.createServiceAction(undefined, form(valid))).toMatchObject({ error: expect.stringContaining("permission") });
    expect(await actions.updateServiceAction(id, undefined, form(valid))).toMatchObject({ error: expect.stringContaining("permission") });
    expect(await expectRedirect(() => actions.changeServiceStatusAction(form({ id, to: "published" })))).toBe("/admin/services?error=forbidden");
    expect(await expectRedirect(() => actions.deleteServiceAction(form({ id })))).toBe("/admin/services?error=forbidden");
    Object.values(service).forEach((f) => expect(f).not.toHaveBeenCalled());
  });
  it.each(["editor", "ad_manager"])("%s is refused", async (role) => {
    await signInAs(role);
    expect(await actions.createServiceAction(undefined, form(valid))).toMatchObject({ error: expect.stringContaining("permission") });
    expect(await expectRedirect(() => actions.deleteServiceAction(form({ id })))).toBe("/admin/services?error=forbidden");
    expect(service.createService).not.toHaveBeenCalled();
    expect(service.deleteService).not.toHaveBeenCalled();
  });
});

describe("createServiceAction", () => {
  it("passes only validated data and the signed-in user, then redirects and refreshes public pages", async () => {
    await signInAs("admin");
    service.createService.mockResolvedValue({ id });
    const url = await expectRedirect(() => actions.createServiceAction(undefined, form({ ...valid, villageId: "evil", serviceAreas: "जेऊर, केंदूर" })));
    expect(url).toBe("/admin/services?notice=created");
    const [user, data] = service.createService.mock.calls[0];
    expect(user).toMatchObject({ email: "admin@example.com" });
    expect(data).toMatchObject({ providerName: "राम", serviceAreas: ["जेऊर", "केंदूर"] });
    expect(data).not.toHaveProperty("villageId");
    expect(revalidatePath).toHaveBeenCalled();
  });
  it("returns field errors and the typed values without calling the service", async () => {
    await signInAs("admin");
    const state = await actions.createServiceAction(undefined, form({ providerName: "S", category: "bad", description: "keep me" }));
    expect(state?.fieldErrors).toMatchObject({ providerName: expect.any(String), category: expect.any(String) });
    expect(state?.values?.description).toBe("keep me");
    expect(service.createService).not.toHaveBeenCalled();
  });
  it("shows a slug conflict on the slug field", async () => {
    await signInAs("admin");
    service.createService.mockRejectedValue(new ConflictError("taken", "slug"));
    expect(await actions.createServiceAction(undefined, form(valid))).toMatchObject({ fieldErrors: { slug: "taken" } });
  });
  it("hides internal errors from the user", async () => {
    await signInAs("admin");
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    service.createService.mockRejectedValue(new Error("connection string mongodb+srv://user:pw@host failed"));
    const state = await actions.createServiceAction(undefined, form(valid));
    expect(state).toEqual({ error: "Something went wrong. Please try again.", fieldErrors: undefined, values: undefined });
    expect(JSON.stringify(spy.mock.calls)).not.toContain("pw@host");
    spy.mockRestore();
  });
});

describe("updateServiceAction", () => {
  it("rejects a malformed id as not found", async () => {
    await signInAs("admin");
    expect(await actions.updateServiceAction("not-an-id", undefined, form(valid))).toMatchObject({ error: "This item no longer exists." });
    expect(service.updateService).not.toHaveBeenCalled();
  });
  it("updates and redirects", async () => {
    await signInAs("admin");
    service.updateService.mockResolvedValue({});
    expect(await expectRedirect(() => actions.updateServiceAction(id, undefined, form(valid)))).toBe("/admin/services?notice=updated");
    expect(service.updateService.mock.calls[0][1]).toBe(id);
  });
});

describe("row actions", () => {
  beforeEach(() => signInAs("admin"));
  it("publish/unpublish/archive/restore redirect with the right notice", async () => {
    service.changeServiceStatus.mockResolvedValue({});
    expect(await expectRedirect(() => actions.changeServiceStatusAction(form({ id, to: "published" })))).toBe("/admin/services?notice=published");
    expect(await expectRedirect(() => actions.changeServiceStatusAction(form({ id, to: "draft" })))).toBe("/admin/services?notice=unpublished");
    expect(await expectRedirect(() => actions.changeServiceStatusAction(form({ id, to: "archived" })))).toBe("/admin/services?notice=archived");
    expect(await expectRedirect(() => actions.changeServiceStatusAction(form({ id, to: "draft", from: "archived" })))).toBe("/admin/services?notice=restored");
  });
  it("refuses an unknown target status or bad id before calling the service", async () => {
    expect(await expectRedirect(() => actions.changeServiceStatusAction(form({ id, to: "deleted" })))).toBe("/admin/services?error=notfound");
    expect(await expectRedirect(() => actions.changeServiceStatusAction(form({ id: "{$ne:1}", to: "published" })))).toBe("/admin/services?error=notfound");
    expect(service.changeServiceStatus).not.toHaveBeenCalled();
  });
  it("maps conflicts and not-found to error codes", async () => {
    service.deleteService.mockRejectedValueOnce(new ConflictError("Archive first"));
    expect(await expectRedirect(() => actions.deleteServiceAction(form({ id })))).toBe("/admin/services?error=conflict");
    service.deleteService.mockRejectedValueOnce(new NotFoundError("Service"));
    expect(await expectRedirect(() => actions.deleteServiceAction(form({ id })))).toBe("/admin/services?error=notfound");
  });
  it("delete succeeds", async () => {
    service.deleteService.mockResolvedValue(undefined);
    expect(await expectRedirect(() => actions.deleteServiceAction(form({ id })))).toBe("/admin/services?notice=deleted");
  });
});
