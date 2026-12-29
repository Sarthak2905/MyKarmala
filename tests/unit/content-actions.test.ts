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

const news = { createNews: vi.fn(), updateNews: vi.fn(), changeNewsStatus: vi.fn(), setNewsFeatured: vi.fn(), deleteNews: vi.fn() };
const rentals = { createRental: vi.fn(), updateRental: vi.fn(), changeRentalStatus: vi.fn(), setRentalAvailability: vi.fn(), deleteRental: vi.fn() };
const healthSvc = { createHealth: vi.fn(), updateHealth: vi.fn(), changeHealthStatus: vi.fn(), deleteHealth: vi.fn() };
const marketSvc = { createClassified: vi.fn(), updateClassified: vi.fn(), changeClassifiedStatus: vi.fn(), setClassifiedSaleState: vi.fn(), deleteClassified: vi.fn() };
const contactSvc = { createContact: vi.fn(), updateContact: vi.fn(), changeContactStatus: vi.fn(), deleteContact: vi.fn() };
const rates = { addRate: vi.fn(), deleteRate: vi.fn() };
const ads = { createAd: vi.fn(), updateAd: vi.fn(), changeAdStatus: vi.fn(), deleteAd: vi.fn(), recordPayment: vi.fn(), removePayment: vi.fn() };
const users = { inviteUser: vi.fn(), updateUser: vi.fn(), setUserActive: vi.fn(), createResetLink: vi.fn() };
vi.mock("@/server/services/news-service", () => news);
vi.mock("@/server/services/rental-service", () => rentals);
vi.mock("@/server/services/rate-service", () => rates);
vi.mock("@/server/services/health-service", () => healthSvc);
vi.mock("@/server/services/classified-service", () => marketSvc);
vi.mock("@/server/services/contact-service", () => contactSvc);
vi.mock("@/server/services/ad-service", () => ads);
vi.mock("@/server/services/user-service", () => users);

const newsA = await import("@/actions/news");
const rentalA = await import("@/actions/rental");
const rateA = await import("@/actions/rate");
const healthA = await import("@/actions/health");
const marketA = await import("@/actions/classified");
const contactA = await import("@/actions/contact");
const adA = await import("@/actions/advertisement");
const userA = await import("@/actions/user");
const { createSessionRecord } = await import("@/lib/auth/sessions");
const { ConflictError, ForbiddenError, NotFoundError, ValidationError } = await import("@/server/errors");

async function signInAs(role: string, extra: string[] = []) {
  const { id } = await seedUser({ role, email: `${role}@example.com`, extraPermissions: extra });
  mockRequest.cookies.set(SESSION_COOKIE, (await createSessionRecord(id)).token);
}
const form = (fields: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};
const id = new Types.ObjectId().toString();
const allMocks = [...Object.values(news), ...Object.values(rentals), ...Object.values(rates), ...Object.values(healthSvc), ...Object.values(marketSvc), ...Object.values(contactSvc), ...Object.values(ads), ...Object.values(users)];

beforeEach(() => {
  resetFakeDb();
  resetMockRequest();
  allMocks.forEach((f) => f.mockReset());
  revalidatePath.mockClear();
});

const validNews = { title: "ग्रामसभा रविवारी", category: "सूचना", summary: "सर्वांनी यावे" };
const validRental = { title: "दोन खोल्यांचे घर", type: "house", amount: "5000", unit: "month", phone: "9876543210" };
const validHealth = { kind: "clinic", name: "पाटील दवाखाना", phone: "9876543210" };
const validMarket = { category: "land_residential", title: "प्लॉट विक्रीसाठी", phone: "9876543210" };
const validRate = { gold24: "125000", gold22: "114500", silverPerKg: "230000" };
const validAd = { advertiserName: "राम स्टोअर्स", placement: "homepage_banner", startDate: "2026-12-24", endDate: "2027-01-23", amount: "2500" };
const validUser = { name: "रवी पाटील", email: "ravi@example.com", role: "editor" };

