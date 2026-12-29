import { z } from "zod";
import { gaonSchema, parseGaonParam } from "@/lib/validations/gaon";
import {
  AGRI_OWNERSHIP_CLASS_SLUGS, AREA_UNIT_SLUGS, CLASSIFIED_CATEGORY_SLUGS, CLASSIFIED_STATES, FUEL_SLUGS, IRRIGATION_SLUGS, LAND_OWNERSHIP_SLUGS, PLOT_TYPE_SLUGS, SHARING_SLUGS,
  LIVESTOCK_SLUGS, TOOL_CONDITION_SLUGS, VEHICLE_KIND_SLUGS, VEHICLE_WHEELS, WATER_SOURCE_SLUGS, YES_NO_UNKNOWN,
} from "@/lib/constants";
import { imageRefsSchema, imagesFromForm } from "@/lib/images";
import { normalizeSearch } from "@/lib/search";
import { ADMIN_STATUS_FILTERS, objectIdSchema, type AdminStatusFilter, type FormValues, type ParseResult } from "@/lib/validations/business";
import { fieldErrorsOf, first, mapsUrl, optionalNumber, optionalSlug, phone, text, type RawParams } from "@/lib/validations/common";

export const MAX_PRICE = 10_000_000_000;
const enumOrBlank = (values: readonly [string, ...string[]]) => z.enum(["", ...values]).default("");
const yesNo = z.enum(YES_NO_UNKNOWN).default("unknown");
const vehicleNumber = z.string().trim().toUpperCase().default("").refine((v) => v === "" || /^[A-Z0-9][A-Z0-9 -]{2,18}[A-Z0-9]$/.test(v), "Enter the vehicle number, for example MH42 AB 1234.");

const price = optionalNumber({ min: 1, max: MAX_PRICE, integer: true, label: "the price" });

const commonSchema = z.object({
  category: z.enum(CLASSIFIED_CATEGORY_SLUGS, { error: "Choose what is being sold." }),
  title: z.string({ error: "Enter a title." }).trim().min(3, "Enter a title (at least 3 characters).").max(150, "Use at most 150 characters."),
  description: text(3000),
  locality: text(120),
  gaon: gaonSchema,
  ownerName: text(120),
  phone,
  whatsapp: phone,
  price,
  negotiable: z.boolean().default(false),
  mapsUrl,
  saleState: z.enum(CLASSIFIED_STATES).default("available"),
  status: z.enum(["draft", "published"]).default("draft"),
  slug: optionalSlug,
  images: imageRefsSchema.optional(),
});

const landSchema = z.object({
  ctsNo: text(40),
  gatNo: text(40),
  gpHouseNo: text(40),
  naStatus: yesNo,
  ctsStatus: yesNo,
  areaName: text(120),
  plotType: enumOrBlank(PLOT_TYPE_SLUGS),
  areaSqft: optionalNumber({ min: 1, max: 100_000_000, label: "the area" }),
  length: optionalNumber({ min: 1, max: 100_000, label: "the length" }),
  width: optionalNumber({ min: 1, max: 100_000, label: "the width" }),
  ownership: enumOrBlank(LAND_OWNERSHIP_SLUGS),
});

const agriSchema = z.object({
  ownershipClass: enumOrBlank(AGRI_OWNERSHIP_CLASS_SLUGS),
  gatNo: text(40),
  areaValue: optionalNumber({ min: 0.01, max: 100_000, label: "the area" }),
  areaUnit: enumOrBlank(AREA_UNIT_SLUGS),
  sharing: enumOrBlank(SHARING_SLUGS),
  irrigation: enumOrBlank(IRRIGATION_SLUGS),
  waterSources: z.array(z.enum(WATER_SOURCE_SLUGS)).default([]),
  currentCrop: text(120),
  hasSevenTwelve: yesNo,
  hasEightA: yesNo,
});

const thisYear = () => new Date().getFullYear();
const vehicleSchema = z.object({
  vehicleKind: enumOrBlank(VEHICLE_KIND_SLUGS),
  wheels: z.string().default("").refine((v) => v === "" || (VEHICLE_WHEELS as readonly number[]).includes(Number(v)), "Choose the number of wheels from the list.").transform((v) => (v === "" ? undefined : Number(v))),
  number: vehicleNumber,
  model: text(120),
  makeYear: optionalNumber({ min: 1950, max: thisYear() + 1, integer: true, label: "the year" }),
  registrationYear: optionalNumber({ min: 1950, max: thisYear() + 1, integer: true, label: "the year" }),
  fuel: enumOrBlank(FUEL_SLUGS),
  hasLoan: yesNo,
  hasInsurance: yesNo,
  hasRcBook: yesNo,
});

