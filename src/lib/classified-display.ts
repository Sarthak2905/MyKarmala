import { AGRI_OWNERSHIP_CLASSES, AREA_UNITS, CLASSIFIED_CATEGORIES, FUEL_TYPES, IRRIGATION_TYPES, LAND_OWNERSHIPS, LIVESTOCK_KINDS, PLOT_TYPES, SHARING_TYPES, TOOL_CONDITIONS, VEHICLE_KINDS, WATER_SOURCES } from "@/lib/constants";
import { rupee } from "@/lib/format";
import type { ClassifiedDTO, YesNoUnknown } from "@/types/classified";

const label = <T extends { slug: string; label: string }>(list: readonly T[], slug: string) => list.find((i) => i.slug === slug)?.label ?? "";

export const categoryLabel = (slug: string) => label(CLASSIFIED_CATEGORIES, slug) || slug;

/**
 * Public pages show the registration number with the last four characters hidden ("MH42AB••••"), so the listing cannot be used to look up the owner's
 * details from the number alone. The full number stays in the admin panel for the person who verifies the vehicle.
 */
export function maskVehicleNumber(number: string): string {
  const compact = number.replace(/[\s-]/g, "");
  if (compact.length === 0) return "";
  if (compact.length <= 4) return "•".repeat(compact.length);
  return `${compact.slice(0, -4)}••••`;
}

/** "₹ 12,50,000" or "किंमत संपर्क करा". Farm labour is paid per day, so it reads "₹ 500 / दिवस" and the empty case "रोजंदारी संपर्क करा". */
export function priceText(price: number | null, negotiable: boolean, perDay = false): string {
  if (!price) return perDay ? "रोजंदारी संपर्क करा" : "किंमत संपर्क करा";
  const base = perDay ? `${rupee(price)} / दिवस` : rupee(price);
  return negotiable ? `${base} (वाटाघाटी होऊ शकते)` : base;
}

/** The price line of a listing, with the right unit for its category. */
export const listingPrice = (c: Pick<ClassifiedDTO, "price" | "negotiable" | "category">, showNegotiable = true): string => priceText(c.price, showNegotiable && c.negotiable, c.category === "agri_labour");

const YES_NO: Record<YesNoUnknown, string> = { yes: "आहे", no: "नाही", unknown: "" };
export const yesNoText = (v: YesNoUnknown | undefined) => YES_NO[v ?? "unknown"] ?? "";

const fmtNumber = (n: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);

/** The detail rows of a listing, in reading order. Rows with no value are dropped. */
export function detailRows(c: ClassifiedDTO): [string, string][] {
  const rows: [string, string][] = [];
  if (c.land) {
    const l = c.land;
    if (c.category === "land_residential") {
      rows.push(["ग्रामपंचायत घर क्रमांक", l.gpHouseNo], ["CTS क्रमांक", l.ctsNo], ["गट क्रमांक", l.gatNo], ["NA (अकृषिक)", yesNoText(l.naStatus)], ["CTS नोंद", yesNoText(l.ctsStatus)]);
      if (l.areaSqft) rows.push(["क्षेत्रफळ", `${fmtNumber(l.areaSqft)} चौ. फूट`]);
    } else {
      rows.push(["विभाग / एरिया", l.areaName], ["प्रकार", label(PLOT_TYPES, l.plotType)]);
      if (l.areaSqft) rows.push(["क्षेत्रफळ", `${fmtNumber(l.areaSqft)} चौ. फूट`]);
      if (l.length && l.width) rows.push(["लांबी × रुंदी (फ्रंट)", `${fmtNumber(l.length)} × ${fmtNumber(l.width)} फूट`]);
      rows.push(["मालकी", label(LAND_OWNERSHIPS, l.ownership)]);
    }
  }
  if (c.agri) {
    const a = c.agri;
    rows.push(["मालकी वर्ग", label(AGRI_OWNERSHIP_CLASSES, a.ownershipClass)], ["गट क्रमांक", a.gatNo]);
    if (a.areaValue) rows.push(["क्षेत्र", `${fmtNumber(a.areaValue)} ${label(AREA_UNITS, a.areaUnit)}`]);
    rows.push(["सामाईक / स्वतंत्र", label(SHARING_TYPES, a.sharing)], ["जमीन प्रकार", label(IRRIGATION_TYPES, a.irrigation)], ["पाण्याची सोय", a.waterSources.map((w) => label(WATER_SOURCES, w) || w).join(", ")], ["सध्याचे पीक", a.currentCrop], ["७/१२ उतारा", yesNoText(a.hasSevenTwelve)], ["८-अ उतारा", yesNoText(a.hasEightA)]);
  }
  if (c.farm) {
    const f = c.farm;
    if (c.category === "agri_tractor") rows.push(["कंपनी", f.make], ["मॉडेल", f.model]);
    if (f.hp) rows.push(["अश्वशक्ती (HP)", String(f.hp)]);
    if (f.hoursUsed !== null && c.category === "agri_tractor") rows.push(["चाललेले तास", String(f.hoursUsed)]);
    if (c.category === "agri_tools") rows.push(["औजार", f.kind], ["कंपनी", f.make], ["स्थिती", label(TOOL_CONDITIONS, f.condition)]);
    if (c.category === "agri_livestock") rows.push(["प्रकार", label(LIVESTOCK_KINDS, f.kind)], ["जात", f.make]);
    if (f.makeYear) rows.push(["उत्पादन वर्ष", String(f.makeYear)]);
    if (f.ageYears !== null && c.category === "agri_livestock") rows.push(["वय", `${f.ageYears} वर्षे`]);
    if (c.category === "agri_labour") rows.push(["कामाचा प्रकार", f.workKind]);
    if (f.groupSize) rows.push(["मजुरांची संख्या", String(f.groupSize)]);
  }
  if (c.vehicle) {
    const v = c.vehicle;
    rows.push(["वाहन प्रकार", label(VEHICLE_KINDS, v.vehicleKind)]);
    if (v.wheels) rows.push(["चाकी", `${v.wheels}`]);
    rows.push(["वाहन क्रमांक", v.number], ["मॉडेल", v.model]);
    if (v.makeYear) rows.push(["उत्पादन वर्ष", String(v.makeYear)]);
    if (v.registrationYear) rows.push(["नोंदणी वर्ष", String(v.registrationYear)]);
    rows.push(["इंधन", label(FUEL_TYPES, v.fuel)], ["कर्ज (लोन)", yesNoText(v.hasLoan)], ["विमा (इन्शुरन्स)", yesNoText(v.hasInsurance)], ["RC बुक", yesNoText(v.hasRcBook)]);
  }
  return rows.filter(([, value]) => value);
}
