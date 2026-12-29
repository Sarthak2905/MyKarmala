import { Schema } from "mongoose";
import { FUEL_SLUGS, RENTAL_AVAILABILITY, RENTAL_LAYOUTS, RENTAL_TYPE_SLUGS, RENTAL_UNITS, VEHICLE_KIND_SLUGS, AREA_SLUGS } from "@/lib/constants";
import { defineModel, imageSchema, objectId, phoneField, slugField, statusField, villageField } from "./_shared";

/** Only for rentals of type "vehicle" (a car, jeep, tempo or truck for hire). */
const vehicleHireSchema = new Schema(
  {
    vehicleKind: { type: String, enum: [...VEHICLE_KIND_SLUGS, ""], default: "" },
    number: { type: String, trim: true, uppercase: true, maxlength: 20, default: "" },
    model: { type: String, trim: true, maxlength: 120, default: "" },
    seats: { type: Number, min: 1, max: 100 },
    capacityKg: { type: Number, min: 1, max: 1_000_000 },
    ac: { type: String, enum: ["ac", "non_ac", ""], default: "" },
    fuel: { type: String, enum: [...FUEL_SLUGS, ""], default: "" },
    driverExperienceYears: { type: Number, min: 0, max: 70 },
  },
  { _id: false },
);

const schema = new Schema(
  {
    villageId: villageField,
    title: { type: String, required: true, trim: true, maxlength: 150 },
    slug: slugField,
    type: { type: String, enum: RENTAL_TYPE_SLUGS, required: true },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    amount: { type: Number, required: true, min: 0, max: 100_000_000 },
    unit: { type: String, enum: RENTAL_UNITS, default: "month", required: true },
    // Room layout for houses and flats; area and road frontage for shops, open land and construction.
    layout: { type: String, enum: [...RENTAL_LAYOUTS, ""], default: "" },
    areaSqft: { type: Number, min: 1, max: 100_000_000 },
    roadFacing: { type: Boolean, default: false },
    vehicleHire: { type: vehicleHireSchema },
    address: { type: String, trim: true, maxlength: 300, default: "" },
    area: { type: String, trim: true, maxlength: 120, default: "" },
    gaon: { type: String, enum: [...AREA_SLUGS, ""], default: "" },
    contactName: { type: String, trim: true, maxlength: 120 },
    phone: phoneField,
    whatsapp: phoneField,
    images: { type: [imageSchema], default: [], validate: { validator: (v: unknown[]) => v.length <= 10, message: "At most 10 images" } },
    availability: { type: String, enum: RENTAL_AVAILABILITY, default: "available", required: true },
    status: statusField,
    publishedAt: { type: Date },
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, slug: 1 }, { unique: true });
schema.index({ villageId: 1, status: 1, availability: 1, type: 1, createdAt: -1 });
schema.index({ title: "text", description: "text", area: "text" }, { default_language: "none", language_override: "textLanguage", name: "rental_text" });

export const Rental = defineModel("Rental", schema);