/** Every sensitive entry point, with the service function it must NOT reach when the caller is not allowed. */
const entries: { name: string; call: () => Promise<unknown>; service: ReturnType<typeof vi.fn>; allowed: string[] }[] = [
  { name: "createNewsAction", call: () => newsA.createNewsAction(undefined, form(validNews)), service: news.createNews, allowed: ["admin", "editor", "super_admin"] },
  { name: "updateNewsAction", call: () => newsA.updateNewsAction(id, undefined, form(validNews)), service: news.updateNews, allowed: ["admin", "editor", "super_admin"] },
  { name: "deleteNewsAction", call: () => newsA.deleteNewsAction(form({ id })), service: news.deleteNews, allowed: ["admin", "editor", "super_admin"] },
  { name: "toggleNewsFeaturedAction", call: () => newsA.toggleNewsFeaturedAction(form({ id, featured: "on" })), service: news.setNewsFeatured, allowed: ["admin", "editor", "super_admin"] },
  { name: "createRentalAction", call: () => rentalA.createRentalAction(undefined, form(validRental)), service: rentals.createRental, allowed: ["admin", "super_admin"] },
  { name: "setRentalAvailabilityAction", call: () => rentalA.setRentalAvailabilityAction(form({ id, to: "rented" })), service: rentals.setRentalAvailability, allowed: ["admin", "super_admin"] },
  { name: "deleteRentalAction", call: () => rentalA.deleteRentalAction(form({ id })), service: rentals.deleteRental, allowed: ["admin", "super_admin"] },
  { name: "createHealthAction", call: () => healthA.createHealthAction(undefined as never, form(validHealth)), service: healthSvc.createHealth, allowed: ["admin", "super_admin"] },
  { name: "updateHealthAction", call: () => healthA.updateHealthAction(id, undefined as never, form(validHealth)), service: healthSvc.updateHealth, allowed: ["admin", "super_admin"] },
  { name: "changeHealthStatusAction", call: () => healthA.changeHealthStatusAction(form({ id, to: "published" })), service: healthSvc.changeHealthStatus, allowed: ["admin", "super_admin"] },
  { name: "deleteHealthAction", call: () => healthA.deleteHealthAction(form({ id })), service: healthSvc.deleteHealth, allowed: ["admin", "super_admin"] },
  { name: "createClassifiedAction", call: () => marketA.createClassifiedAction(undefined as never, form(validMarket)), service: marketSvc.createClassified, allowed: ["admin", "super_admin"] },
  { name: "updateClassifiedAction", call: () => marketA.updateClassifiedAction(id, undefined as never, form(validMarket)), service: marketSvc.updateClassified, allowed: ["admin", "super_admin"] },
  { name: "changeClassifiedStatusAction", call: () => marketA.changeClassifiedStatusAction(form({ id, to: "published" })), service: marketSvc.changeClassifiedStatus, allowed: ["admin", "super_admin"] },
  { name: "setClassifiedSaleStateAction", call: () => marketA.setClassifiedSaleStateAction(form({ id, to: "sold" })), service: marketSvc.setClassifiedSaleState, allowed: ["admin", "super_admin"] },
  { name: "deleteClassifiedAction", call: () => marketA.deleteClassifiedAction(form({ id })), service: marketSvc.deleteClassified, allowed: ["admin", "super_admin"] },
  { name: "addRateAction", call: () => rateA.addRateAction(undefined, form(validRate)), service: rates.addRate, allowed: ["admin", "super_admin"] },
  { name: "deleteRateAction", call: () => rateA.deleteRateAction(form({ id })), service: rates.deleteRate, allowed: ["admin", "super_admin"] },
  { name: "createAdAction", call: () => adA.createAdAction(undefined, form(validAd)), service: ads.createAd, allowed: ["admin", "ad_manager", "super_admin"] },
  { name: "changeAdStatusAction", call: () => adA.changeAdStatusAction(form({ id, to: "active" })), service: ads.changeAdStatus, allowed: ["admin", "ad_manager", "super_admin"] },
  { name: "addPaymentAction", call: () => adA.addPaymentAction(id, undefined, form({ amount: "100", method: "cash" })), service: ads.recordPayment, allowed: ["admin", "ad_manager", "super_admin"] },
  { name: "removePaymentAction", call: () => adA.removePaymentAction(form({ id, paymentId: id })), service: ads.removePayment, allowed: ["admin", "ad_manager", "super_admin"] },
  { name: "deleteAdAction", call: () => adA.deleteAdAction(form({ id })), service: ads.deleteAd, allowed: ["admin", "ad_manager", "super_admin"] },
  { name: "inviteUserAction", call: () => userA.inviteUserAction(undefined, form(validUser)), service: users.inviteUser, allowed: ["super_admin"] },
  { name: "updateUserAction", call: () => userA.updateUserAction(id, undefined, form({ name: "रवी पाटील", role: "admin" })), service: users.updateUser, allowed: ["super_admin"] },
  { name: "setUserActiveAction", call: () => userA.setUserActiveAction(form({ id })), service: users.setUserActive, allowed: ["super_admin"] },
  { name: "createResetLinkAction", call: () => userA.createResetLinkAction(id, undefined), service: users.createResetLink, allowed: ["super_admin"] },
];
const roles = ["admin", "editor", "ad_manager", "super_admin"];

