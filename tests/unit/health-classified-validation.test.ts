import { describe, expect, it } from "vitest";
import { cleanForKind, parseAdminHealthQuery, parseHealthForm, parsePublicHealthQuery } from "@/lib/validations/health";
import { parseAdminClassifiedQuery, parseClassifiedForm, parsePublicClassifiedQuery } from "@/lib/validations/classified";
import { parseRentalForm, parsePublicRentalQuery } from "@/lib/validations/rental";

const form = (entries: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};

describe("parseHealthForm", () => {
  const clinic = { kind: "clinic", name: "डॉ. पाटील दवाखाना", phone: "9876543210", status: "published", doctorName: "डॉ. पाटील", schemes: "महात्मा फुले, आयुष्मान" };
  it("accepts a clinic and splits the schemes list", () => {
    const r = parseHealthForm(form(clinic));
    expect(r.ok && r.data.schemes).toEqual(["महात्मा फुले", "आयुष्मान"]);
  });
  it("a diagnostic centre needs at least one test", () => {
    expect(parseHealthForm(form({ ...clinic, kind: "diagnostic" }))).toMatchObject({ ok: false, fieldErrors: { tests: expect.any(String) } });
    const r = parseHealthForm(form({ ...clinic, kind: "diagnostic", tests: ["mri", "mri", "ct_scan"] }));
    expect(r.ok && r.data.tests).toEqual(["mri", "ct_scan"]);
  });
  it("rejects an unknown test", () => expect(parseHealthForm(form({ ...clinic, kind: "diagnostic", tests: ["magic"] })).ok).toBe(false));
  it("an ambulance needs a type and free/paid", () => {
    const r = parseHealthForm(form({ ...clinic, kind: "ambulance" }));
    expect(r).toMatchObject({ ok: false, fieldErrors: { ambulanceType: expect.any(String), chargeType: expect.any(String) } });
    expect(parseHealthForm(form({ ...clinic, kind: "ambulance", ambulanceType: "cardiac", chargeType: "free", vehicleNumber: "mh42 ab 1234" })).ok).toBe(true);
  });
  it("cannot publish without a phone, but a draft can", () => {
    expect(parseHealthForm(form({ ...clinic, phone: "" }))).toMatchObject({ ok: false, fieldErrors: { phone: expect.any(String) } });
    expect(parseHealthForm(form({ ...clinic, phone: "", status: "draft" })).ok).toBe(true);
  });
  it("drops the fields that belong to another kind", () => {
    const r = parseHealthForm(form({ ...clinic, kind: "medical_store", ownerName: "X", driverName: "Driver", vehicleNumber: "MH42AB1234", ambulanceType: "regular" }));
    expect(r.ok && r.data).toMatchObject({ doctorName: "", schemes: [], driverName: "", vehicleNumber: "", ambulanceType: "", ownerName: "X" });
  });
  it("ignores fields that are not part of the form (no injection)", () => {
    const r = parseHealthForm(form({ ...clinic, villageId: "x", createdBy: "y", publishedAt: "2020" }));
    expect(r.ok && Object.keys(r.data)).not.toEqual(expect.arrayContaining(["villageId", "createdBy", "publishedAt"]));
  });
  it("reads the 24x7 checkbox", () => {
    expect((parseHealthForm(form({ ...clinic, open24x7: "on" })) as { data: { open24x7: boolean } }).data.open24x7).toBe(true);
    expect((parseHealthForm(form(clinic)) as { data: { open24x7: boolean } }).data.open24x7).toBe(false);
  });
  it("rejects a bad map link and a bad vehicle number", () => {
    expect(parseHealthForm(form({ ...clinic, mapsUrl: "javascript:alert(1)" })).ok).toBe(false);
    expect(parseHealthForm(form({ ...clinic, kind: "ambulance", ambulanceType: "regular", chargeType: "free", vehicleNumber: "??" })).ok).toBe(false);
  });
  it("cleanForKind keeps ambulance fields only for ambulances", () => {
    const base = { kind: "ambulance", tests: ["mri"], doctorName: "d", specialization: "s", schemes: ["a"], ownerName: "o", ambulanceType: "regular", vehicleNumber: "V", driverName: "n", chargeType: "free", chargeNote: "c" };
    expect(cleanForKind(base as never)).toMatchObject({ tests: [], doctorName: "", schemes: [], ownerName: "", ambulanceType: "regular", driverName: "n" });
  });
});

