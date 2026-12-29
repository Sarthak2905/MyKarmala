import { describe, expect, it } from "vitest";
import { adminNav } from "@/lib/admin-nav";
import { GOVT_AMBULANCE_NUMBER, NEWS_CATEGORIES, RENTAL_TYPES, RENTAL_UNITS } from "@/lib/constants";
import { IMAGE_KEY_PATTERN, IMAGE_MODULES, imageFolderPrefix, isImageKeyFor } from "@/lib/images";
import { isPermission } from "@/lib/permissions";
import { navLinks } from "@/lib/site";
import { LOG_AREAS } from "@/server/services/log-service";
import { fakeModels } from "../setup/fake-models";

describe("the new modules are wired in everywhere", () => {
  it("admin menu items need real permissions and unique links", () => {
    for (const p of ["/admin/market", "/admin/health"]) expect(adminNav.some((n) => n.href === p && isPermission(n.permission))).toBe(true);
    expect(new Set(adminNav.map((n) => n.href)).size).toBe(adminNav.length);
  });
  it("public menu links to the new pages", () => {
    const hrefs = navLinks.map((l) => l.href);
    expect(hrefs).toEqual(expect.arrayContaining(["/market", "/health", "/rentals"]));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it("picture modules accept health and classifieds keys, scoped to the village", () => {
    expect(IMAGE_MODULES).toEqual(expect.arrayContaining(["health", "classifieds"]));
    const village = "a".repeat(24);
    for (const m of ["health", "classifieds"] as const) {
      const key = `${imageFolderPrefix(village, m)}${"b".repeat(32)}`;
      expect(IMAGE_KEY_PATTERN.test(key)).toBe(true);
      expect(isImageKeyFor(key, village, m)).toBe(true);
      expect(isImageKeyFor(key, "c".repeat(24), m)).toBe(false);
    }
    expect(isImageKeyFor(`${village}/health/${"b".repeat(32)}`, village, "classifieds")).toBe(false);
  });
  it("activity-log areas include both", () => {
    const prefixes = LOG_AREAS.map((a) => a.prefix);
    expect(prefixes).toEqual(expect.arrayContaining(["health.", "classified."]));
  });
  it("the fake models cover both", () => expect(Object.keys(fakeModels)).toEqual(expect.arrayContaining(["HealthListing", "Classified"])));
  it("the government ambulance number is the fixed national number", () => expect(GOVT_AMBULANCE_NUMBER).toBe("108"));
  it("rentals know vehicles, events, and trips", () => {
    expect(RENTAL_TYPES.map((t) => t.slug)).toEqual(expect.arrayContaining(["house", "flat", "shop", "open_land", "construction", "vehicle", "event"]));
    expect(RENTAL_UNITS).toContain("trip");
  });
  it("news has the categories from the menu", () => {
    for (const c of ["वाचकांचा कट्टा", "कृषी यशोगाथा", "शेती सल्ला", "सांस्कृतिक", "शासकीय", "पर्यटन"]) expect(NEWS_CATEGORIES as readonly string[]).toContain(c);
  });
});
