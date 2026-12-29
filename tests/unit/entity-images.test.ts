import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetFakeDb } from "../setup/fake-models";
import { FakeStorage } from "../setup/fake-storage";
import type { AuthUser } from "@/lib/auth/types";
import type { ImageDTO, ImageRef } from "@/types/image";

const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
const storage = new FakeStorage();
const inUse = new Set<string>();

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));
vi.mock("@/server/storage", () => ({ getImageStorage: () => storage, mediaBaseUrl: () => "https://media.test" }));
vi.mock("@/server/repositories/image-repository", () => ({ isImageKeyInUse: async (_v: string, key: string) => inUse.has(key), listReferencedImageKeys: async () => new Set<string>() }));

type Row = Record<string, unknown> & { id: string; villageId: string; images: ImageDTO[]; status: string; publishedAt: string | null; slug: string };
const services: Row[] = [];
const businesses: Row[] = [];
let failNextUpdate = false;
let seq = 0;
const nextId = () => (++seq).toString(16).padStart(24, "0");
const toDTO = (refs: ImageRef[] = []): ImageDTO[] => refs.map((r) => ({ ...r, url: `u/${r.key}`, thumbUrl: `t/${r.key}` }));

function makeRepo(rows: Row[]) {
  return {
    find: async (v: string, id: string) => {
      const r = rows.find((x) => x.villageId === v && x.id === id);
      return r ? { ...r } : null;
    },
    insert: async (v: string, data: Record<string, unknown>) => {
      const row = { id: nextId(), villageId: v, status: "draft", publishedAt: null, categoryId: "c", categoryName: "", categorySlug: "", ...data, images: toDTO(data.images as ImageRef[]) } as unknown as Row;
      rows.push(row);
      return { ...row };
    },
    update: async (v: string, id: string, data: Record<string, unknown>) => {
      if (failNextUpdate) {
        failNextUpdate = false;
        throw new Error("database is down");
      }
      const row = rows.find((x) => x.villageId === v && x.id === id);
      if (!row) return null;
      const { images, ...rest } = data;
      Object.assign(row, rest, images !== undefined ? { images: toDTO(images as ImageRef[]) } : {});
      return { ...row };
    },
    remove: async (v: string, id: string) => {
      const i = rows.findIndex((x) => x.villageId === v && x.id === id);
      if (i < 0) return false;
      rows.splice(i, 1);
      return true;
    },
  };
}
const s = makeRepo(services);
const b = makeRepo(businesses);
vi.mock("@/server/repositories/service-repository", () => ({
  findServiceById: (v: string, id: string) => s.find(v, id),
  serviceSlugExists: async () => false,
  insertService: (v: string, d: Record<string, unknown>) => s.insert(v, d),
  updateServiceById: (v: string, id: string, d: Record<string, unknown>) => s.update(v, id, d),
  deleteServiceById: (v: string, id: string) => s.remove(v, id),
}));
vi.mock("@/server/repositories/business-repository", () => ({
  findCategoryById: async () => ({ id: "c", isActive: true }),
  slugExists: async () => false,
  insertBusiness: (v: string, d: Record<string, unknown>) => b.insert(v, d),
  findBusinessById: (v: string, id: string) => b.find(v, id),
  updateBusinessById: (v: string, id: string, d: Record<string, unknown>) => b.update(v, id, d),
  deleteBusinessById: (v: string, id: string) => b.remove(v, id),
}));

const serviceSvc = await import("@/server/services/service-service");
const businessSvc = await import("@/server/services/business-service");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const key = (module: string, n: string, village = V1) => `${village}/${module}/${n.repeat(32)}`;
const ref = (k: string, width = 800, height = 600): ImageRef => ({ key: k, width, height });
const keysOf = (r: { images: ImageDTO[] }) => r.images.map((i) => i.key);

