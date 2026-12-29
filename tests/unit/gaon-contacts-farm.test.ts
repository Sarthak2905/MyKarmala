import { describe, expect, it } from "vitest";
import { AREAS, AREA_SLUGS, FARM_CATEGORY_SLUGS, MARKET_CATEGORY_SLUGS, READING_CATEGORIES, NEWS_CATEGORIES, DEFAULT_BUSINESS_CATEGORIES, areaLabel, placeText } from "@/lib/constants";
import { dialUrl } from "@/lib/links";
import { detailRows, listingPrice, priceText } from "@/lib/classified-display";
import { gaonSchema, parseGaonParam } from "@/lib/validations/gaon";
import { cleanFarm, parseClassifiedForm, parsePublicClassifiedQuery } from "@/lib/validations/classified";
import { parseContactForm, parsePublicContactQuery } from "@/lib/validations/contact";
import { NEWS_SECTIONS } from "@/lib/sections";
import type { ClassifiedDTO } from "@/types/classified";

const form = (entries: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};

describe("gaon (area) list", () => {
  it("has the ten villages the owner asked for", () => {
    for (const label of ["करमाळा शहर", "जेऊर", "टेंभुर्णी", "केम", "कोर्टी", "मांगी", "पोंधवडी", "वांगी", "शेटफळ", "कंदर"]) expect(AREAS.map((a) => a.label)).toContain(label);
  });
  it("areaLabel and placeText", () => {
    expect(areaLabel("jeur")).toBe("जेऊर");
    expect(areaLabel("nope")).toBe("");
    expect(areaLabel(undefined)).toBe("");
    expect(placeText("jeur", " Main road ")).toBe("जेऊर · Main road");
    expect(placeText("", "Main road")).toBe("Main road");
    expect(placeText("kem", "")).toBe("केम");
    expect(placeText(undefined, undefined)).toBe("");
  });
  it("gaonSchema accepts known slugs and blank, rejects anything else", () => {
    expect(gaonSchema.parse("kem")).toBe("kem");
    expect(gaonSchema.parse("")).toBe("");
    expect(gaonSchema.parse(undefined)).toBe("");
    expect(gaonSchema.safeParse("<script>").success).toBe(false);
    for (const s of AREA_SLUGS) expect(gaonSchema.safeParse(s).success).toBe(true);
  });
  it("parseGaonParam ignores unknown values instead of failing", () => {
    expect(parseGaonParam("jeur")).toBe("jeur");
    expect(parseGaonParam("zzz")).toBeFalsy();
    expect(parseGaonParam(undefined)).toBeFalsy();
  });
});

describe("dialUrl", () => {
  it("accepts mobiles, short numbers and landlines", () => {
    expect(dialUrl("9876543210")).toBe("tel:+919876543210");
    expect(dialUrl("108")).toBe("tel:108");
    expect(dialUrl("02182220123")).toBe("tel:02182220123");
  });
  it("rejects anything that is not digits", () => {
    expect(dialUrl("javascript:alert(1)")).toBeUndefined();
    expect(dialUrl("12")).toBeUndefined();
    expect(dialUrl("98 76")).toBeUndefined();
    expect(dialUrl("")).toBeUndefined();
  });
});

describe("contact validation", () => {
  const ok = { category: "police", name: "पोलीस स्टेशन करमाळा", phone: "02182220333", gaon: "karmala", status: "published" };
  it("accepts a contact with a landline and a gaon", () => {
    const r = parseContactForm(form(ok));
    expect(r.ok && r.data).toMatchObject({ category: "police", gaon: "karmala", phone: "02182220333", sortOrder: 100 });
  });
  it("accepts a short number such as 108", () => expect(parseContactForm(form({ ...ok, phone: "108" })).ok).toBe(true));
  it("publishing needs a phone number", () => {
    expect(parseContactForm(form({ ...ok, phone: "" }))).toMatchObject({ ok: false, fieldErrors: { phone: expect.any(String) } });
    expect(parseContactForm(form({ ...ok, phone: "", status: "draft" })).ok).toBe(true);
  });
  it("rejects an unknown type, a bad gaon, a bad number and a script map link", () => {
    expect(parseContactForm(form({ ...ok, category: "zzz" })).ok).toBe(false);
    expect(parseContactForm(form({ ...ok, gaon: "zzz" })).ok).toBe(false);
    expect(parseContactForm(form({ ...ok, phone: "abc" })).ok).toBe(false);
    expect(parseContactForm(form({ ...ok, mapsUrl: "javascript:alert(1)" })).ok).toBe(false);
  });
  it("ignores fields that are not on the form", () => {
    const r = parseContactForm(form({ ...ok, villageId: "x", createdBy: "y" }));
    expect(r.ok && Object.keys(r.data)).not.toContain("villageId");
  });
  it("public query keeps only known filters", () => {
    expect(parsePublicContactQuery({ gaon: "jeur", category: "police" })).toEqual({ gaon: "jeur", category: "police" });
    expect(parsePublicContactQuery({ category: "zzz" }).category).toBeUndefined();
  });
});

