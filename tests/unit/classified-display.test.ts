import { describe, expect, it } from "vitest";
import { categoryLabel, detailRows, maskVehicleNumber, priceText, yesNoText } from "@/lib/classified-display";
import { rentalDetailRows } from "@/lib/rental-display";
import { buildPublicClassifiedFilter, buildPublicHealthFilter, buildPublicRentalFilter, classifiedSortSpec, HEALTH_SORT } from "@/server/repositories/content-queries";
import { NEWS_SECTIONS, sectionHref } from "@/lib/sections";
import { NEWS_CATEGORIES } from "@/lib/constants";
import { toPublic } from "@/server/public-classifieds";
import { toPublicRental } from "@/server/public-rentals";
import type { ClassifiedDTO } from "@/types/classified";
import type { RentalDTO } from "@/types/rental";


const V = "a".repeat(24);

describe("maskVehicleNumber", () => {
  it.each([["MH42AB1234", "MH42AB••••"], ["mh 42 ab 1234", "mh42ab••••"], ["MH-42-AB-1234", "MH42AB••••"], ["AB12", "••••"], ["A1", "••"], ["", ""]])("%s → %s", (input, out) => expect(maskVehicleNumber(input)).toBe(out));
  it("never reveals the last four characters", () => expect(maskVehicleNumber("MH42AB9876")).not.toContain("9876"));
});

describe("priceText", () => {
  it("asks to contact when there is no price", () => {
    expect(priceText(null, false)).toBe("किंमत संपर्क करा");
    expect(priceText(0, true)).toBe("किंमत संपर्क करा");
  });
  it("shows the amount and the negotiable note", () => {
    expect(priceText(1250000, false)).toContain("12,50,000");
    expect(priceText(1250000, true)).toContain("वाटाघाटी");
  });
});

describe("labels", () => {
  it("categoryLabel falls back to the slug", () => {
    expect(categoryLabel("vehicle")).toBe("वाहन");
    expect(categoryLabel("zzz")).toBe("zzz");
  });
  it("yesNoText", () => {
    expect(yesNoText("yes")).toBe("आहे");
    expect(yesNoText("no")).toBe("नाही");
    expect(yesNoText("unknown")).toBe("");
    expect(yesNoText(undefined)).toBe("");
  });
});

const base: ClassifiedDTO = { id: "1", slug: "s", category: "land_residential", categoryLabel: "", title: "t", description: "", locality: "", ownerName: "", phone: "9876543210", whatsapp: "", price: null, negotiable: false, mapsUrl: "", images: [], saleState: "available", status: "published", publishedAt: null, createdAt: "", updatedAt: "", land: null, agri: null, vehicle: null } as unknown as ClassifiedDTO;

describe("detailRows", () => {
  it("lists nothing for a listing with no details", () => expect(detailRows(base)).toEqual([]));
  it("drops rows with no value", () => {
    const rows = detailRows({ ...base, land: { gpHouseNo: "", ctsNo: "45", gatNo: "", naStatus: "yes", ctsStatus: "unknown", areaName: "", plotType: "", areaSqft: 1200, ownership: "" } } as unknown as ClassifiedDTO);
    const labels = rows.map((r) => r[0]);
    expect(labels).toContain("CTS क्रमांक");
    expect(labels).not.toContain("गट क्रमांक");
    expect(rows.every(([, v]) => v !== "")).toBe(true);
  });
});

describe("public loaders hide the vehicle number", () => {
  const vehicle = { ...base, category: "vehicle", vehicle: { vehicleKind: "passenger", wheels: 4, number: "MH42AB1234", model: "", makeYear: null, registrationYear: null, fuel: "", hasLoan: "unknown", hasInsurance: "unknown", hasRcBook: "unknown" } } as unknown as ClassifiedDTO;
  it("masks a classified vehicle", () => {
    const out = toPublic(vehicle);
    expect(out.vehicle?.number).toBe("MH42AB••••");
    expect(JSON.stringify(out)).not.toContain("1234");
  });
  it("leaves other listings alone", () => expect(toPublic(base)).toBe(base));
  it("masks a rental vehicle", () => {
    const r = { id: "1", vehicleHire: { vehicleKind: "goods", number: "MH42AB1234", model: "", seats: null, capacityKg: 1000, ac: "", fuel: "", driverExperienceYears: null } } as unknown as RentalDTO;
    expect(JSON.stringify(toPublicRental(r))).not.toContain("1234");
    expect(toPublicRental({ id: "2", vehicleHire: null } as unknown as RentalDTO).vehicleHire).toBeNull();
  });
});