const serviceInput = (images?: ImageRef[]) => ({ providerName: "राम", category: "electrician", description: "", phone: "9876543210", whatsapp: "", address: "", serviceAreas: [], gaon: "", status: "draft" as const, slug: "", images });
const businessInput = (images?: ImageRef[]) => ({ name: "दुकान", categoryId: "c".repeat(24), description: "", ownerName: "", address: "", area: "", gaon: "", phone: "", whatsapp: "", openingHours: "", mapsUrl: "", status: "draft" as const, isFeatured: false, slug: "", images });

beforeEach(() => {
  resetFakeDb();
  storage.reset();
  inUse.clear();
  services.length = 0;
  businesses.length = 0;
  failNextUpdate = false;
  seq = 0;
});

describe("service pictures", () => {
  it("create: attaches pictures the server stored, with sizes read from storage, cover first", async () => {
    const a = key("services", "a");
    const c = key("services", "c");
    storage.seed(a, { width: 1600, height: 900 });
    storage.seed(c);
    const created = await serviceSvc.createService(admin, serviceInput([ref(c, 1, 1), ref(a, 2, 2)]));
    expect(created.images).toEqual([expect.objectContaining({ key: c, width: 800, height: 600 }), expect.objectContaining({ key: a, width: 1600, height: 900 })]);
  });

  it("create: no pictures field means no pictures", async () => {
    expect((await serviceSvc.createService(admin, serviceInput(undefined))).images).toEqual([]);
  });

  it("create: refuses a picture from another village, another module, or one never uploaded, and creates nothing", async () => {
    storage.seed(key("services", "a", V2));
    storage.seed(key("businesses", "b"));
    for (const k of [key("services", "a", V2), key("businesses", "b"), key("services", "f")]) {
      await expect(serviceSvc.createService(admin, serviceInput([ref(k)]))).rejects.toMatchObject({ fieldErrors: { images: expect.any(String) } });
    }
    expect(services).toHaveLength(0);
  });

  it("update: removing a picture deletes its files after the save, and keeps the others", async () => {
    const a = key("services", "a");
    const c = key("services", "c");
    storage.seed(a);
    storage.seed(c);
    const created = await serviceSvc.createService(admin, serviceInput([ref(a), ref(c)]));
    const updated = await serviceSvc.updateService(admin, created.id, serviceInput([ref(c)]));
    expect(keysOf(updated)).toEqual([c]);
    expect(storage.has(a)).toBe(false);
    expect(storage.has(c)).toBe(true);
  });

  it("update: reordering changes the cover and deletes nothing", async () => {
    const a = key("services", "a");
    const c = key("services", "c");
    storage.seed(a);
    storage.seed(c);
    const created = await serviceSvc.createService(admin, serviceInput([ref(a), ref(c)]));
    const updated = await serviceSvc.updateService(admin, created.id, serviceInput([ref(c), ref(a)]));
    expect(keysOf(updated)).toEqual([c, a]);
    expect(storage.deleted).toHaveLength(0);
  });

  it("update: a failed save never deletes a picture", async () => {
    const a = key("services", "a");
    storage.seed(a);
    const created = await serviceSvc.createService(admin, serviceInput([ref(a)]));
    failNextUpdate = true;
    await expect(serviceSvc.updateService(admin, created.id, serviceInput([]))).rejects.toThrow(/database is down/);
    expect(storage.has(a)).toBe(true);
    expect(keysOf(services[0])).toEqual([a]);
  });

  it("update: leaving the pictures field out keeps the pictures and never touches storage", async () => {
    const a = key("services", "a");
    storage.seed(a);
    const created = await serviceSvc.createService(admin, serviceInput([ref(a)]));
    storage.puts.length = 0;
    const updated = await serviceSvc.updateService(admin, created.id, serviceInput(undefined));
    expect(keysOf(updated)).toEqual([a]);
    expect(storage.deleted).toHaveLength(0);
  });

  it("update: cannot attach a picture that another record already uses", async () => {
    const a = key("services", "a");
    storage.seed(a);
    inUse.add(a);
    const created = await serviceSvc.createService(admin, serviceInput([]));
    await expect(serviceSvc.updateService(admin, created.id, serviceInput([ref(a)]))).rejects.toMatchObject({ fieldErrors: { images: expect.any(String) } });
    expect(storage.has(a)).toBe(true);
  });

  it("update: a storage problem while deleting does not fail the save", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const a = key("services", "a");
    storage.seed(a);
    const created = await serviceSvc.createService(admin, serviceInput([ref(a)]));
    storage.failDelete = true;
    await expect(serviceSvc.updateService(admin, created.id, serviceInput([]))).resolves.toMatchObject({ images: [] });
    spy.mockRestore();
  });

  it("delete: removes the files of every picture along with the record", async () => {
    const a = key("services", "a");
    const c = key("services", "c");
    storage.seed(a);
    storage.seed(c);
    const created = await serviceSvc.createService(admin, serviceInput([ref(a), ref(c)]));
    await serviceSvc.changeServiceStatus(admin, created.id, "archived");
    await serviceSvc.deleteService(admin, created.id);
    expect(storage.objects.size).toBe(0);
  });

  it("delete: refused deletes (not archived) keep the pictures", async () => {
    const a = key("services", "a");
    storage.seed(a);
    const created = await serviceSvc.createService(admin, serviceInput([ref(a)]));
    await expect(serviceSvc.deleteService(admin, created.id)).rejects.toThrow();
    expect(storage.has(a)).toBe(true);
  });

  it("an admin of another village cannot attach or remove this village's pictures", async () => {
    const a = key("services", "a");
    storage.seed(a);
    const created = await serviceSvc.createService(admin, serviceInput([ref(a)]));
    const other: AuthUser = { ...admin, villageId: V2 };
    await expect(serviceSvc.updateService(other, created.id, serviceInput([]))).rejects.toThrow();
    await expect(serviceSvc.createService(other, serviceInput([ref(a)]))).rejects.toMatchObject({ fieldErrors: { images: expect.any(String) } });
    expect(storage.has(a)).toBe(true);
  });
});

