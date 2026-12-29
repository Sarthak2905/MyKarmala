import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { fakeModels, resetFakeDb } from "../setup/fake-models";
import { FakeStorage } from "../setup/fake-storage";
import type { AuthUser } from "@/lib/auth/types";
import { MAX_UPLOAD_BYTES } from "@/lib/images";

const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
const storage = new FakeStorage();
const inUse = new Set<string>();
const referenced = new Set<string>();
const inUseCalls: unknown[][] = [];
let limitAllowed = true;
const limiter = vi.fn(async (_key: string, _max: number) => limitAllowed);

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));
vi.mock("@/server/storage", () => ({ getImageStorage: () => storage, mediaBaseUrl: () => "https://media.test" }));
vi.mock("@/lib/auth/rate-limit", () => ({ consumeLimit: (k: string, m: number) => limiter(k, m) }));
vi.mock("@/server/repositories/image-repository", () => ({
  isImageKeyInUse: async (...args: unknown[]) => {
    inUseCalls.push(args);
    return inUse.has(args[1] as string);
  },
  listReferencedImageKeys: async () => referenced,
}));

const svc = await import("@/server/services/image-service");
const { ForbiddenError, ValidationError } = await import("@/server/errors");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const editor: AuthUser = { ...admin, role: "editor" };
const photo = (w = 600, h = 400) => sharp({ create: { width: w, height: h, channels: 3, background: "#c85028" } }).jpeg().toBuffer();
const key = (module = "businesses", village = V1, id = "d".repeat(32)) => `${village}/${module}/${id}`;
const ref = (k: string, width = 800, height = 600) => ({ key: k, width, height });

beforeEach(() => {
  resetFakeDb();
  storage.reset();
  inUse.clear();
  referenced.clear();
  inUseCalls.length = 0;
  limitAllowed = true;
  limiter.mockClear();
});

describe("uploadImage", () => {
  it("stores a large and a small WebP under a random key in the village's module folder", async () => {
    const out = await svc.uploadImage(admin, "businesses", { bytes: await photo(3000, 2000) });
    expect(out.key).toMatch(new RegExp(`^${V1}/businesses/[a-f0-9]{32}$`));
    expect([out.width, out.height]).toEqual([1600, 1067]);
    expect(out.url).toBe(`https://media.test/${out.key}/lg.webp`);
    expect(out.thumbUrl).toBe(`https://media.test/${out.key}/sm.webp`);
    expect([...storage.objects.keys()].sort()).toEqual([`${out.key}/lg.webp`, `${out.key}/sm.webp`]);
    const lg = storage.objects.get(`${out.key}/lg.webp`)!;
    expect(lg.contentType).toBe("image/webp");
    expect(lg.metadata).toEqual({ width: "1600", height: "1067" });
    expect((await sharp(lg.body).metadata()).format).toBe("webp");
  });

  it("never uses a name from the visitor and never reuses a key", async () => {
    const a = await svc.uploadImage(admin, "services", { bytes: await photo() });
    const b = await svc.uploadImage(admin, "services", { bytes: await photo() });
    expect(a.key).not.toBe(b.key);
    expect(a.key.startsWith(`${V1}/services/`)).toBe(true);
  });

  it("is written to the audit log without the picture itself", async () => {
    await svc.uploadImage(admin, "businesses", { bytes: await photo() });
    expect(fakeModels.ActivityLog.docs.map((d) => d.action)).toEqual(["image.upload"]);
  });

  it("each module needs its own permission", async () => {
    await expect(svc.uploadImage(editor, "businesses", { bytes: await photo() })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.uploadImage(editor, "services", { bytes: await photo() })).rejects.toBeInstanceOf(ForbiddenError);
    const granted = { ...editor, extraPermissions: ["services:manage" as const] };
    await expect(svc.uploadImage(granted, "services", { bytes: await photo() })).resolves.toBeTruthy();
    await expect(svc.uploadImage(granted, "businesses", { bytes: await photo() })).rejects.toBeInstanceOf(ForbiddenError);
    expect(limiter).toHaveBeenCalledTimes(1); // refused callers do not even use up limit
  });

  it("works in the default village for a super admin without one", async () => {
    const sup: AuthUser = { ...admin, role: "super_admin", villageId: null };
    expect((await svc.uploadImage(sup, "businesses", { bytes: await photo() })).key.startsWith(`${V1}/`)).toBe(true);
  });

  it("refuses empty and oversized files before doing any work", async () => {
    await expect(svc.uploadImage(admin, "businesses", { bytes: Buffer.alloc(0) })).rejects.toBeInstanceOf(ValidationError);
    await expect(svc.uploadImage(admin, "businesses", { bytes: Buffer.alloc(MAX_UPLOAD_BYTES + 1, 1) })).rejects.toMatchObject({ fieldErrors: { file: expect.stringMatching(/too large/) } });
    expect(limiter).not.toHaveBeenCalled();
    expect(storage.puts).toHaveLength(0);
  });

  it("rejects files that are not pictures and stores nothing", async () => {
    await expect(svc.uploadImage(admin, "businesses", { bytes: Buffer.from("<script>alert(1)</script>") })).rejects.toBeInstanceOf(ValidationError);
    expect(storage.puts).toHaveLength(0);
  });

  it("rate-limits each person", async () => {
    limitAllowed = false;
    await expect(svc.uploadImage(admin, "businesses", { bytes: await photo() })).rejects.toBeInstanceOf(svc.TooManyUploadsError);
    expect(limiter).toHaveBeenCalledWith(`upload:${admin.id}`, svc.UPLOADS_PER_WINDOW);
    expect(storage.puts).toHaveLength(0);
  });

  it("cleans up the first file when the second cannot be stored", async () => {
    storage.failPutOn = (k) => k.endsWith("/sm.webp");
    await expect(svc.uploadImage(admin, "businesses", { bytes: await photo() })).rejects.toThrow(/put failed/);
    expect(storage.objects.size).toBe(0);
    expect(storage.deleted).toHaveLength(2);
  });
});