describe("authorization matrix: every action checks the signed-in role itself", () => {
  it.each(entries)("$name: anonymous callers never reach the service", async ({ call, service }) => {
    await call().catch(() => undefined);
    expect(service).not.toHaveBeenCalled();
  });
  for (const e of entries) {
    for (const role of roles) {
      const allowed = e.allowed.includes(role);
      it(`${e.name}: ${role} is ${allowed ? "allowed" : "refused"}`, async () => {
        await signInAs(role);
        // Success paths either resolve or redirect; both mean the service was reached.
        e.service.mockResolvedValue({ user: { email: "x@example.com" }, token: "t".repeat(43), expiresAt: new Date(), id });
        await e.call().catch(() => undefined);
        expect(e.service).toHaveBeenCalledTimes(allowed ? 1 : 0);
      });
    }
  }
  it("an editor with the granted extra permission can manage rentals", async () => {
    await signInAs("editor", ["rentals:manage"]);
    rentals.createRental.mockResolvedValue({ id });
    await expectRedirect(() => rentalA.createRentalAction(undefined, form(validRental)));
    expect(rentals.createRental).toHaveBeenCalledTimes(1);
  });
  it("granting users:manage through extra permissions does not work (never grantable)", async () => {
    await signInAs("editor", ["users:manage"]);
    await userA.inviteUserAction(undefined, form(validUser)).catch(() => undefined);
    expect(users.inviteUser).not.toHaveBeenCalled();
  });
});