describe("health queries", () => {
  it("a test filter means diagnostic centres", () => expect(parsePublicHealthQuery({ test: "mri" })).toMatchObject({ kind: "diagnostic", test: "mri" }));
  it("ignores unknown values", () => expect(parsePublicHealthQuery({ kind: "spa", test: "zzz" })).toMatchObject({ kind: undefined, test: undefined }));
  it("admin status defaults to all", () => expect(parseAdminHealthQuery({ status: "nope" }).status).toBe("all"));
});

describe("parseClassifiedForm", () => {
  const common = { title: "दोन गुंठे प्लॉट", phone: "9876543210", status: "published" };
  const residential = { ...common, category: "land_residential", land_gatNo: "12/3", land_ctsNo: "45", land_gpHouseNo: "9", land_naStatus: "yes", land_areaSqft: "1,200", land_areaName: "ignored", land_plotType: "gala" };
  it("residential keeps its own fields and drops the commercial ones", () => {
    const r = parseClassifiedForm(form(residential));
    expect(r.ok && r.data.land).toMatchObject({ gatNo: "12/3", ctsNo: "45", naStatus: "yes", areaSqft: 1200, areaName: "", plotType: "" });
  });
  it("commercial needs gala or open land", () => {
    expect(parseClassifiedForm(form({ ...common, category: "land_commercial" }))).toMatchObject({ ok: false, fieldErrors: { land_plotType: expect.any(String) } });
    const r = parseClassifiedForm(form({ ...common, category: "land_commercial", land_plotType: "gala", land_ownership: "government", land_gatNo: "x" }));
    expect(r.ok && r.data.land).toMatchObject({ plotType: "gala", ownership: "government", gatNo: "" });
  });
  const agri = { ...common, category: "land_agri", agri_areaValue: "2.5", agri_areaUnit: "acre", agri_irrigation: "bagayati", agri_ownershipClass: "1", agri_waterSources: ["bore", "well", "bore"] };
  it("agricultural land needs area, unit and irrigation", () => {
    expect(parseClassifiedForm(form({ ...common, category: "land_agri" }))).toMatchObject({ ok: false, fieldErrors: { agri_areaValue: expect.any(String), agri_irrigation: expect.any(String) } });
    const r = parseClassifiedForm(form(agri));
    expect(r.ok && r.data.agri).toMatchObject({ areaValue: 2.5, waterSources: ["bore", "well"], ownershipClass: "1" });
  });
  it("rejects an unknown water source", () => expect(parseClassifiedForm(form({ ...agri, agri_waterSources: ["moon"] })).ok).toBe(false));
  const vehicle = { ...common, category: "vehicle", vehicle_vehicleKind: "passenger", vehicle_wheels: "4", vehicle_number: "mh 42 ab 1234", vehicle_makeYear: "2018", vehicle_registrationYear: "2019" };
  it("a vehicle needs kind, wheels and number; the number is upper-cased", () => {
    expect(parseClassifiedForm(form({ ...common, category: "vehicle" }))).toMatchObject({ ok: false, fieldErrors: { vehicle_vehicleKind: expect.any(String), vehicle_wheels: expect.any(String), vehicle_number: expect.any(String) } });
    const r = parseClassifiedForm(form(vehicle));
    expect(r.ok && r.data.vehicle).toMatchObject({ number: "MH 42 AB 1234", wheels: 4 });
  });
  it("registration cannot be before manufacture; wheels must be from the list", () => {
    expect(parseClassifiedForm(form({ ...vehicle, vehicle_registrationYear: "2010" }))).toMatchObject({ ok: false, fieldErrors: { vehicle_registrationYear: expect.any(String) } });
    expect(parseClassifiedForm(form({ ...vehicle, vehicle_wheels: "5" })).ok).toBe(false);
  });
  it("only one category's details are ever returned", () => {
    const r = parseClassifiedForm(form({ ...vehicle, ...Object.fromEntries(Object.entries(agri).filter(([k]) => k.startsWith("agri_")).map(([k, v]) => [k, v])) }));
    expect(r.ok && r.data.agri).toBeUndefined();
    expect(r.ok && r.data.land).toBeUndefined();
  });
  it("price is optional, comma-tolerant and bounded", () => {
    expect((parseClassifiedForm(form({ ...residential, price: "12,50,000" })) as { data: { price?: number } }).data.price).toBe(1250000);
    expect((parseClassifiedForm(form(residential)) as { data: { price?: number } }).data.price).toBeUndefined();
    for (const bad of ["0", "-1", "abc", "1e9", "99999999999"]) expect(parseClassifiedForm(form({ ...residential, price: bad })).ok).toBe(false);
  });
  it("cannot publish without contact, but a draft can", () => {
    expect(parseClassifiedForm(form({ ...residential, phone: "" }))).toMatchObject({ ok: false, fieldErrors: { phone: expect.any(String) } });
    expect(parseClassifiedForm(form({ ...residential, phone: "", status: "draft" })).ok).toBe(true);
  });
  it("rejects an unknown category and ignores injected fields", () => {
    expect(parseClassifiedForm(form({ ...common, category: "boat" })).ok).toBe(false);
    const r = parseClassifiedForm(form({ ...residential, villageId: "x", hasPrice: "true" }));
    expect(r.ok && Object.keys(r.data)).not.toEqual(expect.arrayContaining(["villageId", "hasPrice"]));
  });
});

