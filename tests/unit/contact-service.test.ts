import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb } from "../setup/fake-models";
import type { AuthUser } from "@/lib/auth/types";
import type { ContactInput } from "@/lib/validations/contact";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
const V1 = "a".repeat(24);
const V2 = "b".repeat(24);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));

type Row = Record<string, unknown> & { id: string; villageId: string; status: string; name: string; phone: string; phone2: string };
const store = { rows: [] as Row[], seq: 0 };
vi.mock("@/server/repositories/contact-repository", () => ({
  findContactById: async (v: string, id: string) => { const r = store.rows.find((x) => x.villageId === v && x.id === id); return r ? { ...r } : null; },
  insertContact: async (v: string, data: Record<string, unknown>) => { const row = { id: (++store.seq).toString(16).padStart(24, "0"), villageId: v, ...data } as Row; store.rows.push(row); return { ...row }; },
  updateContactById: async (v: string, id: string, data: Record<string, unknown>) => { const row = store.rows.find((x) => x.villageId === v && x.id === id); if (!row) return null; Object.assign(row, data); return { ...row }; },
  deleteContactById: async (v: string, id: string) => { const i = store.rows.findIndex((x) => x.villageId === v && x.id === id); if (i < 0) return false; store.rows.splice(i, 1); return true; },
  listAdminContacts: async (v: string) => ({ items: store.rows.filter((x) => x.villageId === v), total: store.rows.length }),
}));

const svc = await import("@/server/services/contact-service");
const { ConflictError, ForbiddenError, NotFoundError } = await import("@/server/errors");

const admin: AuthUser = { id: "c".repeat(24), name: "Admin", email: "a@example.com", role: "admin", extraPermissions: [], villageId: V1 };
const editor: AuthUser = { ...admin, role: "editor" };
const adManager: AuthUser = { ...admin, role: "ad_manager" };
const other: AuthUser = { ...admin, villageId: V2 };
const logs = () => fakeModels.ActivityLog.docs.map((d) => d.action);
const input = (over: Record<string, unknown> = {}) => ({ category: "police", name: "पोलीस स्टेशन", phone: "02182220333", phone2: "", address: "", gaon: "karmala", mapsUrl: "", openingHours: "", sortOrder: 100, status: "draft", ...over }) as unknown as ContactInput;

beforeEach(() => { resetFakeDb(); store.rows = []; store.seq = 0; });

describe("contact permissions", () => {
  it("admin may manage, editor and ad manager may not", async () => {
    await expect(svc.createContact(admin, input())).resolves.toBeTruthy();
    await expect(svc.createContact(editor, input())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.createContact(adManager, input())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.listContactsForAdmin(editor, { status: "all", page: 1 })).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("an editor with the grant may manage", async () => {
    await expect(svc.createContact({ ...editor, extraPermissions: ["contacts:manage"] }, input())).resolves.toBeTruthy();
  });
});

describe("contact lifecycle", () => {
  it("create writes an audit entry", async () => {
    await svc.createContact(admin, input());
    expect(logs()).toContain("contact.create");
  });
  it("draft -> published -> archived -> restored, each audited", async () => {
    const c = await svc.createContact(admin, input());
    await svc.changeContactStatus(admin, c.id, "published");
    await svc.changeContactStatus(admin, c.id, "archived");
    await svc.changeContactStatus(admin, c.id, "draft");
    expect(logs()).toEqual(expect.arrayContaining(["contact.publish", "contact.archive", "contact.restore"]));
  });
  it("cannot publish a contact that has no phone number", async () => {
    const c = await svc.createContact(admin, input({ phone: "" }));
    await expect(svc.changeContactStatus(admin, c.id, "published")).rejects.toBeInstanceOf(ConflictError);
  });
  it("an archived contact cannot be edited until restored", async () => {
    const c = await svc.createContact(admin, input());
    await svc.changeContactStatus(admin, c.id, "archived");
    await expect(svc.updateContact(admin, c.id, input({ name: "नवे नाव" }))).rejects.toBeInstanceOf(ConflictError);
  });
  it("only an archived contact can be deleted", async () => {
    const c = await svc.createContact(admin, input());
    await expect(svc.deleteContact(admin, c.id)).rejects.toBeInstanceOf(ConflictError);
    await svc.changeContactStatus(admin, c.id, "archived");
    await svc.deleteContact(admin, c.id);
    expect(store.rows).toHaveLength(0);
    expect(logs()).toContain("contact.delete");
  });
  it("update changes the data and is audited", async () => {
    const c = await svc.createContact(admin, input());
    const u = await svc.updateContact(admin, c.id, input({ name: "नवे नाव" }));
    expect(u.name).toBe("नवे नाव");
    expect(logs()).toContain("contact.update");
  });
});

describe("contact village isolation", () => {
  it("another village's admin cannot read, change or delete it", async () => {
    const c = await svc.createContact(admin, input());
    await expect(svc.getContactForAdmin(other, c.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.updateContact(other, c.id, input())).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.changeContactStatus(other, c.id, "published")).rejects.toBeInstanceOf(NotFoundError);
    await expect(svc.deleteContact(other, c.id)).rejects.toBeInstanceOf(NotFoundError);
    expect((await svc.listContactsForAdmin(other, { status: "all", page: 1 })).items).toHaveLength(0);
  });
});
