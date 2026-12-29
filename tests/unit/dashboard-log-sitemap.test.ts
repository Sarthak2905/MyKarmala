import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/auth/types";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);
vi.mock("@/server/village", () => ({ getDefaultVillage: async () => ({ id: "a".repeat(24), slug: "jeur", name: "जेऊर" }) }));

const counts = { published: 3, draft: 1, archived: 0, total: 4 };
const stats = { businesses: counts, services: counts, news: counts, rentals: { ...counts, available: 2 }, classifieds: { ...counts, available: 1 }, health: counts, ads: { active: 1, endingSoon: 0, paid: 1, unpaid: 2, unpaidAmount: 5000 } };
const getDashboardStats = vi.fn(async () => stats);
vi.mock("@/server/repositories/stats-repository", () => ({ getDashboardStats: (...a: unknown[]) => (getDashboardStats as unknown as (...x: unknown[]) => unknown)(...a) }));
const listLogs = vi.fn(async () => ({ items: [], total: 0 }));
vi.mock("@/server/repositories/log-repository", () => ({ listLogs: (...a: unknown[]) => (listLogs as unknown as (...x: unknown[]) => unknown)(...a) }));
const sitemapRepos = {
  listBusinessSitemap: vi.fn(async () => [{ slug: "ram-store", updatedAt: "2026-12-01T00:00:00.000Z" }]),
  listServiceSitemap: vi.fn(async () => [{ slug: "ram-electric", updatedAt: "2026-12-02T00:00:00.000Z" }]),
  listNewsSitemap: vi.fn(async () => [{ slug: "gramsabha", updatedAt: "2026-12-03T00:00:00.000Z" }]),
  listRentalsSitemap: vi.fn(async () => [{ slug: "house-1", updatedAt: "2026-12-04T00:00:00.000Z" }]),
  listClassifiedSitemap: vi.fn(async () => [{ slug: "plot-1", updatedAt: "2026-12-05T00:00:00.000Z" }]),
  listHealthSitemap: vi.fn(async () => [{ slug: "clinic-1", updatedAt: "2026-12-06T00:00:00.000Z" }]),
};
vi.mock("@/server/repositories/classified-repository", () => ({ listClassifiedSitemap: (...a: unknown[]) => (sitemapRepos.listClassifiedSitemap as unknown as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/server/repositories/health-repository", () => ({ listHealthSitemap: (...a: unknown[]) => (sitemapRepos.listHealthSitemap as unknown as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/server/repositories/business-repository", () => ({ listBusinessSitemap: (...a: unknown[]) => (sitemapRepos.listBusinessSitemap as unknown as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/server/repositories/service-repository", () => ({ listServiceSitemap: (...a: unknown[]) => (sitemapRepos.listServiceSitemap as unknown as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/server/repositories/news-repository", () => ({ listNewsSitemap: (...a: unknown[]) => (sitemapRepos.listNewsSitemap as unknown as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/server/repositories/rental-repository", () => ({ listRentalsSitemap: (...a: unknown[]) => (sitemapRepos.listRentalsSitemap as unknown as (...x: unknown[]) => unknown)(...a) }));

const dash = await import("@/server/services/dashboard-service");
const logsvc = await import("@/server/services/log-service");
const sitemapMod = await import("@/app/sitemap");
const { ForbiddenError } = await import("@/server/errors");

const base: AuthUser = { id: "c".repeat(24), name: "A", email: "a@example.com", role: "admin", extraPermissions: [], villageId: "a".repeat(24) };
const as = (role: AuthUser["role"], extra: AuthUser["extraPermissions"] = []): AuthUser => ({ ...base, role, extraPermissions: extra });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("dashboard stats are filtered by what the viewer may manage", () => {
  it("an admin sees everything", async () => {
    const s = await dash.getStatsFor(as("admin"));
    expect(s).toMatchObject({ businesses: counts, services: counts, news: counts, ads: { unpaidAmount: 5000 } });
  });
  it("an editor sees news only: no advertisement money, no businesses", async () => {
    const s = await dash.getStatsFor(as("editor"));
    expect(s.news).toEqual(counts);
    expect(s.ads).toBeNull();
    expect(s.businesses).toBeNull();
    expect(s.rentals).toBeNull();
    expect(s.classifieds).toBeNull();
    expect(s.health).toBeNull();
    expect(JSON.stringify(s)).not.toContain("5000");
  });
  it("an ad manager sees only advertisements", async () => {
    const s = await dash.getStatsFor(as("ad_manager"));
    expect(s.ads).not.toBeNull();
    expect(s.news).toBeNull();
    expect(s.businesses).toBeNull();
  });
  it("an editor given the advertisements permission also sees ad numbers", async () => expect((await dash.getStatsFor(as("editor", ["advertisements:manage"]))).ads).not.toBeNull());
  it("a user without dashboard access is refused before any query", async () => {
    const nobody = { ...base, role: "editor" as const, extraPermissions: [] } as AuthUser;
    // dashboard:view is part of every role, so simulate a role without it by using an unknown one
    await expect(dash.getStatsFor({ ...nobody, role: "ghost" as unknown as AuthUser["role"] })).rejects.toBeInstanceOf(ForbiddenError);
    expect(getDashboardStats).not.toHaveBeenCalled();
  });
});

describe("activity log access and filter", () => {
  it("only Super Admins can read logs", async () => {
    for (const r of ["admin", "editor", "ad_manager"] as const) await expect(logsvc.listActivity(as(r), {})).rejects.toBeInstanceOf(ForbiddenError);
    await expect(logsvc.listActivity(as("super_admin"), {})).resolves.toBeTruthy();
    expect(listLogs).toHaveBeenCalledTimes(1);
  });
  it("accepts only the fixed list of areas, so the filter cannot be used for free-text search", () => {
    expect(logsvc.parseLogArea("news.")).toBe("news.");
    expect(logsvc.parseLogArea("")).toBe("");
    for (const bad of ["news", ".*", "$ne", "news.create", undefined, 5, ["news."]]) expect(logsvc.parseLogArea(bad)).toBe("");
  });
  it("passes the chosen prefix to the repository", async () => {
    await logsvc.listActivity(as("super_admin"), { area: "ad.", page: "2" });
    expect(listLogs).toHaveBeenCalledWith("a".repeat(24), { prefix: "ad." }, expect.objectContaining({ page: 2 }));
  });
  it("an unknown area means no filter", async () => {
    await logsvc.listActivity(as("super_admin"), { area: "bogus" });
    expect(listLogs).toHaveBeenCalledWith("a".repeat(24), { prefix: undefined }, expect.anything());
  });
});

describe("sitemap", () => {
  it("lists the fixed pages and every published detail page, each as an absolute address", async () => {
    const urls = (await sitemapMod.default()).map((e) => e.url);
    for (const path of sitemapMod.STATIC_PATHS) expect(urls.some((u) => new URL(u).pathname === path)).toBe(true);
    for (const p of ["/news/gramsabha", "/businesses/ram-store", "/services/ram-electric", "/rentals/house-1", "/market/plot-1", "/health/clinic-1"]) expect(urls.some((u) => new URL(u).pathname === p)).toBe(true);
    expect(urls.every((u) => /^https?:\/\//.test(u))).toBe(true);
    expect(new Set(urls).size).toBe(urls.length);
  });
  it("detail pages carry their last-changed date", async () => {
    const entry = (await sitemapMod.default()).find((e) => e.url.endsWith("/news/gramsabha"));
    expect(entry?.lastModified).toEqual(new Date("2026-12-03T00:00:00.000Z"));
  });
  it("never lists admin or api pages", async () => expect((await sitemapMod.default()).some((e) => /\/(admin|api)(\/|$)/.test(e.url))).toBe(false));
  it("a database failure still serves the fixed pages", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    sitemapRepos.listNewsSitemap.mockRejectedValueOnce(new Error("db down mongodb+srv://u:pw@h"));
    const entries = await sitemapMod.default();
    expect(entries).toHaveLength(sitemapMod.STATIC_PATHS.length);
    expect(JSON.stringify(spy.mock.calls)).not.toContain("pw@h");
    spy.mockRestore();
  });
});