describe("farm categories", () => {
  const common = { title: "ट्रॅक्टर विक्रीसाठी", phone: "9876543210", status: "published" };
  it("market and farm categories do not overlap", () => {
    for (const s of FARM_CATEGORY_SLUGS) expect(MARKET_CATEGORY_SLUGS).not.toContain(s);
  });
  it("tractor needs a make and keeps only tractor fields", () => {
    expect(parseClassifiedForm(form({ ...common, category: "agri_tractor" }))).toMatchObject({ ok: false, fieldErrors: { farm_make: expect.any(String) } });
    const r = parseClassifiedForm(form({ ...common, category: "agri_tractor", farm_make: "Mahindra", farm_hp: "45", farm_makeYear: "2019", farm_hoursUsed: "900", farm_kind: "ignored" }));
    expect(r.ok && r.data.farm).toMatchObject({ make: "Mahindra", hp: 45, makeYear: 2019, hoursUsed: 900, kind: "" });
  });
  it("tools need a name", () => {
    expect(parseClassifiedForm(form({ ...common, category: "agri_tools" }))).toMatchObject({ ok: false, fieldErrors: { farm_kind: expect.any(String) } });
    const r = parseClassifiedForm(form({ ...common, category: "agri_tools", farm_kind: "रोटाव्हेटर", farm_condition: "used", farm_hp: "50" }));
    expect(r.ok && r.data.farm).toMatchObject({ kind: "रोटाव्हेटर", condition: "used", hp: undefined });
  });
  it("livestock needs a known kind of animal", () => {
    expect(parseClassifiedForm(form({ ...common, category: "agri_livestock", farm_kind: "dragon" })).ok).toBe(false);
    const r = parseClassifiedForm(form({ ...common, category: "agri_livestock", farm_kind: "cow", farm_make: "गिर", farm_ageYears: "4" }));
    expect(r.ok && r.data.farm).toMatchObject({ kind: "cow", make: "गिर", ageYears: 4 });
  });
  it("labour needs the kind of work and the number of workers", () => {
    expect(parseClassifiedForm(form({ ...common, category: "agri_labour" }))).toMatchObject({ ok: false, fieldErrors: { farm_workKind: expect.any(String), farm_groupSize: expect.any(String) } });
    const r = parseClassifiedForm(form({ ...common, category: "agri_labour", farm_workKind: "कापणी", farm_groupSize: "8", price: "500" }));
    expect(r.ok && r.data.farm).toMatchObject({ workKind: "कापणी", groupSize: 8 });
  });
  it("rejects out-of-range numbers", () => {
    expect(parseClassifiedForm(form({ ...common, category: "agri_tractor", farm_make: "x", farm_hp: "9000" })).ok).toBe(false);
    expect(parseClassifiedForm(form({ ...common, category: "agri_labour", farm_workKind: "x", farm_groupSize: "0" })).ok).toBe(false);
  });
  it("does not attach farm details to a non-farm category", () => {
    const r = parseClassifiedForm(form({ title: "प्लॉट", phone: "9876543210", status: "published", category: "land_residential", farm_make: "Mahindra" }));
    expect(r.ok && "farm" in r.data).toBe(false);
  });
  it("cleanFarm drops what the category does not use", () => {
    const all = { kind: "k", make: "m", model: "mo", hp: 10, makeYear: 2000, hoursUsed: 5, ageYears: 3, condition: "new", groupSize: 4, workKind: "w" };
    expect(cleanFarm("agri_labour", all)).toMatchObject({ workKind: "w", groupSize: 4, make: "", hp: undefined });
  });
  it("public query groups", () => {
    expect(parsePublicClassifiedQuery({ category: "agri_tractor" }).category).toBe("agri_tractor");
  });
});

describe("farm display", () => {
  const base = { id: "1", slug: "s", category: "agri_labour", categoryLabel: "शेतमजूर", title: "t", price: 500, negotiable: false, farm: null, land: null, agri: null, vehicle: null } as unknown as ClassifiedDTO;
  it("shows labour pay per day", () => {
    expect(listingPrice(base)).toContain("/ दिवस");
    expect(listingPrice({ ...base, price: null })).toBe("रोजंदारी संपर्क करा");
    expect(listingPrice({ ...base, category: "agri_tractor" })).not.toContain("दिवस");
    expect(priceText(null, false)).toBe("किंमत संपर्क करा");
  });
  it("lists tractor rows", () => {
    const rows = detailRows({ ...base, category: "agri_tractor", farm: { kind: "", make: "Mahindra", model: "575", hp: 45, makeYear: 2019, hoursUsed: 900, ageYears: null, condition: "", groupSize: null, workKind: "" } });
    expect(rows).toEqual(expect.arrayContaining([["कंपनी", "Mahindra"], ["अश्वशक्ती (HP)", "45"], ["चाललेले तास", "900"]]));
  });
  it("lists labour rows", () => {
    const rows = detailRows({ ...base, farm: { kind: "", make: "", model: "", hp: null, makeYear: null, hoursUsed: null, ageYears: null, condition: "", groupSize: 8, workKind: "कापणी" } });
    expect(rows).toEqual(expect.arrayContaining([["कामाचा प्रकार", "कापणी"], ["मजुरांची संख्या", "8"]]));
  });
});

describe("reading corner, shopkeeper categories", () => {
  it("every reading category is a news category and sits in the reading section", () => {
    const section = NEWS_SECTIONS.find((s) => s.label === "वाचन कट्टा");
    for (const c of READING_CATEGORIES) {
      expect(NEWS_CATEGORIES).toContain(c);
      expect(section?.categories).toContain(c);
    }
  });
  it("has the shopkeeper categories from the plan", () => {
    const names = DEFAULT_BUSINESS_CATEGORIES.map((c) => c.name);
    for (const n of ["किराणा", "मेडिकल", "सोनार", "कपडे", "हॉटेल", "मोबाईल", "हार्डवेअर", "शेती साहित्य"]) expect(names).toContain(n);
    expect(new Set(DEFAULT_BUSINESS_CATEGORIES.map((c) => c.slug)).size).toBe(DEFAULT_BUSINESS_CATEGORIES.length);
  });
});
