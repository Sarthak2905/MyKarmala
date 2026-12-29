import { beforeEach, describe, expect, it, vi } from "vitest";

const empty = { items: [], meta: { total: 0, page: 1, pageSize: 12, totalPages: 0 } };
const m = {
  rentals: vi.fn(async () => empty), market: vi.fn(async () => empty), businesses: vi.fn(async () => empty),
  services: vi.fn(async () => empty), news: vi.fn(async () => empty), contacts: vi.fn(async () => [] as unknown[]),
};
vi.mock("@/server/public-rentals", () => ({ getRentalListing: (...a: unknown[]) => m.rentals(...(a as [])) }));
vi.mock("@/server/public-classifieds", () => ({ getClassifiedListing: (...a: unknown[]) => m.market(...(a as [])) }));
vi.mock("@/server/public-businesses", () => ({ getBusinessListing: (...a: unknown[]) => m.businesses(...(a as [])) }));
vi.mock("@/server/public-services", () => ({ getServiceListing: (...a: unknown[]) => m.services(...(a as [])) }));
vi.mock("@/server/public-news", () => ({ getNewsListing: (...a: unknown[]) => m.news(...(a as [])) }));
vi.mock("@/server/public-contacts", () => ({ getContacts: (...a: unknown[]) => m.contacts(...(a as [])) }));

const { searchAll, SEARCH_LIMIT } = await import("@/server/public-search");
beforeEach(() => { vi.clearAllMocks(); vi.spyOn(console, "error").mockImplementation(() => undefined); });

describe("searchAll", () => {
  it("returns null for an empty or blank phrase and queries nothing", async () => {
    expect(await searchAll(undefined)).toBeNull();
    expect(await searchAll("   ")).toBeNull();
    expect(m.rentals).not.toHaveBeenCalled();
  });
  it("searches market and farm separately, passing the phrase and gaon", async () => {
    await searchAll("ट्रॅक्टर", "jeur");
    const groups = m.market.mock.calls.map((c) => (c as unknown as [{ group: string; q: string; gaon: string }])[0]);
    expect(groups.map((g) => g.group).sort()).toEqual(["farm", "market"]);
    expect(groups.every((g) => g.q === "ट्रॅक्टर" && g.gaon === "jeur")).toBe(true);
  });
  it("limits each module and filters contacts by name, type or address", async () => {
    const many = { ...empty, items: Array.from({ length: 20 }, (_, i) => ({ id: String(i) })) };
    m.rentals.mockResolvedValueOnce(many as never);
    m.contacts.mockResolvedValueOnce([
      { id: "1", name: "पोलीस स्टेशन करमाळा", categoryLabel: "पोलीस", address: "" },
      { id: "2", name: "तहसील कार्यालय", categoryLabel: "तहसील", address: "" },
    ]);
    const r = await searchAll("पोलीस");
    expect(r?.rentals).toHaveLength(SEARCH_LIMIT);
    expect(r?.contacts.map((c) => c.id)).toEqual(["1"]);
  });
  it("one failing module is reported, the others still answer", async () => {
    m.businesses.mockRejectedValueOnce(new Error("db down"));
    m.news.mockResolvedValueOnce({ ...empty, items: [{ id: "n" }] } as never);
    const r = await searchAll("शाळा");
    expect(r?.failed).toEqual(["businesses"]);
    expect(r?.news).toHaveLength(1);
  });
});