describe("news actions", () => {
  beforeEach(() => signInAs("editor"));
  it("create passes only validated fields, redirects, and refreshes public pages", async () => {
    news.createNews.mockResolvedValue({ id });
    const url = await expectRedirect(() => newsA.createNewsAction(undefined, form({ ...validNews, villageId: "evil", authorId: "evil", isFeatured: "on" })));
    expect(url).toBe("/admin/news?notice=created");
    const data = news.createNews.mock.calls[0][1];
    expect(data).toMatchObject({ title: "ग्रामसभा रविवारी", isFeatured: true });
    expect(data).not.toHaveProperty("villageId");
    expect(data).not.toHaveProperty("authorId");
    expect(revalidatePath).toHaveBeenCalled();
  });
  it("returns field errors and keeps what was typed", async () => {
    const state = await newsA.createNewsAction(undefined, form({ title: "x", category: "bad", body: "keep this" }));
    expect(state?.fieldErrors).toMatchObject({ title: expect.any(String), category: expect.any(String) });
    expect(state?.values?.body).toBe("keep this");
    expect(news.createNews).not.toHaveBeenCalled();
  });
  it("a slug clash shows on the slug field", async () => {
    news.createNews.mockRejectedValue(new ConflictError("taken", "slug"));
    expect(await newsA.createNewsAction(undefined, form(validNews))).toMatchObject({ fieldErrors: { slug: "taken" } });
  });
  it("a malformed id is 'not found' and never reaches the service", async () => {
    expect(await newsA.updateNewsAction("not-an-id", undefined, form(validNews))).toMatchObject({ error: expect.any(String) });
    expect(news.updateNews).not.toHaveBeenCalled();
  });
  it("status buttons redirect with the right notice and reject unknown targets", async () => {
    news.changeNewsStatus.mockResolvedValue({});
    expect(await expectRedirect(() => newsA.changeNewsStatusAction(form({ id, to: "published" })))).toBe("/admin/news?notice=published");
    expect(await expectRedirect(() => newsA.changeNewsStatusAction(form({ id, to: "draft" })))).toBe("/admin/news?notice=unpublished");
    expect(await expectRedirect(() => newsA.changeNewsStatusAction(form({ id, to: "archived" })))).toBe("/admin/news?notice=archived");
    expect(await expectRedirect(() => newsA.changeNewsStatusAction(form({ id, to: "draft", from: "archived" })))).toBe("/admin/news?notice=restored");
    expect(await expectRedirect(() => newsA.changeNewsStatusAction(form({ id, to: "deleted" })))).toBe("/admin/news?error=notfound");
    expect(await expectRedirect(() => newsA.changeNewsStatusAction(form({ id: "{$ne:1}", to: "published" })))).toBe("/admin/news?error=notfound");
    expect(news.changeNewsStatus).toHaveBeenCalledTimes(4);
  });
  it("feature toggles say which way", async () => {
    news.setNewsFeatured.mockResolvedValue({});
    expect(await expectRedirect(() => newsA.toggleNewsFeaturedAction(form({ id, featured: "on" })))).toBe("/admin/news?notice=featured");
    expect(news.setNewsFeatured.mock.calls[0][2]).toBe(true);
    expect(await expectRedirect(() => newsA.toggleNewsFeaturedAction(form({ id })))).toBe("/admin/news?notice=unfeatured");
    expect(news.setNewsFeatured.mock.calls[1][2]).toBe(false);
  });
  it("maps conflicts, not-found and unexpected errors to safe codes (no internals leak)", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    news.deleteNews.mockRejectedValueOnce(new ConflictError("Archive first"));
    expect(await expectRedirect(() => newsA.deleteNewsAction(form({ id })))).toBe("/admin/news?error=conflict");
    news.deleteNews.mockRejectedValueOnce(new NotFoundError("Story"));
    expect(await expectRedirect(() => newsA.deleteNewsAction(form({ id })))).toBe("/admin/news?error=notfound");
    news.deleteNews.mockRejectedValueOnce(new Error("mongodb+srv://user:pw@host exploded"));
    const url = await expectRedirect(() => newsA.deleteNewsAction(form({ id })));
    expect(url).toBe("/admin/news?error=failed");
    expect(url).not.toContain("pw@host");
    spy.mockRestore();
  });
});

describe("rental actions", () => {
  beforeEach(() => signInAs("admin"));
  it("availability toggle only accepts rented/available", async () => {
    rentals.setRentalAvailability.mockResolvedValue({});
    expect(await expectRedirect(() => rentalA.setRentalAvailabilityAction(form({ id, to: "rented" })))).toBe("/admin/rentals?notice=rented");
    expect(rentals.setRentalAvailability.mock.calls[0][2]).toBe("rented");
    expect(await expectRedirect(() => rentalA.setRentalAvailabilityAction(form({ id, to: "<script>" })))).toBe("/admin/rentals?notice=available");
    expect(rentals.setRentalAvailability.mock.calls[1][2]).toBe("available");
  });
  it("rejects a bad rent without calling the service", async () => {
    const state = await rentalA.createRentalAction(undefined, form({ ...validRental, amount: "abc" }));
    expect(state?.fieldErrors?.amount).toBeTruthy();
    expect(rentals.createRental).not.toHaveBeenCalled();
  });
});

