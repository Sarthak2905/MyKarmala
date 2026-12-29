import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { resetFakeDb, seedUser } from "../setup/fake-models";
import { FakeStorage } from "../setup/fake-storage";
import { mockRequest, nextHeadersMock, resetMockRequest } from "../setup/next-mocks";
import { SESSION_COOKIE } from "@/lib/auth/token";
import { MAX_UPLOAD_BYTES } from "@/lib/images";

const storage = new FakeStorage();
let storageMode: "ok" | "unconfigured" | "boom" = "ok";
let limitAllowed = true;

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
vi.mock("next/headers", () => nextHeadersMock());
vi.mock("@/lib/auth/rate-limit", () => ({ consumeLimit: async () => limitAllowed }));
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));
vi.mock("@/server/storage", async () => {
  const { StorageNotConfiguredError } = await import("@/server/storage/types");
  return {
    mediaBaseUrl: () => "https://media.test",
    getImageStorage: () => {
      if (storageMode === "unconfigured") throw new StorageNotConfiguredError();
      if (storageMode === "boom") throw new Error("secret connection detail r2-access-key-123");
      return storage;
    },
  };
});

const { POST } = await import("@/app/api/admin/uploads/route");
const { createSessionRecord } = await import("@/lib/auth/sessions");

const ORIGIN = "http://localhost";
async function signInAs(role: string, extraPermissions: string[] = []) {
  const { id } = await seedUser({ role, email: `${role}@example.com`, extraPermissions });
  mockRequest.cookies.set(SESSION_COOKIE, (await createSessionRecord(id)).token);
}
const photo = () => sharp({ create: { width: 640, height: 480, channels: 3, background: "#3366aa" } }).jpeg().toBuffer();

async function send(fields: { module?: string; file?: Buffer | string; filename?: string } = {}, headers: Record<string, string> = { origin: ORIGIN }) {
  const form = new FormData();
  if (fields.module !== undefined) form.set("module", fields.module);
  if (fields.file !== undefined) form.set("file", new File([fields.file as BlobPart], fields.filename ?? "photo.jpg", { type: "image/jpeg" }));
  const res = await POST(new Request(`${ORIGIN}/api/admin/uploads`, { method: "POST", body: form, headers }));
  return { status: res.status, body: (await res.json()) as { image?: { key: string; url: string; thumbUrl: string }; error?: string }, cache: res.headers.get("cache-control") };
}

beforeEach(() => {
  resetFakeDb();
  resetMockRequest();
  storage.reset();
  storageMode = "ok";
  limitAllowed = true;
});