describe("prepareImagesForSave", () => {
  const prep = (over: Partial<Parameters<typeof svc.prepareImagesForSave>[0]> = {}) =>
    svc.prepareImagesForSave({ villageId: V1, module: "businesses", existing: [], submitted: [], ...over });
  const invalid = { fieldErrors: { images: expect.stringMatching(/not valid/) } };

  it("leaves the pictures alone when none were submitted", async () => {
    const existing = [ref(key())];
    expect(await prep({ existing, submitted: undefined })).toEqual({ images: existing, removed: [] });
  });

  it("keeps a picture the record already has exactly as stored, ignoring what the browser says about it", async () => {
    const k = key();
    const out = await prep({ existing: [ref(k, 800, 600)], submitted: [ref(k, 1, 1)] });
    expect(out.images).toEqual([ref(k, 800, 600)]);
    expect(storage.puts).toHaveLength(0);
  });

  it("accepts a new picture that our server stored, and takes its size from storage", async () => {
    const k = key();
    storage.seed(k, { width: 1600, height: 900 });
    const out = await prep({ submitted: [ref(k, 5, 5)] });
    expect(out.images).toEqual([ref(k, 1600, 900)]);
  });

  it("rejects a key from another village or another module", async () => {
    const other = key("businesses", V2);
    const wrongModule = key("services");
    storage.seed(other);
    storage.seed(wrongModule);
    await expect(prep({ submitted: [ref(other)] })).rejects.toMatchObject(invalid);
    await expect(prep({ submitted: [ref(wrongModule)] })).rejects.toMatchObject(invalid);
  });

  it("rejects a key that is not a real picture key", async () => {
    await expect(prep({ submitted: [ref("../../etc/passwd")] })).rejects.toMatchObject(invalid);
    await expect(prep({ submitted: [ref("https://evil.example/x.jpg")] })).rejects.toMatchObject(invalid);
  });

  it("rejects a picture that belongs to another record, so deleting one record can never break another", async () => {
    const k = key();
    storage.seed(k);
    inUse.add(k);
    await expect(prep({ submitted: [ref(k)] })).rejects.toMatchObject(invalid);
  });

  it("excludes the record being edited when checking whether a picture is taken", async () => {
    const k = key();
    storage.seed(k);
    await prep({ recordId: "e".repeat(24), submitted: [ref(k)] });
    expect(inUseCalls[0]).toEqual([V1, k, { module: "businesses", id: "e".repeat(24) }]);
  });

  it("rejects a picture that was never uploaded, or only half uploaded, or has no stored size", async () => {
    const missing = key("businesses", V1, "1".repeat(32));
    const half = key("businesses", V1, "2".repeat(32));
    const noSize = key("businesses", V1, "3".repeat(32));
    storage.seed(half);
    storage.objects.delete(`${half}/sm.webp`);
    storage.seed(noSize);
    storage.objects.get(`${noSize}/lg.webp`)!.metadata = {};
    for (const k of [missing, half, noSize]) await expect(prep({ submitted: [ref(k)] })).rejects.toMatchObject(invalid);
  });

  it("keeps the submitted order (the first is the cover) and lists dropped pictures", async () => {
    const a = key("businesses", V1, "a".repeat(32));
    const b = key("businesses", V1, "b".repeat(32));
    const c = key("businesses", V1, "c".repeat(32));
    const out = await prep({ existing: [ref(a), ref(b), ref(c)], submitted: [ref(c), ref(a)] });
    expect(out.images.map((i) => i.key)).toEqual([c, a]);
    expect(out.removed).toEqual([b]);
  });

  it("drops duplicates and limits the count to 10", async () => {
    const k = key();
    storage.seed(k);
    expect((await prep({ submitted: [ref(k), ref(k)] })).images).toHaveLength(1);
    const many = Array.from({ length: 11 }, (_, i) => ref(key("businesses", V1, String(i).padStart(32, "0"))));
    await expect(prep({ existing: many, submitted: many })).rejects.toMatchObject({ fieldErrors: { images: expect.stringMatching(/at most 10/) } });
  });

  it("emptying the list removes everything", async () => {
    const a = key();
    expect(await prep({ existing: [ref(a)], submitted: [] })).toEqual({ images: [], removed: [a] });
  });
});