describe("business pictures", () => {
  it("create, replace and delete follow the same rules", async () => {
    const a = key("businesses", "a");
    const c = key("businesses", "c");
    storage.seed(a);
    storage.seed(c);
    const created = await businessSvc.createBusiness(admin, businessInput([ref(a)]));
    expect(keysOf(created)).toEqual([a]);

    const updated = await businessSvc.updateBusiness(admin, created.id, businessInput([ref(c)]));
    expect(keysOf(updated)).toEqual([c]);
    expect(storage.has(a)).toBe(false);

    await businessSvc.changeBusinessStatus(admin, created.id, "archived");
    await businessSvc.deleteBusiness(admin, created.id);
    expect(storage.has(c)).toBe(false);
  });

  it("refuses a picture from the services folder", async () => {
    const wrong = key("services", "a");
    storage.seed(wrong);
    await expect(businessSvc.createBusiness(admin, businessInput([ref(wrong)]))).rejects.toMatchObject({ fieldErrors: { images: expect.any(String) } });
    expect(businesses).toHaveLength(0);
  });

  it("a failed save never deletes a picture", async () => {
    const a = key("businesses", "a");
    storage.seed(a);
    const created = await businessSvc.createBusiness(admin, businessInput([ref(a)]));
    failNextUpdate = true;
    await expect(businessSvc.updateBusiness(admin, created.id, businessInput([]))).rejects.toThrow(/database is down/);
    expect(storage.has(a)).toBe(true);
  });

  it("status changes and featuring never touch pictures", async () => {
    const a = key("businesses", "a");
    storage.seed(a);
    const created = await businessSvc.createBusiness(admin, businessInput([ref(a)]));
    await businessSvc.changeBusinessStatus(admin, created.id, "published");
    await businessSvc.setBusinessFeatured(admin, created.id, true);
    await businessSvc.changeBusinessStatus(admin, created.id, "archived");
    expect(storage.has(a)).toBe(true);
    expect(keysOf(businesses[0])).toEqual([a]);
  });
});