describe("rentalDetailRows", () => {
  const r = (over: Partial<RentalDTO>) => ({ layout: "", areaSqft: null, roadFacing: false, vehicleHire: null, ...over }) as RentalDTO;
  it("is empty when there are no details", () => expect(rentalDetailRows(r({}))).toEqual([]));
  it("shows layout, area and road frontage", () => {
    expect(rentalDetailRows(r({ layout: "2BHK" }))).toEqual([["प्रकार", "2BHK"]]);
    expect(rentalDetailRows(r({ areaSqft: 300, roadFacing: true })).map((x) => x[0])).toEqual(["क्षेत्रफळ", "रस्त्यालगत"]);
  });
  it("shows vehicle details and skips blanks", () => {
    const rows = rentalDetailRows(r({ vehicleHire: { vehicleKind: "passenger", number: "", model: "", seats: 7, capacityKg: null, ac: "ac", fuel: "diesel", driverExperienceYears: 0 } }));
    expect(rows.map((x) => x[0])).toEqual(["वाहन प्रकार", "आसन क्षमता", "AC", "इंधन", "चालकाचा अनुभव"]);
  });
});

describe("public filters", () => {
  it("classifieds: available only by default, village scoped", () => {
    const f = buildPublicClassifiedFilter(V, { state: "available", category: "vehicle" });
    expect(f).toMatchObject({ status: "published", saleState: "available", category: "vehicle" });
    expect(String(f.villageId)).toBe(V);
    expect(buildPublicClassifiedFilter(V, { state: "all" })).not.toHaveProperty("saleState");
  });
  it("classifieds sort: priced items first, unpriced last", () => {
    expect(classifiedSortSpec("price_low")).toMatchObject({ hasPrice: -1, price: 1 });
    expect(classifiedSortSpec("price_high")).toMatchObject({ hasPrice: -1, price: -1 });
    expect(classifiedSortSpec("newest")).toMatchObject({ createdAt: -1 });
  });
  it("health: scheme filter means clinics with schemes", () => {
    expect(buildPublicHealthFilter(V, { scheme: true })).toMatchObject({ kind: "clinic", "schemes.0": { $exists: true } });
    expect(buildPublicHealthFilter(V, { kind: "diagnostic", test: "mri" })).toMatchObject({ kind: "diagnostic", tests: "mri" });
    expect(buildPublicHealthFilter(V, {})).toMatchObject({ status: "published" });
  });
  it("health: 24x7 first", () => expect(HEALTH_SORT.open24x7).toBe(-1));
  it("rentals: the vehicle kind filter only applies to vehicles", () => {
    expect(buildPublicRentalFilter(V, { type: "vehicle", vehicleKind: "goods", availability: "all" })).toMatchObject({ "vehicleHire.vehicleKind": "goods" });
    expect(buildPublicRentalFilter(V, { type: "house", vehicleKind: "goods", availability: "all" })).not.toHaveProperty("vehicleHire.vehicleKind");
  });
});

describe("news sections", () => {
  it("every section category is a real news category", () => {
    for (const s of NEWS_SECTIONS) for (const c of s.categories) expect(NEWS_CATEGORIES as readonly string[]).toContain(c);
  });
  it("covers the notes: education, sports/yoga, health guidance, tourism, agriculture, culture, government, readers", () => expect(NEWS_SECTIONS).toHaveLength(8));
  it("builds an encoded link", () => expect(sectionHref("क्रीडा")).toBe(`/news?category=${encodeURIComponent("क्रीडा")}`));
});

describe("gaon and group filters", () => {
  const V = "a".repeat(24);
  it("gaon is added only when given", () => {
    expect(buildPublicClassifiedFilter(V, { state: "all", gaon: "jeur" })).toMatchObject({ gaon: "jeur" });
    expect(buildPublicClassifiedFilter(V, { state: "all" })).not.toHaveProperty("gaon");
    expect(buildPublicRentalFilter(V, { gaon: "kem", availability: "available" } as never)).toMatchObject({ gaon: "kem" });
    expect(buildPublicHealthFilter(V, { gaon: "kem" } as never)).toMatchObject({ gaon: "kem" });
  });
  it("the market group excludes farm categories and the farm group excludes market ones", () => {
    const market = buildPublicClassifiedFilter(V, { state: "all", group: "market" }) as { category: { $in: string[] } };
    const farm = buildPublicClassifiedFilter(V, { state: "all", group: "farm" }) as { category: { $in: string[] } };
    expect(market.category.$in).toContain("vehicle");
    expect(market.category.$in).not.toContain("agri_tractor");
    expect(farm.category.$in).toEqual(["agri_tractor", "agri_tools", "agri_livestock", "agri_labour"]);
  });
  it("a chosen category wins over the group", () => {
    expect(buildPublicClassifiedFilter(V, { state: "all", group: "farm", category: "agri_tools" })).toMatchObject({ category: "agri_tools" });
  });
  it("text search also looks at farm details", () => {
    expect(JSON.stringify(buildPublicClassifiedFilter(V, { state: "all", q: "Mahindra" }))).toContain("farm.make");
  });
});
