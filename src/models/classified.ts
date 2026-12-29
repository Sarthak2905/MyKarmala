import { Schema } from "mongoose";
import {
  AGRI_OWNERSHIP_CLASS_SLUGS, AREA_UNIT_SLUGS, CLASSIFIED_CATEGORY_SLUGS, CLASSIFIED_STATES, FUEL_SLUGS, IRRIGATION_SLUGS, LAND_OWNERSHIP_SLUGS, PLOT_TYPE_SLUGS,
  SHARING_SLUGS, VEHICLE_KIND_SLUGS, WATER_SOURCE_SLUGS, YES_NO_UNKNOWN, AREA_SLUGS, TOOL_CONDITION_SLUGS } from "@/lib/constants";
import { defineModel, httpsUrl, imageSchema, objectId, phoneField, slugField, statusField, villageField } from "./_shared";

const str = (max: number) => ({ type: String, trim: true, maxlength: max, default: "" });
const yesNo = { type: String, enum: YES_NO_UNKNOWN, default: "unknown" } as const;

/** Plots and houses (residential and commercial). Land record numbers are public listing details; the 7/12 or property card photos are never uploaded here. */
const landSchema = new Schema(
  {
    ctsNo: str(40),
    gatNo: str(40),
    gpHouseNo: str(40),
    naStatus: yesNo,
    ctsStatus: yesNo,
    areaName: str(120),
    plotType: { type: String, enum: [...PLOT_TYPE_SLUGS, ""], default: "" },
    areaSqft: { type: Number, min: 0, max: 100_000_000 },
    length: { type: Number, min: 0, max: 100_000 },
    width: { type: Number, min: 0, max: 100_000 },
    ownership: { type: String, enum: [...LAND_OWNERSHIP_SLUGS, ""], default: "" },
  },
  { _id: false },
);

const agriSchema = new Schema(
  {
    ownershipClass: { type: String, enum: [...AGRI_OWNERSHIP_CLASS_SLUGS, ""], default: "" },
    gatNo: str(40),
    areaValue: { type: Number, min: 0, max: 100_000 },
    areaUnit: { type: String, enum: [...AREA_UNIT_SLUGS, ""], default: "" },
    sharing: { type: String, enum: [...SHARING_SLUGS, ""], default: "" },
    irrigation: { type: String, enum: [...IRRIGATION_SLUGS, ""], default: "" },
    waterSources: { type: [{ type: String, enum: WATER_SOURCE_SLUGS }], default: [] },
    currentCrop: str(120),
    hasSevenTwelve: yesNo,
    hasEightA: yesNo,
  },
  { _id: false },
);

/** Tractor, farm tool, animal or farm labour. Which fields are used depends on the category; the rest stay empty. */
const farmSchema = new Schema(
  {
    kind: str(80),
    make: str(80),
    model: str(80),
    hp: { type: Number, min: 1, max: 500 },
    makeYear: { type: Number, min: 1950, max: 2100 },
    hoursUsed: { type: Number, min: 0, max: 100_000 },
    ageYears: { type: Number, min: 0, max: 60 },
    condition: { type: String, enum: [...TOOL_CONDITION_SLUGS, ""], default: "" },
    groupSize: { type: Number, min: 1, max: 500 },
    workKind: str(120),
  },
  { _id: false },
);

const vehicleSchema = new Schema(
  {
    vehicleKind: { type: String, enum: [...VEHICLE_KIND_SLUGS, ""], default: "" },
    wheels: { type: Number, min: 2, max: 18 },
    number: { type: String, trim: true, uppercase: true, maxlength: 20, default: "" },
    model: str(120),
    makeYear: { type: Number, min: 1950, max: 2100 },
    registrationYear: { type: Number, min: 1950, max: 2100 },
    fuel: { type: String, enum: [...FUEL_SLUGS, ""], default: "" },
    hasLoan: yesNo,
    hasInsurance: yesNo,
    hasRcBook: yesNo,
  },
  { _id: false },
);

const schema = new Schema(
  {
    villageId: villageField,
    slug: slugField,
    category: { type: String, enum: CLASSIFIED_CATEGORY_SLUGS, required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 3000, default: "" },
    locality: str(120),
    gaon: { type: String, enum: [...AREA_SLUGS, ""], default: "" },
    ownerName: str(120),
    phone: phoneField,
    whatsapp: phoneField,
    price: { type: Number, min: 0, max: 10_000_000_000 },
    // Derived from `price` on every save. Lets "sort by price" put listings without a price last in both directions.
    hasPrice: { type: Boolean, default: false },
    negotiable: { type: Boolean, default: false },
    mapsUrl: httpsUrl(),
    land: { type: landSchema },
    agri: { type: agriSchema },
    farm: { type: farmSchema },
    vehicle: { type: vehicleSchema },
    images: { type: [imageSchema], default: [], validate: { validator: (v: unknown[]) => v.length <= 10, message: "At most 10 images" } },
    saleState: { type: String, enum: CLASSIFIED_STATES, default: "available", required: true },
    status: statusField,
    publishedAt: { type: Date },
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, slug: 1 }, { unique: true });
schema.index({ villageId: 1, status: 1, saleState: 1, category: 1, createdAt: -1 });
schema.index({ title: "text", description: "text", locality: "text" }, { default_language: "none", language_override: "textLanguage", name: "classified_text" });

export const Classified = defineModel("Classified", schema);