describe("health and buy & sell actions", () => {
  beforeEach(() => signInAs("admin"));
  it("a diagnostic centre without tests is rejected before the service", async () => {
    const state = await healthA.createHealthAction(undefined as never, form({ ...validHealth, kind: "diagnostic" }));
    expect(state?.fieldErrors?.tests).toBeTruthy();
    expect(healthSvc.createHealth).not.toHaveBeenCalled();
  });
  it("a vehicle without its number is rejected before the service", async () => {
    const state = await marketA.createClassifiedAction(undefined as never, form({ category: "vehicle", title: "बाईक", phone: "9876543210" }));
    expect(state?.fieldErrors?.vehicle_number).toBeTruthy();
    expect(marketSvc.createClassified).not.toHaveBeenCalled();
  });
  it("sold toggle only accepts sold, anything else means available", async () => {
    marketSvc.setClassifiedSaleState.mockResolvedValue({});
    expect(await expectRedirect(() => marketA.setClassifiedSaleStateAction(form({ id, to: "sold" })))).toBe("/admin/market?notice=sold");
    expect(await expectRedirect(() => marketA.setClassifiedSaleStateAction(form({ id, to: "<script>" })))).toBe("/admin/market?notice=available");
    expect(marketSvc.setClassifiedSaleState.mock.calls[1][2]).toBe("available");
  });
  it("a malformed id never reaches the service", async () => {
    await expectRedirect(() => healthA.deleteHealthAction(form({ id: "not-an-id" }))).catch(() => undefined);
    expect(healthSvc.deleteHealth).not.toHaveBeenCalled();
  });
  it("an editor granted health can manage health, but not buy & sell", async () => {
    resetMockRequest();
    await signInAs("editor", ["health:manage"]);
    healthSvc.createHealth.mockResolvedValue({ id });
    await healthA.createHealthAction(undefined as never, form(validHealth)).catch(() => undefined);
    await marketA.createClassifiedAction(undefined as never, form(validMarket)).catch(() => undefined);
    expect(healthSvc.createHealth).toHaveBeenCalledTimes(1);
    expect(marketSvc.createClassified).not.toHaveBeenCalled();
  });
});

describe("important contact actions", () => {
  const valid = { category: "police", name: "पोलीस स्टेशन", phone: "02182220333", gaon: "karmala", status: "published" };
  it("an admin can create a contact and is sent to the list", async () => {
    await signInAs("admin");
    contactSvc.createContact.mockResolvedValue({ id });
    expect(await expectRedirect(() => contactA.createContactAction(undefined as never, form(valid)))).toBe("/admin/contacts?notice=created");
    expect(contactSvc.createContact).toHaveBeenCalledTimes(1);
  });
  it("an invalid contact never reaches the service", async () => {
    await signInAs("admin");
    const state = await contactA.createContactAction(undefined as never, form({ ...valid, phone: "" }));
    expect(state?.fieldErrors?.phone).toBeTruthy();
    expect(contactSvc.createContact).not.toHaveBeenCalled();
  });
  it("an editor without the grant is refused, with the grant is allowed", async () => {
    await signInAs("editor");
    const denied = await contactA.createContactAction(undefined as never, form(valid)).catch(() => "threw");
    expect(contactSvc.createContact).not.toHaveBeenCalled();
    expect(denied).toBeTruthy();
    resetFakeDb();
    resetMockRequest();
    await signInAs("editor", ["contacts:manage"]);
    contactSvc.createContact.mockResolvedValue({ id });
    await expectRedirect(() => contactA.createContactAction(undefined as never, form(valid))).catch(() => undefined);
    expect(contactSvc.createContact).toHaveBeenCalledTimes(1);
  });
  it("an ad manager is refused", async () => {
    await signInAs("ad_manager");
    await contactA.createContactAction(undefined as never, form(valid)).catch(() => undefined);
    expect(contactSvc.createContact).not.toHaveBeenCalled();
  });
  it("a malformed id never reaches the service", async () => {
    await signInAs("admin");
    await contactA.deleteContactAction(form({ id: "not-an-id" })).catch(() => undefined);
    expect(contactSvc.deleteContact).not.toHaveBeenCalled();
  });
});

