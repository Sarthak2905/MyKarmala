import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb } from "../setup/fake-models";
import type { AuthUser } from "@/lib/auth/types";
import type { SlideInput } from "@/lib/validations/home-slide";
import { MAX_SLIDES, parseSlideForm } from "@/lib/validations/home-slide";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));

type Row = Record<string, unknown> & { id: string; villageId: string; status: string; title: string; images: { key: string }[] };
const store = { rows: [] as Row[], seq: 0 };
const discarded: string[][] = [];
vi.mock("@/server/services/image-service", () => ({
  prepareImagesForSave: async (o: { existing: { key: string }[]; submitted?: { key: string }[] }) => {
    const images = o.submitted ?? o.existing;
    return { images, removed: o.existing.filter((e) => !images.some((i) => i.key === e.key)).map((e) => e.key) };
  },
  discardImages: async (keys: string[]) => { discarded.push(keys); },
}));
vi.mock("@/server/repositories/home-slide-repository", () => ({
  findSlideById: async (v: string, id: string) => { const r = store.rows.find((x) => x.villageId === v && x.id === id); return r ? { ...r } : null; },
  countPublishedSlides: async (v: string) => store.rows.filter((x) => x.villageId === v && x.status === "published").length,
  insertSlide: async (v: string, data: Record<string, unknown>) => { const row = { id: (++store.seq).toString(16).padStart(24, "0"), villageId: v, images: [], ...data } as unknown as Row; store.rows.push(row); return { ...row }; },
  updateSlideById: async (v: string, id: string, data: Record<string, unknown>) => { const row = store.rows.find((x) => x.villageId === v && x.id === id); if (!row) return null; Object.assign(row, data); return { ...row }; },
  deleteSlideById: async (v: string, id: string) => { const i = store.rows.findIndex((x) => x.villageId === v && x.id === id); if (i < 0) return false; store.rows.splice(i, 1); return true; },
  listAdminSlides: async (v: string) => ({ items: store.rows.filter((x) => x.villageId === v), total: store.rows.length }),
}));

const svc = await import("@/server/services/home-slide-service");
const { ConflictError, ForbiddenError, NotFoundError, ValidationError } = await import("@/server/errors");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const editor: AuthUser = { ...admin, role: "editor" };
const other: AuthUser = { ...admin, villageId: V2 };
const logs = () => fakeModels.ActivityLog.docs.map((d) => d.action);
const photo = (n = "1") => ({ key: `${V1}/slides/${n.repeat(32)}`, width: 1280, height: 720 });
const input = (over: Record<string, unknown> = {}) => ({ title: "मंदिर", sortOrder: 100, status: "draft", images: [photo()], ...over }) as unknown as SlideInput;

beforeEach(() => {
  resetFakeDb();
  store.rows = [];
  store.seq = 0;
  discarded.length = 0;
});

describe("slide form", () => {
  const form = (fields: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); return f; };
  it("accepts a name and reads only the known fields", () => {
    const r = parseSlideForm(form({ title: "मंदिर", sortOrder: "3", status: "draft", villageId: "x", createdBy: "y" }));
    expect(r).toMatchObject({ ok: true, data: { title: "मंदिर", sortOrder: 3, status: "draft" } });
    expect(JSON.stringify(r)).not.toContain("villageId");
  });
  it("needs a name and refuses a publish without a photo", () => {
    expect(parseSlideForm(form({ title: "" }))).toMatchObject({ ok: false, fieldErrors: { title: expect.any(String) } });
    expect(parseSlideForm(form({ title: "मंदिर", status: "published", images: "[]" }))).toMatchObject({ ok: false, fieldErrors: { images: expect.stringMatching(/photo/) } });
  });
  it("allows one photo only", () => {
    const two = JSON.stringify([photo("1"), photo("2")]);
    expect(parseSlideForm(form({ title: "मंदिर", images: two }))).toMatchObject({ ok: false, fieldErrors: { images: expect.any(String) } });
  });
});

describe("slide service", () => {
  it("only people with the slides permission can use it", async () => {
    await expect(svc.createSlide(editor, input())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.createSlide({ ...editor, extraPermissions: ["slides:manage"] }, input())).resolves.toBeTruthy();
  });

  it("creates, edits and logs", async () => {
    const created = await svc.createSlide(admin, input());
    expect(created.title).toBe("मंदिर");
    const updated = await svc.updateSlide(admin, created.id, input({ title: "किल्ला" }));
    expect(updated.title).toBe("किल्ला");
    expect(logs()).toEqual(["slide.create", "slide.update"]);
  });

  it("will not publish without a photo", async () => {
    await expect(svc.createSlide(admin, input({ status: "published", images: [] }))).rejects.toBeInstanceOf(ValidationError);
    const draft = await svc.createSlide(admin, input({ images: [] }));
    await expect(svc.changeSlideStatus(admin, draft.id, "published")).rejects.toBeInstanceOf(ConflictError);
  });

  it(`will not publish more than ${MAX_SLIDES} photos, but a published one can still be edited`, async () => {
    const ids: string[] = [];
    for (let i = 0; i < MAX_SLIDES; i++) ids.push((await svc.createSlide(admin, input({ status: "published", images: [photo(String(i))] }))).id);
    await expect(svc.createSlide(admin, input({ status: "published", images: [photo("9")] }))).rejects.toBeInstanceOf(ConflictError);
    await expect(svc.updateSlide(admin, ids[0], input({ title: "बदल", status: "published", images: [photo("0")] }))).resolves.toBeTruthy();
    await svc.changeSlideStatus(admin, ids[1], "draft");
    await expect(svc.createSlide(admin, input({ status: "published", images: [photo("9")] }))).resolves.toBeTruthy();
  });

  it("deletes the photo files only after the slide is archived and deleted", async () => {
    const s = await svc.createSlide(admin, input());
    await expect(svc.deleteSlide(admin, s.id)).rejects.toBeInstanceOf(ConflictError);
    await svc.changeSlideStatus(admin, s.id, "archived");
    await svc.deleteSlide(admin, s.id);
    expect(discarded.flat()).toEqual([photo().key]);
    expect(store.rows).toHaveLength(0);
  });

  it("removes the file of a photo that was replaced", async () => {
    const s = await svc.createSlide(admin, input());
    await svc.updateSlide(admin, s.id, input({ images: [photo("2")] }));
    expect(discarded.flat()).toEqual([photo().key]);
  });

  it("never reaches a slide of another village", async () => {
    const s = await svc.createSlide(admin, input());
    await expect(svc.getSlideForAdmin(other, s.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.updateSlide(other, s.id, input())).rejects.toBeInstanceOf(NotFoundError);
  });
});