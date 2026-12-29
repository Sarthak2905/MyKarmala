import { Schema } from "mongoose";
import { AMBULANCE_TYPE_SLUGS, CHARGE_TYPE_SLUGS, DIAGNOSTIC_TEST_SLUGS, HEALTH_KIND_SLUGS, AREA_SLUGS } from "@/lib/constants";
import { defineModel, httpsUrl, imageSchema, objectId, phoneField, slugField, statusField, villageField } from "./_shared";

const tags = (max: number, each: number) => ({ type: [{ type: String, trim: true, maxlength: each }], default: [], validate: { validator: (v: unknown[]) => v.length <= max, message: `At most ${max} items` } });

/** One health listing: a clinic or doctor, an ambulance, a medical store or a diagnostic centre. Fields that do not belong to the kind are left empty (cleaned in the validation layer). */
const schema = new Schema(
  {
    villageId: villageField,
    slug: slugField,
    kind: { type: String, enum: HEALTH_KIND_SLUGS, required: true },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    address: { type: String, trim: true, maxlength: 300, default: "" },
    gaon: { type: String, enum: [...AREA_SLUGS, ""], default: "" },
    mapsUrl: httpsUrl(),
    phone: phoneField,
    whatsapp: phoneField,
    open24x7: { type: Boolean, default: false },
    openingHours: { type: String, trim: true, maxlength: 200, default: "" },
    facilities: tags(15, 60),
    // clinic / hospital
    doctorName: { type: String, trim: true, maxlength: 120, default: "" },
    specialization: { type: String, trim: true, maxlength: 150, default: "" },
    schemes: tags(8, 80),
    // medical store
    ownerName: { type: String, trim: true, maxlength: 120, default: "" },
    // diagnostic centre
    tests: { type: [{ type: String, enum: DIAGNOSTIC_TEST_SLUGS }], default: [] },
    // ambulance
    ambulanceType: { type: String, enum: [...AMBULANCE_TYPE_SLUGS, ""], default: "" },
    vehicleNumber: { type: String, trim: true, uppercase: true, maxlength: 20, default: "" },
    driverName: { type: String, trim: true, maxlength: 120, default: "" },
    chargeType: { type: String, enum: [...CHARGE_TYPE_SLUGS, ""], default: "" },
    chargeNote: { type: String, trim: true, maxlength: 200, default: "" },
    images: { type: [imageSchema], default: [], validate: { validator: (v: unknown[]) => v.length <= 10, message: "At most 10 images" } },
    status: statusField,
    publishedAt: { type: Date },
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, slug: 1 }, { unique: true });
schema.index({ villageId: 1, status: 1, kind: 1, createdAt: -1 });
schema.index({ villageId: 1, status: 1, tests: 1 });
schema.index({ name: "text", doctorName: "text", specialization: "text", address: "text" }, { default_language: "none", language_override: "textLanguage", name: "health_text" });

export const HealthListing = defineModel("HealthListing", schema);
