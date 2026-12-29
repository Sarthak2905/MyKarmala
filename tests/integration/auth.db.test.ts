import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDb, type TestDb } from "../setup/db";
import type { Model } from "mongoose";
import { PasswordReset, RateLimit, Session, User } from "@/models";

// startTestDb already connected the default Mongoose connection, so the services' own connectDB() becomes a no-op here.
vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));

const db: TestDb = await startTestDb();
if (!db.available) console.warn(`\n[integration:auth] SKIPPED, no test database: ${db.reason}\n`);

describe.skipIf(!db.available)("auth against a real MongoDB", () => {
  let svc: {
    users: typeof import("@/lib/auth/users");
    sessions: typeof import("@/lib/auth/sessions");
    limits: typeof import("@/lib/auth/rate-limit");
    reset: typeof import("@/lib/auth/password-reset");
  };

  beforeAll(async () => {
    svc = {
      users: await import("@/lib/auth/users"),
      sessions: await import("@/lib/auth/sessions"),
      limits: await import("@/lib/auth/rate-limit"),
      reset: await import("@/lib/auth/password-reset"),
    };
    for (const m of [User, Session, RateLimit, PasswordReset]) await m.createIndexes();
  });
  afterAll(async () => db.stop());
  beforeEach(async () => {
    for (const m of [User, Session, RateLimit, PasswordReset] as unknown as Model<unknown>[]) await m.deleteMany({});
  });

  const makeUser = async (email = "admin@example.com", password = "correct horse battery staple") => {
    const { hashPassword } = await import("@/lib/auth/password");
    const u = await User.create({ name: "Admin", email, role: "admin", passwordHash: await hashPassword(password) });
    return { id: String(u._id), password };
  };

  it("declares TTL indexes so expired sessions, counters and links are removed automatically", async () => {
    for (const m of [Session, RateLimit, PasswordReset]) {
      const ttl = (await m.collection.indexes()).filter((i) => i.expireAfterSeconds === 0);
      expect(ttl, m.modelName).toHaveLength(1);
    }
  });

  it("enforces unique emails, token hashes and limiter keys", async () => {
    await makeUser("dup@example.com");
    await expect(makeUser("DUP@example.com")).rejects.toMatchObject({ code: 11000 });
    await Session.create({ userId: (await User.findOne())!._id, tokenHash: "h", expiresAt: new Date(Date.now() + 1000), absoluteExpiresAt: new Date(Date.now() + 1000) });
    await expect(Session.create({ userId: (await User.findOne())!._id, tokenHash: "h", expiresAt: new Date(), absoluteExpiresAt: new Date() })).rejects.toMatchObject({ code: 11000 });
  });

  it("logs in, resolves, and revokes a session end to end", async () => {
    const { id, password } = await makeUser();
    expect(await svc.users.verifyCredentials("admin@example.com", password)).toMatchObject({ id });
    const { token } = await svc.sessions.createSessionRecord(id);
    expect(await svc.sessions.resolveSession(token)).toMatchObject({ id, role: "admin" });
    await svc.sessions.revokeSessionByToken(token);
    expect(await svc.sessions.resolveSession(token)).toBeNull();
  });

  it("never returns the password hash through a normal query", async () => {
    await makeUser();
    expect(await User.findOne().lean()).not.toHaveProperty("passwordHash");
  });

  it("counts parallel failed logins exactly (no lost updates, no duplicate-key crash)", async () => {
    const keys = svc.limits.loginLimitKeys("1.1.1.1", "a@example.com");
    await Promise.all(Array.from({ length: 25 }, () => svc.limits.recordFailures(keys)));
    const rows = await RateLimit.find();
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.count === 25)).toBe(true);
    expect((await svc.limits.checkLimits(keys)).blocked).toBe(true);
  });

  it("starts a fresh window after the old one expired", async () => {
    const keys = svc.limits.loginLimitKeys("1.1.1.1", "a@example.com");
    await Promise.all(Array.from({ length: 6 }, () => svc.limits.recordFailures(keys)));
    await RateLimit.updateMany({}, { $set: { resetAt: new Date(Date.now() - 1000) } }); // pretend the window ended
    expect((await svc.limits.checkLimits(keys)).blocked).toBe(false);
    await svc.limits.recordFailures(keys);
    expect((await RateLimit.find()).every((r) => r.count === 1)).toBe(true);
  });

  it("lets exactly one of many simultaneous reset attempts succeed", async () => {
    const { id } = await makeUser();
    const { token } = await svc.reset.createPasswordResetToken(id);
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => svc.reset.resetPasswordWithToken(token, `parallel passphrase ${i}`)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("reset sets the new password and signs out every session", async () => {
    const { id } = await makeUser();
    const s = await svc.sessions.createSessionRecord(id);
    const { token } = await svc.reset.createPasswordResetToken(id);
    expect((await svc.reset.resetPasswordWithToken(token, "a brand new passphrase")).ok).toBe(true);
    expect(await svc.sessions.resolveSession(s.token)).toBeNull();
    expect(await svc.users.verifyCredentials("admin@example.com", "a brand new passphrase")).not.toBeNull();
  });

  it("rejects an expired reset link", async () => {
    const { id } = await makeUser();
    const { token } = await svc.reset.createPasswordResetToken(id);
    await PasswordReset.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await svc.reset.isResetTokenUsable(token)).toBe(false);
    expect(await svc.reset.resetPasswordWithToken(token, "a brand new passphrase")).toEqual({ ok: false, reason: "invalid_token" });
  });

  it("treats NoSQL operators in credentials as plain, failing values", async () => {
    await makeUser();
    // @ts-expect-error deliberately wrong types, as an attacker's JSON body would send
    expect(await svc.users.verifyCredentials({ $ne: "" }, { $ne: "" })).toBeNull();
  });
});