const farmSchema = z.object({
  kind: text(80),
  make: text(80),
  model: text(80),
  hp: optionalNumber({ min: 1, max: 500, integer: true, label: "the horse power" }),
  makeYear: optionalNumber({ min: 1950, max: thisYear() + 1, integer: true, label: "the year" }),
  hoursUsed: optionalNumber({ min: 0, max: 100_000, integer: true, label: "the hours" }),
  ageYears: optionalNumber({ min: 0, max: 60, integer: true, label: "the age" }),
  condition: enumOrBlank(TOOL_CONDITION_SLUGS),
  groupSize: optionalNumber({ min: 1, max: 500, integer: true, label: "the number of workers" }),
  workKind: text(120),
});

export type LandInput = z.output<typeof landSchema>;
export type AgriInput = z.output<typeof agriSchema>;
export type VehicleInput = z.output<typeof vehicleSchema>;
export type FarmInput = z.output<typeof farmSchema>;
export type ClassifiedInput = z.output<typeof commonSchema> & { land?: LandInput; agri?: AgriInput; vehicle?: VehicleInput; farm?: FarmInput };

/** Which fields each category keeps. Everything else is reset, so a house never carries a crop and a plot never carries an engine. */
export function cleanLand(category: string, l: LandInput): LandInput {
  const blank: LandInput = { ctsNo: "", gatNo: "", gpHouseNo: "", naStatus: "unknown", ctsStatus: "unknown", areaName: "", plotType: "", areaSqft: undefined, length: undefined, width: undefined, ownership: "" };
  if (category === "land_residential") return { ...blank, ctsNo: l.ctsNo, gatNo: l.gatNo, gpHouseNo: l.gpHouseNo, naStatus: l.naStatus, ctsStatus: l.ctsStatus, areaSqft: l.areaSqft };
  return { ...blank, areaName: l.areaName, plotType: l.plotType, areaSqft: l.areaSqft, length: l.length, width: l.width, ownership: l.ownership };
}

/** Which farm fields each farm category keeps. */
export function cleanFarm(category: string, f: FarmInput): FarmInput {
  const blank: FarmInput = { kind: "", make: "", model: "", hp: undefined, makeYear: undefined, hoursUsed: undefined, ageYears: undefined, condition: "", groupSize: undefined, workKind: "" };
  if (category === "agri_tractor") return { ...blank, make: f.make, model: f.model, hp: f.hp, makeYear: f.makeYear, hoursUsed: f.hoursUsed };
  if (category === "agri_tools") return { ...blank, kind: f.kind, make: f.make, condition: f.condition, makeYear: f.makeYear };
  if (category === "agri_livestock") return { ...blank, kind: f.kind, make: f.make, ageYears: f.ageYears };
  return { ...blank, workKind: f.workKind, groupSize: f.groupSize };
}

const LAND_KEYS = Object.keys(landSchema.shape);
const AGRI_KEYS = Object.keys(agriSchema.shape).filter((k) => k !== "waterSources");
const VEHICLE_KEYS = Object.keys(vehicleSchema.shape);
const FARM_KEYS = Object.keys(farmSchema.shape);
const COMMON_KEYS = ["category", "title", "description", "locality", "gaon", "ownerName", "phone", "whatsapp", "price", "mapsUrl", "saleState", "status", "slug"] as const;

const prefixErrors = (prefix: string, errors: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(errors).map(([k, v]) => [`${prefix}_${k}`, v]));