describe("rate actions", () => {
  beforeEach(() => signInAs("admin"));
  it("saves and stays on the page", async () => {
    rates.addRate.mockResolvedValue({});
    expect(await rateA.addRateAction(undefined, form(validRate))).toEqual({ saved: true });
    expect(revalidatePath).toHaveBeenCalled();
  });
  it("the service's large-change message is shown on the confirmation field", async () => {
    rates.addRate.mockRejectedValue(new ValidationError({ confirmLargeChange: "Tick the box." }));
    expect(await rateA.addRateAction(undefined, form(validRate))).toMatchObject({ fieldErrors: { confirmLargeChange: "Tick the box." } });
  });
  it("22 carat above 24 carat never reaches the service", async () => {
    const state = await rateA.addRateAction(undefined, form({ ...validRate, gold22: "999999" }));
    expect(state?.fieldErrors?.gold22).toBeTruthy();
    expect(rates.addRate).not.toHaveBeenCalled();
  });
  it("delete redirects with a notice or an error code", async () => {
    rates.deleteRate.mockResolvedValueOnce(undefined);
    expect(await expectRedirect(() => rateA.deleteRateAction(form({ id })))).toBe("/admin/gold-rates?notice=deleted");
    rates.deleteRate.mockRejectedValueOnce(new NotFoundError("Rate"));
    expect(await expectRedirect(() => rateA.deleteRateAction(form({ id })))).toBe("/admin/gold-rates?error=notfound");
    expect(await expectRedirect(() => rateA.deleteRateAction(form({ id: "bad" })))).toBe("/admin/gold-rates?error=notfound");
  });
});

describe("advertisement actions", () => {
  beforeEach(() => signInAs("ad_manager"));
  it("status buttons map to notices and refuse unknown targets (no 'expired' by hand)", async () => {
    ads.changeAdStatus.mockResolvedValue({});
    expect(await expectRedirect(() => adA.changeAdStatusAction(form({ id, to: "active" })))).toBe("/admin/advertisements?notice=activated");
    expect(await expectRedirect(() => adA.changeAdStatusAction(form({ id, to: "paused" })))).toBe("/admin/advertisements?notice=paused");
    expect(await expectRedirect(() => adA.changeAdStatusAction(form({ id, to: "draft" })))).toBe("/admin/advertisements?notice=drafted");
    expect(await expectRedirect(() => adA.changeAdStatusAction(form({ id, to: "expired" })))).toBe("/admin/advertisements?error=notfound");
    expect(ads.changeAdStatus).toHaveBeenCalledTimes(3);
  });
  it("a payment goes through validation first (no zero, negative or text amounts)", async () => {
    for (const amount of ["0", "-5", "abc", ""]) {
      const state = await adA.addPaymentAction(id, undefined, form({ amount, method: "cash" }));
      expect(state?.fieldErrors?.amount).toBeTruthy();
    }
    expect(ads.recordPayment).not.toHaveBeenCalled();
  });
  it("a valid payment is saved and the page says so", async () => {
    ads.recordPayment.mockResolvedValue({});
    expect(await adA.addPaymentAction(id, undefined, form({ amount: "1,500", method: "upi" }))).toEqual({ saved: true });
    expect(ads.recordPayment.mock.calls[0][2]).toMatchObject({ amount: 1500, method: "upi" });
  });
  it("overpaying shows the service's message on the amount field", async () => {
    ads.recordPayment.mockRejectedValue(new ValidationError({ amount: "Only ₹100 is still due." }));
    expect(await adA.addPaymentAction(id, undefined, form({ amount: "500", method: "cash" }))).toMatchObject({ fieldErrors: { amount: "Only ₹100 is still due." } });
  });
  it("a reload-needed conflict is shown as a message", async () => {
    ads.recordPayment.mockRejectedValue(new ConflictError("Reload the page and try again."));
    expect(await adA.addPaymentAction(id, undefined, form({ amount: "5", method: "cash" }))).toMatchObject({ error: "Reload the page and try again." });
  });
  it("removing a payment goes back to the edit page", async () => {
    ads.removePayment.mockResolvedValue({});
    expect(await expectRedirect(() => adA.removePaymentAction(form({ id, paymentId: id })))).toBe(`/admin/advertisements/${id}/edit?notice=payment_removed`);
    expect(await expectRedirect(() => adA.removePaymentAction(form({ id, paymentId: "bad" })))).toBe(`/admin/advertisements/${id}/edit?error=notfound`);
    expect(await expectRedirect(() => adA.removePaymentAction(form({ id: "bad", paymentId: id })))).toBe("/admin/advertisements?error=notfound");
  });
  it("an unsafe link is rejected before the service", async () => {
    const state = await adA.createAdAction(undefined, form({ ...validAd, linkUrl: "javascript:alert(1)" }));
    expect(state?.fieldErrors?.linkUrl).toBeTruthy();
    expect(ads.createAd).not.toHaveBeenCalled();
  });
});