describe("POST /api/admin/uploads", () => {
  it("stores a picture for an admin and returns its key and public addresses", async () => {
    await signInAs("admin");
    const r = await send({ module: "businesses", file: await photo() });
    expect(r.status).toBe(200);
    expect(r.cache).toBe("no-store");
    expect(r.body.image?.key).toMatch(/^a{24}\/businesses\/[a-f0-9]{32}$/);
    expect(r.body.image?.url).toBe(`https://media.test/${r.body.image?.key}/lg.webp`);
    expect(storage.objects.size).toBe(2);
  });

  describe("origin check (route handlers have no built-in CSRF protection)", () => {
    it("blocks a request from another site even with a valid session", async () => {
      await signInAs("admin");
      const r = await send({ module: "businesses", file: await photo() }, { origin: "https://evil.example" });
      expect(r.status).toBe(403);
      expect(storage.puts).toHaveLength(0);
    });
    it("blocks a request with no origin unless the browser says it is same-origin", async () => {
      await signInAs("admin");
      expect((await send({ module: "businesses", file: await photo() }, {})).status).toBe(403);
      expect((await send({ module: "businesses", file: await photo() }, { "sec-fetch-site": "cross-site" })).status).toBe(403);
      expect((await send({ module: "businesses", file: await photo() }, { "sec-fetch-site": "same-site" })).status).toBe(403);
      expect((await send({ module: "businesses", file: await photo() }, { "sec-fetch-site": "same-origin" })).status).toBe(200);
    });
  });

  describe("who may upload", () => {
    it("anonymous visitors get 401 and nothing is stored", async () => {
      const r = await send({ module: "businesses", file: await photo() });
      expect(r.status).toBe(401);
      expect(storage.puts).toHaveLength(0);
    });
    it("an expired or made-up session cookie is the same as no session", async () => {
      mockRequest.cookies.set(SESSION_COOKIE, "not-a-real-token");
      expect((await send({ module: "businesses", file: await photo() })).status).toBe(401);
    });
    it.each(["editor", "ad_manager"])("%s cannot upload business pictures", async (role) => {
      await signInAs(role);
      const r = await send({ module: "businesses", file: await photo() });
      expect(r.status).toBe(403);
      expect(storage.puts).toHaveLength(0);
    });
    it("an editor with the extra services permission can upload for services only", async () => {
      await signInAs("editor", ["services:manage"]);
      expect((await send({ module: "services", file: await photo() })).status).toBe(200);
      expect((await send({ module: "businesses", file: await photo() })).status).toBe(403);
    });
  });

  describe("bad requests", () => {
    beforeEach(() => signInAs("admin"));
    it("rejects an unknown module, including path tricks", async () => {
      for (const name of ["users", "../x", "", "BUSINESSES"]) expect((await send({ module: name, file: await photo() })).status, name).toBe(400);
      expect((await send({ file: await photo() })).status).toBe(400);
    });
    it("rejects a missing file, or text sent in place of a file", async () => {
      expect((await send({ module: "businesses" })).status).toBe(400);
      const form = new FormData();
      form.set("module", "businesses");
      form.set("file", "not a file, just text");
      const res = await POST(new Request(`${ORIGIN}/api/admin/uploads`, { method: "POST", body: form, headers: { origin: ORIGIN } }));
      expect(res.status).toBe(400);
    });
    it("rejects a body that is not multipart form data", async () => {
      const res = await POST(new Request(`${ORIGIN}/api/admin/uploads`, { method: "POST", body: "{}", headers: { origin: ORIGIN, "content-type": "application/json" } }));
      expect(res.status).toBe(400);
    });
    it("rejects a non-picture whatever it is called and says why", async () => {
      const r = await send({ module: "businesses", file: "<script>alert(1)</script>", filename: "innocent.jpg" });
      expect(r.status).toBe(400);
      expect(r.body.error).toMatch(/not a picture/);
      expect(storage.puts).toHaveLength(0);
    });
    it("rejects a declared body that is clearly too large before reading it", async () => {
      const r = await send({ module: "businesses", file: await photo() }, { origin: ORIGIN, "content-length": String(MAX_UPLOAD_BYTES + 1024 * 1024) });
      expect(r.status).toBe(413);
      expect(storage.puts).toHaveLength(0);
    });
    it("rejects a file over the limit even if the declared length was small", async () => {
      const r = await send({ module: "businesses", file: Buffer.alloc(MAX_UPLOAD_BYTES + 1, 1) });
      expect(r.status).toBe(400);
      expect(r.body.error).toMatch(/too large/);
    });
  });

  describe("failures", () => {
    beforeEach(() => signInAs("admin"));
    it("429 when the person has uploaded too much", async () => {
      limitAllowed = false;
      const r = await send({ module: "businesses", file: await photo() });
      expect(r.status).toBe(429);
      expect(storage.puts).toHaveLength(0);
    });
    it("503 with a plain message when R2 is not configured", async () => {
      storageMode = "unconfigured";
      const r = await send({ module: "businesses", file: await photo() });
      expect(r.status).toBe(503);
      expect(r.body.error).toMatch(/not set up/);
    });
    it("500 for anything unexpected, without leaking details", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
      storageMode = "boom";
      const r = await send({ module: "businesses", file: await photo() });
      expect(r.status).toBe(500);
      expect(JSON.stringify(r.body)).not.toContain("r2-access-key-123");
      expect(JSON.stringify(spy.mock.calls)).not.toContain("r2-access-key-123");
      spy.mockRestore();
    });
  });
});