/** Reads ONLY the known fields. Details fields are named `land_…`, `agri_…` and `vehicle_…` in the form. */
export function parseClassifiedForm(form: FormData): ParseResult<ClassifiedInput> {
  const values: FormValues = {};
  const readText = (names: readonly string[], prefix = "") => {
    const raw: Record<string, unknown> = {};
    for (const key of names) {
      const v = form.get(prefix ? `${prefix}_${key}` : key);
      values[prefix ? `${prefix}_${key}` : key] = typeof v === "string" ? v : "";
      if (typeof v === "string") raw[key] = v;
    }
    return raw;
  };

  const commonRaw = readText(COMMON_KEYS);
  values.negotiable = form.get("negotiable") === "on" ? "on" : "";
  commonRaw.negotiable = values.negotiable === "on";
  const images = imagesFromForm(form.get("images"));
  if (images !== undefined) commonRaw.images = images;

  const errors: Record<string, string> = {};
  const common = commonSchema.safeParse(commonRaw);
  if (!common.success) Object.assign(errors, fieldErrorsOf(common.error));
  const category = common.success ? common.data.category : (typeof commonRaw.category === "string" ? commonRaw.category : "");

  let land: LandInput | undefined;
  let agri: AgriInput | undefined;
  let vehicle: VehicleInput | undefined;
  let farm: FarmInput | undefined;

  if (category === "land_residential" || category === "land_commercial") {
    const parsed = landSchema.safeParse(readText(LAND_KEYS, "land"));
    if (parsed.success) land = cleanLand(category, parsed.data);
    else Object.assign(errors, prefixErrors("land", fieldErrorsOf(parsed.error)));
    if (land && category === "land_commercial" && !land.plotType) errors.land_plotType = "Choose gala (shop space) or open land.";
  } else if (category === "land_agri") {
    const raw = readText(AGRI_KEYS, "agri");
    const water = form.getAll("agri_waterSources").filter((w): w is string => typeof w === "string");
    values.agri_waterSources = water.join(",");
    const parsed = agriSchema.safeParse({ ...raw, waterSources: water });
    if (parsed.success) {
      agri = { ...parsed.data, waterSources: [...new Set(parsed.data.waterSources)] };
      if (!agri.areaValue) errors.agri_areaValue = "Enter the area of the land.";
      else if (!agri.areaUnit) errors.agri_areaUnit = "Choose the unit (acre, guntha or hectare).";
      if (!agri.irrigation) errors.agri_irrigation = "Choose irrigated or rain-fed land.";
    } else Object.assign(errors, prefixErrors("agri", fieldErrorsOf(parsed.error)));
  } else if (category === "vehicle") {
    const parsed = vehicleSchema.safeParse(readText(VEHICLE_KEYS, "vehicle"));
    if (parsed.success) {
      vehicle = parsed.data;
      if (!vehicle.vehicleKind) errors.vehicle_vehicleKind = "Choose passenger or goods vehicle.";
      if (!vehicle.wheels) errors.vehicle_wheels = "Choose the number of wheels.";
      if (!vehicle.number) errors.vehicle_number = "Enter the vehicle number.";
      if (vehicle.makeYear && vehicle.registrationYear && vehicle.registrationYear < vehicle.makeYear) errors.vehicle_registrationYear = "The registration year cannot be before the year of manufacture.";
    } else Object.assign(errors, prefixErrors("vehicle", fieldErrorsOf(parsed.error)));
  } else if (category.startsWith("agri_")) {
    const parsed = farmSchema.safeParse(readText(FARM_KEYS, "farm"));
    if (parsed.success) {
      farm = cleanFarm(category, parsed.data);
      if (category === "agri_tractor" && !farm.make) errors.farm_make = "Enter the tractor make (company).";
      if (category === "agri_tools" && !farm.kind) errors.farm_kind = "Enter the name of the tool.";
      if (category === "agri_livestock" && !(LIVESTOCK_SLUGS as readonly string[]).includes(farm.kind)) errors.farm_kind = "Choose the kind of animal.";
      if (category === "agri_labour") {
        if (!farm.workKind) errors.farm_workKind = "Enter the kind of work.";
        if (!farm.groupSize) errors.farm_groupSize = "Enter how many workers.";
      }
    } else Object.assign(errors, prefixErrors("farm", fieldErrorsOf(parsed.error)));
  }

  if (common.success && common.data.status === "published" && !common.data.phone && !common.data.whatsapp) errors.phone = "Add a phone or WhatsApp number before publishing.";

  if (Object.keys(errors).length > 0 || !common.success) return { ok: false, fieldErrors: errors, values };
  return { ok: true, data: { ...common.data, ...(land ? { land } : {}), ...(agri ? { agri } : {}), ...(vehicle ? { vehicle } : {}), ...(farm ? { farm } : {}) } };
}

const isCategory = (v: string | undefined): v is string => Boolean(v) && (CLASSIFIED_CATEGORY_SLUGS as readonly string[]).includes(v as string);

export const CLASSIFIED_SORTS = ["newest", "price_low", "price_high"] as const;
export type ClassifiedSort = (typeof CLASSIFIED_SORTS)[number];

export type PublicClassifiedQuery = { q?: string; gaon?: string; category?: string; group?: "market" | "farm"; state: "available" | "all"; sort: ClassifiedSort; page: unknown };
export function parsePublicClassifiedQuery(params: RawParams): PublicClassifiedQuery {
  const sort = first(params.sort);
  const category = first(params.category);
  return {
    gaon: parseGaonParam(first(params.gaon)),
    q: normalizeSearch(first(params.q)),
    category: isCategory(category) ? category : undefined,
    state: first(params.show) === "all" ? "all" : "available",
    sort: (CLASSIFIED_SORTS as readonly string[]).includes(sort ?? "") ? (sort as ClassifiedSort) : "newest",
    page: first(params.page),
  };
}

export type AdminClassifiedQuery = { q?: string; status: AdminStatusFilter; category?: string; page: unknown };
export function parseAdminClassifiedQuery(params: RawParams): AdminClassifiedQuery {
  const status = first(params.status);
  const category = first(params.category);
  return {
    q: normalizeSearch(first(params.q)),
    status: (ADMIN_STATUS_FILTERS as readonly string[]).includes(status ?? "") ? (status as AdminStatusFilter) : "all",
    category: isCategory(category) ? category : undefined,
    page: first(params.page),
  };
}

export { objectIdSchema };
