import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb, seedUser } from "../setup/fake-models";
import { SESSION_ABSOLUTE_MS, SESSION_IDLE_MS, SESSION_REFRESH_AFTER_MS, hashToken } from "@/lib/auth/token";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);

const { createSessionRecord, resolveSession, revokeAllSessions, revokeSessionByToken } = await import("@/lib/auth/sessions");

beforeEach(() => {
  resetFakeDb();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("sessions", () => {
  it("a new session resolves to the user, with the role read from the database", async () => {
    const { id } = await seedUser({ role: "editor", name: "Asha", extraPermissions: ["rentals:manage"] });
    const { token } = await createSessionRecord(id, { ip: "1.1.1.1", userAgent: "UA" });
    expect(await resolveSession(token)).toMatchObject({ id, name: "Asha", role: "editor", extraPermissions: ["rentals:manage"], villageId: null });
  });
  it("stores only the token hash", async () => {
    const { id } = await seedUser();
    const { token } = await createSessionRecord(id);
    const [row] = fakeModels.Session.docs;
    expect(row.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(fakeModels.Session.docs)).not.toContain(token);
  });
  it("each login gets a different token (no session fixation)", async () => {
    const { id } = await seedUser();
    const a = await createSessionRecord(id);
    const b = await createSessionRecord(id);
    expect(a.token).not.toBe(b.token);
  });
  it.each([undefined, null, "", "garbage", "a".repeat(43)])("rejects unknown or malformed token %j", async (t) => {
    await seedUser();
    expect(await resolveSession(t as string | undefined)).toBeNull();
  });

  describe("expiry", () => {
    it("expires after the idle timeout and removes the row", async () => {
      const { id } = await seedUser();
      const { token } = await createSessionRecord(id);
      vi.setSystemTime(Date.now() + SESSION_IDLE_MS + 1000);
      expect(await resolveSession(token)).toBeNull();
      expect(fakeModels.Session.docs).toHaveLength(0);
    });
    it("stays alive while the user is active, and slides the idle window forward", async () => {
      const { id } = await seedUser();
      const { token } = await createSessionRecord(id);
      const start = Date.now();
      for (let i = 1; i <= 5; i++) {
        vi.setSystemTime(start + i * (SESSION_IDLE_MS - 60 * 1000)); // always just inside the idle window
        if (start + i * (SESSION_IDLE_MS - 60 * 1000) > start + SESSION_ABSOLUTE_MS) break;
        expect(await resolveSession(token)).not.toBeNull();
      }
    });
    it("never outlives the absolute limit, however active", async () => {
      const { id } = await seedUser();
      const { token } = await createSessionRecord(id);
      const start = Date.now();
      const step = 60 * 60 * 1000;
      for (let t = step; t < SESSION_ABSOLUTE_MS; t += step) {
        vi.setSystemTime(start + t);
        expect(await resolveSession(token)).not.toBeNull();
      }
      vi.setSystemTime(start + SESSION_ABSOLUTE_MS + 1000);
      expect(await resolveSession(token)).toBeNull();
    });
    it("does not write to the database on every request", async () => {
      const { id } = await seedUser();
      const { token } = await createSessionRecord(id);
      const before = fakeModels.Session.docs[0].lastSeenAt;
      vi.setSystemTime(Date.now() + 60 * 1000);
      await resolveSession(token);
      expect(fakeModels.Session.docs[0].lastSeenAt).toEqual(before);
      vi.setSystemTime(Date.now() + SESSION_REFRESH_AFTER_MS);
      await resolveSession(token);
      expect(fakeModels.Session.docs[0].lastSeenAt).not.toEqual(before);
    });
  });

  describe("revocation and live account state", () => {
    it("logout revokes the session so a stolen cookie stops working", async () => {
      const { id } = await seedUser();
      const { token } = await createSessionRecord(id);
      await revokeSessionByToken(token);
      expect(await resolveSession(token)).toBeNull();
    });
    it("revokeAllSessions signs a user out everywhere but leaves other users alone", async () => {
      const a = await seedUser({ email: "a@x.com" });
      const b = await seedUser({ email: "b@x.com" });
      const a1 = await createSessionRecord(a.id);
      const a2 = await createSessionRecord(a.id);
      const b1 = await createSessionRecord(b.id);
      expect(await revokeAllSessions(a.id)).toBe(2);
      expect(await resolveSession(a1.token)).toBeNull();
      expect(await resolveSession(a2.token)).toBeNull();
      expect(await resolveSession(b1.token)).not.toBeNull();
    });
    it("deactivating a user ends their session on the next request", async () => {
      const { id } = await seedUser();
      const { token } = await createSessionRecord(id);
      expect(await resolveSession(token)).not.toBeNull();
      await fakeModels.User.updateOne({ _id: fakeModels.User.docs[0]._id }, { $set: { isActive: false } });
      expect(await resolveSession(token)).toBeNull();
      expect(fakeModels.Session.docs).toHaveLength(0);
    });
    it("a role change applies immediately (no stale role in a cookie)", async () => {
      const { id } = await seedUser({ role: "admin" });
      const { token } = await createSessionRecord(id);
      expect((await resolveSession(token))?.role).toBe("admin");
      await fakeModels.User.updateOne({ _id: fakeModels.User.docs[0]._id }, { $set: { role: "editor" } });
      expect((await resolveSession(token))?.role).toBe("editor");
    });
    it("a deleted user's session does not resolve", async () => {
      const { id } = await seedUser();
      const { token } = await createSessionRecord(id);
      fakeModels.User.reset();
      expect(await resolveSession(token)).toBeNull();
    });
    it("drops unknown permission strings found in the database", async () => {
      const { id } = await seedUser({ role: "editor", extraPermissions: ["rentals:manage", "root:everything"] });
      const { token } = await createSessionRecord(id);
      expect((await resolveSession(token))?.extraPermissions).toEqual(["rentals:manage"]);
    });
  });
});