describe("user actions", () => {
  beforeEach(() => signInAs("super_admin"));
  it("creating an account returns the one-time link to the page, never a redirect with it in the address", async () => {
    users.inviteUser.mockResolvedValue({ user: { email: "ravi@example.com" }, token: "t".repeat(43), expiresAt: new Date("2026-12-24T00:00:00Z") });
    const state = await userA.inviteUserAction(undefined, form(validUser));
    expect(state?.created?.email).toBe("ravi@example.com");
    expect(state?.created?.link).toMatch(/\/admin\/reset-password\?token=t{43}$/);
    expect(state?.created?.link).toMatch(/^https?:\/\//);
  });
  it("invalid input never reaches the service", async () => {
    const state = await userA.inviteUserAction(undefined, form({ ...validUser, email: "nope", role: "root" }));
    expect(state?.fieldErrors).toMatchObject({ email: expect.any(String), role: expect.any(String) });
    expect(users.inviteUser).not.toHaveBeenCalled();
  });
  it("only grantable extra permissions are passed on", async () => {
    users.inviteUser.mockResolvedValue({ user: { email: "r@example.com" }, token: "t".repeat(43), expiresAt: new Date() });
    await userA.inviteUserAction(undefined, form({ ...validUser, extraPermissions: ["rentals:manage", "users:manage", "settings:manage"] }));
    expect(users.inviteUser.mock.calls[0][1].extraPermissions).toEqual(["rentals:manage"]);
  });
  it("a duplicate email shows on the email field", async () => {
    users.inviteUser.mockRejectedValue(new ConflictError("exists", "email"));
    expect(await userA.inviteUserAction(undefined, form(validUser))).toMatchObject({ fieldErrors: { email: "exists" } });
  });
  it("activate/deactivate read the checkbox and show a safe code when refused", async () => {
    users.setUserActive.mockResolvedValueOnce({});
    expect(await expectRedirect(() => userA.setUserActiveAction(form({ id, active: "on" })))).toBe("/admin/users?notice=activated");
    expect(users.setUserActive.mock.calls[0][2]).toBe(true);
    users.setUserActive.mockResolvedValueOnce({});
    expect(await expectRedirect(() => userA.setUserActiveAction(form({ id })))).toBe("/admin/users?notice=deactivated");
    expect(users.setUserActive.mock.calls[1][2]).toBe(false);
    users.setUserActive.mockRejectedValueOnce(new ConflictError("last super admin"));
    expect(await expectRedirect(() => userA.setUserActiveAction(form({ id })))).toBe("/admin/users?error=conflict");
  });
  it("a reset link comes back as page state; a service refusal is a message", async () => {
    users.createResetLink.mockResolvedValueOnce({ user: { email: "r@example.com" }, token: "t".repeat(43), expiresAt: new Date() });
    expect((await userA.createResetLinkAction(id, undefined))?.created?.link).toContain("token=");
    users.createResetLink.mockRejectedValueOnce(new ConflictError("Activate this account first."));
    expect(await userA.createResetLinkAction(id, undefined)).toEqual({ error: "Activate this account first." });
    users.createResetLink.mockRejectedValueOnce(new ForbiddenError());
    expect((await userA.createResetLinkAction(id, undefined))?.error).toBeTruthy();
  });
});
