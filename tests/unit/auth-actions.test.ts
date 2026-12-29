import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb, seedUser } from "../setup/fake-models";
import { expectRedirect, mockRequest, nextHeadersMock, nextNavigationMock, resetMockRequest } from "../setup/next-mocks";
import { SESSION_COOKIE } from "@/lib/auth/token";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
vi.mock("next/headers", () => nextHeadersMock());
vi.mock("next/navigation", () => nextNavigationMock());

const { loginAction, logoutAction, resetPasswordAction } = await import("@/actions/auth");
const { createPasswordResetToken } = await import("@/lib/auth/password-reset");
const { resolveSession } = await import("@/lib/auth/sessions");

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const logins = (email: string, password: string) => loginAction(undefined, form({ email, password }));
const actions = () => fakeModels.ActivityLog.docs.map((d) => d.action);

beforeEach(() => {
  resetFakeDb();
  resetMockRequest();
});

describe("loginAction", () => {
  it("signs in with valid credentials: sets a secure cookie, records the session and redirects", async () => {
    const { password, id } = await seedUser({ email: "admin@example.com" });
    const url = await expectRedirect(() => logins("admin@example.com", password));
    expect(url).toBe("/admin/dashboard");

    const [cookie] = mockRequest.setCookies;
    expect(cookie.name).toBe(SESSION_COOKIE);
    expect(cookie.options).toMatchObject({ httpOnly: true, sameSite: "strict", path: "/" });
    expect(await resolveSession(cookie.value)).toMatchObject({ id });
    expect(fakeModels.Session.docs[0]).toMatchObject({ ip: "203.0.113.5", userAgent: "vitest" });
    expect(fakeModels.User.docs[0].lastLoginAt).toBeInstanceOf(Date);
    expect(actions()).toContain("auth.login");
  });

  it("gives the SAME message for a wrong password, unknown email and inactive account", async () => {
    const active = await seedUser({ email: "a@example.com" });
    const inactive = await seedUser({ email: "b@example.com", isActive: false });
    const wrong = await logins("a@example.com", "wrong password value");
    const unknown = await logins("nobody@example.com", "wrong password value");
    const off = await logins("b@example.com", inactive.password);
    expect(wrong).toEqual({ error: "Invalid email or password." });
    expect(unknown).toEqual(wrong);
    expect(off).toEqual(wrong);
    expect(mockRequest.setCookies).toHaveLength(0);
    void active;
  });

  it("rejects malformed input before touching the database", async () => {
    expect(await logins("not-an-email", "x")).toEqual({ error: "Enter a valid email and password." });
    expect(await loginAction(undefined, form({ email: "a@b.co" }))).toEqual({ error: "Enter a valid email and password." });
    expect(fakeModels.RateLimit.docs).toHaveLength(0);
  });

  it("locks the account/address pair after 5 failures, even for the correct password", async () => {
    const { password } = await seedUser({ email: "admin@example.com" });
    for (let i = 0; i < 5; i++) expect(await logins("admin@example.com", "wrong password value")).toEqual({ error: "Invalid email or password." });
    const blocked = await logins("admin@example.com", password);
    expect(blocked?.error).toMatch(/Too many failed attempts\. Try again in \d+ minute/);
    expect(mockRequest.setCookies).toHaveLength(0);
    expect(actions()).toContain("auth.login_blocked");
  });

  it("the real admin on another address is not locked out by an attacker", async () => {
    const { password } = await seedUser({ email: "admin@example.com" });
    mockRequest.headers["x-real-ip"] = "6.6.6.6";
    for (let i = 0; i < 6; i++) await logins("admin@example.com", "wrong password value");
    mockRequest.headers["x-real-ip"] = "9.9.9.9";
    expect(await expectRedirect(() => logins("admin@example.com", password))).toBe("/admin/dashboard");
  });

  it("logs failures without ever storing the typed password", async () => {
    await seedUser();
    await logins("admin@example.com", "super-secret-typed-value");
    expect(actions()).toContain("auth.login_failed");
    expect(JSON.stringify(fakeModels.ActivityLog.docs)).not.toContain("super-secret-typed-value");
  });

  it("returns a generic error (and no details) when the database fails", async () => {
    const { password } = await seedUser();
    const spy = vi.spyOn(fakeModels.RateLimit, "findOne").mockImplementation(() => {
      throw new Error("mongodb://user:pw@secret-host connection refused");
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await logins("admin@example.com", password);
    expect(res).toEqual({ error: "Something went wrong. Please try again." });
    expect(JSON.stringify(res)).not.toContain("secret-host");
    spy.mockRestore();
  });

  it("each login creates a fresh session token", async () => {
    const { password } = await seedUser();
    await expectRedirect(() => logins("admin@example.com", password));
    await expectRedirect(() => logins("admin@example.com", password));
    expect(new Set(mockRequest.setCookies.map((c) => c.value)).size).toBe(2);
  });
});

describe("logoutAction", () => {
  it("revokes the session, clears the cookie, and records it", async () => {
    const { password } = await seedUser();
    await expectRedirect(() => logins("admin@example.com", password));
    const token = mockRequest.cookies.get(SESSION_COOKIE)!;
    expect(await expectRedirect(() => logoutAction())).toBe("/admin/login");
    expect(mockRequest.cookies.has(SESSION_COOKIE)).toBe(false);
    expect(await resolveSession(token)).toBeNull(); // a copied cookie no longer works
    expect(fakeModels.Session.docs).toHaveLength(0);
    expect(actions()).toContain("auth.logout");
  });
  it("is harmless when nobody is signed in", async () => {
    expect(await expectRedirect(() => logoutAction())).toBe("/admin/login");
  });
});

describe("resetPasswordAction", () => {
  const good = "a brand new passphrase";
  it("sets the password from a valid link and reports success", async () => {
    const { id } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    expect(await resetPasswordAction(undefined, form({ token, password: good, confirm: good }))).toEqual({ success: true });
    expect(actions()).toContain("auth.password_reset");
    expect(await expectRedirect(() => logins("admin@example.com", good))).toBe("/admin/dashboard");
  });
  it("rejects mismatched passwords", async () => {
    const { id } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    expect((await resetPasswordAction(undefined, form({ token, password: good, confirm: "something else entirely" })))?.error).toMatch(/do not match/);
  });
  it("rejects a weak password", async () => {
    const { id } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    expect((await resetPasswordAction(undefined, form({ token, password: "short", confirm: "short" })))?.error).toMatch(/at least 12/);
  });
  it("rejects bad, used and expired tokens with one message", async () => {
    const { id } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    await resetPasswordAction(undefined, form({ token, password: good, confirm: good }));
    const used = await resetPasswordAction(undefined, form({ token, password: good, confirm: good }));
    const bad = await resetPasswordAction(undefined, form({ token: "a".repeat(43), password: good, confirm: good }));
    expect(used?.error).toMatch(/invalid or has expired/);
    expect(bad).toEqual(used);
    expect((await resetPasswordAction(undefined, form({ token: "nope", password: good, confirm: good })))?.error).toBe("This link is not valid.");
  });
  it("rate-limits repeated attempts from one address", async () => {
    const results = [];
    for (let i = 0; i < 12; i++) results.push(await resetPasswordAction(undefined, form({ token: "a".repeat(43), password: good, confirm: good })));
    expect(results.at(-1)?.error).toMatch(/Too many attempts/);
  });
});
