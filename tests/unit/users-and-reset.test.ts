import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { fakeModels, resetFakeDb, seedUser } from "../setup/fake-models";
import { hashToken } from "@/lib/auth/token";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);

const { verifyCredentials, createUserRecord, DuplicateEmailError, markLoggedIn } = await import("@/lib/auth/users");
const { createPasswordResetToken, isResetTokenUsable, resetPasswordWithToken, RESET_TTL_MINUTES } = await import("@/lib/auth/password-reset");
const { createSessionRecord, resolveSession } = await import("@/lib/auth/sessions");

beforeEach(() => {
  resetFakeDb();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("verifyCredentials", () => {
  it("returns the user for the right email and password", async () => {
    const { password, id } = await seedUser({ email: "admin@example.com", role: "admin" });
    expect(await verifyCredentials("admin@example.com", password)).toMatchObject({ id, email: "admin@example.com", role: "admin" });
  });
  it("is case- and whitespace-insensitive for the email", async () => {
    const { password } = await seedUser({ email: "admin@example.com" });
    expect(await verifyCredentials("  ADMIN@Example.com ", password)).not.toBeNull();
  });
  it("rejects a wrong password", async () => {
    await seedUser();
    expect(await verifyCredentials("admin@example.com", "wrong password here")).toBeNull();
  });
  it("rejects an unknown email", async () => {
    await seedUser();
    expect(await verifyCredentials("nobody@example.com", "correct horse battery staple")).toBeNull();
  });
  it("rejects an inactive account even with the right password", async () => {
    const { password } = await seedUser({ isActive: false });
    expect(await verifyCredentials("admin@example.com", password)).toBeNull();
  });
  it("always runs one password comparison, so timing does not reveal valid emails", async () => {
    const spy = vi.spyOn(bcrypt, "compare");
    const { password } = await seedUser({ isActive: false });
    await verifyCredentials("nobody@example.com", "x");
    await verifyCredentials("admin@example.com", "x");
    await verifyCredentials("admin@example.com", password); // inactive
    expect(spy).toHaveBeenCalledTimes(3);
  });
  it("returns null (and never queries) when given non-string values such as NoSQL operator objects", async () => {
    await seedUser();
    const find = vi.spyOn(fakeModels.User, "findOne");
    // @ts-expect-error deliberately wrong types, as an attacker's request body could carry
    expect(await verifyCredentials({ $ne: "" }, { $ne: "" })).toBeNull();
    // @ts-expect-error deliberately wrong types
    expect(await verifyCredentials(null, undefined)).toBeNull();
    expect(find).not.toHaveBeenCalled();
  });
  it("does not accept an account whose password is unusable (never set)", async () => {
    await createUserRecord({ name: "New", email: "new@example.com", role: "editor" });
    expect(await verifyCredentials("new@example.com", "")).toBeNull();
    expect(await verifyCredentials("new@example.com", "anything at all goes")).toBeNull();
  });
});

describe("createUserRecord / markLoggedIn", () => {
  it("creates a lowercase-email user with a hashed, unusable password", async () => {
    const u = await createUserRecord({ name: " Asha ", email: " Asha@Example.com ", role: "editor", extraPermissions: ["rentals:manage"] });
    expect(u).toMatchObject({ email: "asha@example.com", name: "Asha", role: "editor" });
    const row = fakeModels.User.docs[0];
    expect(String(row.passwordHash)).toMatch(/^\$2/);
    expect(row.extraPermissions).toEqual(["rentals:manage"]);
  });
  it("rejects a duplicate email with a clear error", async () => {
    await createUserRecord({ name: "A", email: "a@example.com", role: "admin" });
    await expect(createUserRecord({ name: "B", email: "A@example.com", role: "admin" })).rejects.toBeInstanceOf(DuplicateEmailError);
  });
  it("records the last login time", async () => {
    const { id } = await seedUser();
    await markLoggedIn(id);
    expect((fakeModels.User.docs[0].lastLoginAt as Date).getTime()).toBe(Date.now());
  });
});

describe("password reset links", () => {
  it("creates a token that is stored hashed and expires in an hour", async () => {
    const { id } = await seedUser();
    const { token, expiresAt } = await createPasswordResetToken(id);
    const row = fakeModels.PasswordReset.docs[0];
    expect(row.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(fakeModels.PasswordReset.docs)).not.toContain(token);
    expect(expiresAt.getTime() - Date.now()).toBe(RESET_TTL_MINUTES * 60 * 1000);
    expect(await isResetTokenUsable(token)).toBe(true);
  });
  it("a new link cancels the user's older links", async () => {
    const { id } = await seedUser();
    const first = await createPasswordResetToken(id);
    const second = await createPasswordResetToken(id);
    expect(await isResetTokenUsable(first.token)).toBe(false);
    expect(await isResetTokenUsable(second.token)).toBe(true);
  });
  it("sets the new password, which then works for login (and the old one does not)", async () => {
    const { id, password } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    const res = await resetPasswordWithToken(token, "a brand new passphrase");
    expect(res).toEqual({ ok: true, userId: id });
    expect(await verifyCredentials("admin@example.com", "a brand new passphrase")).not.toBeNull();
    expect(await verifyCredentials("admin@example.com", password)).toBeNull();
    expect(fakeModels.User.docs[0].passwordChangedAt).toBeInstanceOf(Date);
  });
  it("works only once", async () => {
    const { id } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    expect((await resetPasswordWithToken(token, "a brand new passphrase")).ok).toBe(true);
    expect(await resetPasswordWithToken(token, "another new passphrase")).toEqual({ ok: false, reason: "invalid_token" });
  });
  it("only one of several simultaneous attempts wins", async () => {
    const { id } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    const results = await Promise.all(Array.from({ length: 5 }, (_, i) => resetPasswordWithToken(token, `parallel passphrase ${i}`)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });
  it("is refused after the link expires", async () => {
    const { id } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    vi.setSystemTime(Date.now() + (RESET_TTL_MINUTES + 1) * 60 * 1000);
    expect(await isResetTokenUsable(token)).toBe(false);
    expect(await resetPasswordWithToken(token, "a brand new passphrase")).toEqual({ ok: false, reason: "invalid_token" });
  });
  it("refuses a weak password without using up the token", async () => {
    const { id } = await seedUser();
    const { token } = await createPasswordResetToken(id);
    expect(await resetPasswordWithToken(token, "short")).toEqual({ ok: false, reason: "weak_password" });
    expect(await isResetTokenUsable(token)).toBe(true);
  });
  it.each(["", "nope", "a".repeat(43), "../../etc/passwd"])("refuses unknown or malformed token %j", async (t) => {
    await seedUser();
    expect(await resetPasswordWithToken(t, "a brand new passphrase")).toEqual({ ok: false, reason: "invalid_token" });
    expect(await isResetTokenUsable(t)).toBe(false);
  });
  it("signs the user out of every session when the password changes", async () => {
    const { id } = await seedUser();
    const s1 = await createSessionRecord(id);
    const s2 = await createSessionRecord(id);
    const { token } = await createPasswordResetToken(id);
    await resetPasswordWithToken(token, "a brand new passphrase");
    expect(await resolveSession(s1.token)).toBeNull();
    expect(await resolveSession(s2.token)).toBeNull();
  });
  it("does not touch other users", async () => {
    const a = await seedUser({ email: "a@example.com" });
    const b = await seedUser({ email: "b@example.com" });
    const sb = await createSessionRecord(b.id);
    const { token } = await createPasswordResetToken(a.id);
    await resetPasswordWithToken(token, "a brand new passphrase");
    expect(await resolveSession(sb.token)).not.toBeNull();
    expect(await verifyCredentials("b@example.com", b.password)).not.toBeNull();
  });
});