describe("classified queries", () => {
  it("public defaults to available, newest", () => expect(parsePublicClassifiedQuery({})).toMatchObject({ state: "available", sort: "newest", category: undefined }));
  it("show=all includes sold", () => expect(parsePublicClassifiedQuery({ show: "all" }).state).toBe("all"));
  it("ignores unknown sort and category", () => expect(parsePublicClassifiedQuery({ sort: "x", category: "y" })).toMatchObject({ sort: "newest", category: undefined }));
  it("admin", () => expect(parseAdminClassifiedQuery({ status: "draft", category: "vehicle" })).toMatchObject({ status: "draft", category: "vehicle" }));
});

describe("rentals: new fields", () => {
  const base = { title: "रिक्षा भाडे", amount: "1500", unit: "trip", phone: "9876543210", status: "published" };
  it("accepts the trip unit", () => expect(parseRentalForm(form({ ...base, type: "house" })).ok).toBe(true));
  it("a house keeps its layout, a shop drops it", () => {
    expect((parseRentalForm(form({ ...base, type: "house", layout: "2BHK" })) as { data: { layout: string } }).data.layout).toBe("2BHK");
    expect((parseRentalForm(form({ ...base, type: "shop", layout: "2BHK", areaSqft: "300", roadFacing: "on" })) as { data: { layout: string; areaSqft: number; roadFacing: boolean } }).data).toMatchObject({ layout: "", areaSqft: 300, roadFacing: true });
  });
  it("a house never keeps area or road-facing", () => {
    expect((parseRentalForm(form({ ...base, type: "house", areaSqft: "300", roadFacing: "on" })) as { data: { areaSqft?: number; roadFacing: boolean } }).data).toMatchObject({ areaSqft: undefined, roadFacing: false });
  });
  it("a vehicle needs kind and the matching capacity", () => {
    expect(parseRentalForm(form({ ...base, type: "vehicle" }))).toMatchObject({ ok: false, fieldErrors: { vh_vehicleKind: expect.any(String) } });
    expect(parseRentalForm(form({ ...base, type: "vehicle", vh_vehicleKind: "passenger" }))).toMatchObject({ ok: false, fieldErrors: { vh_seats: expect.any(String) } });
    expect(parseRentalForm(form({ ...base, type: "vehicle", vh_vehicleKind: "goods" }))).toMatchObject({ ok: false, fieldErrors: { vh_capacityKg: expect.any(String) } });
    const ok = parseRentalForm(form({ ...base, type: "vehicle", vh_vehicleKind: "goods", vh_capacityKg: "2000", vh_seats: "7", vh_ac: "ac", vh_number: "mh42ab1234" }));
    expect(ok.ok && ok.data.vehicleHire).toMatchObject({ vehicleKind: "goods", capacityKg: 2000, seats: undefined, ac: "", number: "MH42AB1234" });
  });
  it("vehicle details are dropped when the type is not a vehicle", () => {
    const r = parseRentalForm(form({ ...base, type: "house", vh_vehicleKind: "goods", vh_capacityKg: "10" }));
    expect(r.ok && r.data.vehicleHire).toBeUndefined();
  });
  it("vehicle filter only applies to vehicles", () => {
    expect(parsePublicRentalQuery({ type: "vehicle", vehicle: "goods" }).vehicleKind).toBe("goods");
    expect(parsePublicRentalQuery({ type: "house", vehicle: "goods" }).vehicleKind).toBeUndefined();
    expect(parsePublicRentalQuery({ type: "vehicle", vehicle: "boat" }).vehicleKind).toBeUndefined();
  });
});