describe("discardImages", () => {
  it("deletes both files of every picture", async () => {
    const a = key("businesses", V1, "a".repeat(32));
    const b = key("businesses", V1, "b".repeat(32));
    storage.seed(a);
    storage.seed(b);
    await svc.discardImages([a, b]);
    expect(storage.objects.size).toBe(0);
  });
  it("does nothing for an empty list", async () => {
    await svc.discardImages([]);
    expect(storage.deleted).toHaveLength(0);
  });
  it("never throws, because a failed delete must not undo a save", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    storage.failDelete = true;
    await expect(svc.discardImages([key()])).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("findOrphanImageKeys", () => {
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);

  it("finds old pictures that no record uses, in both modules, oldest rules first", async () => {
    const used = key("businesses", V1, "a".repeat(32));
    const orphanB = key("businesses", V1, "b".repeat(32));
    const orphanS = key("services", V1, "c".repeat(32));
    for (const k of [used, orphanB, orphanS]) storage.seed(k, undefined, hoursAgo(48));
    referenced.add(used);
    expect(await svc.findOrphanImageKeys(V1)).toEqual([orphanB, orphanS].sort());
  });

  it("leaves recent uploads alone (someone may still be filling in the form)", async () => {
    const fresh = key("businesses", V1, "a".repeat(32));
    storage.seed(fresh, undefined, hoursAgo(2));
    expect(await svc.findOrphanImageKeys(V1)).toEqual([]);
    expect(await svc.findOrphanImageKeys(V1, { olderThanHours: 1 })).toEqual([fresh]);
  });

  it("treats a picture as recent if either of its files is recent", async () => {
    const k = key();
    storage.seed(k, undefined, hoursAgo(48));
    storage.objects.get(`${k}/sm.webp`)!.lastModified = hoursAgo(1);
    expect(await svc.findOrphanImageKeys(V1)).toEqual([]);
  });

  it("ignores other villages and files that are not ours", async () => {
    storage.seed(key("businesses", V2), undefined, hoursAgo(99));
    storage.objects.set(`${V1}/businesses/readme.txt`, { body: Buffer.from("x"), contentType: "text/plain", metadata: {}, lastModified: hoursAgo(99) });
    storage.objects.set(`${V1}/uploads/${"a".repeat(32)}/lg.webp`, { body: Buffer.from("x"), contentType: "image/webp", metadata: {}, lastModified: hoursAgo(99) });
    expect(await svc.findOrphanImageKeys(V1)).toEqual([]);
  });
});
