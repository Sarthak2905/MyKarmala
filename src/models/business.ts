import { Schema } from "mongoose";
import { AREA_SLUGS } from "@/lib/constants";
import { defineModel, httpsUrl, imageSchema, objectId, phoneField, slugField, statusField, villageField } from "./_shared";

const schema = new Schema(
  {
    villageId: villageField,
    name: { type: String, required: true, trim: true, maxlength: 150 },
    slug: slugField,
    categoryId: { type: objectId, ref: "BusinessCategory", required: true },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    ownerName: { type: String, trim: true, maxlength: 120 },
    address: { type: String, trim: true, maxlength: 300, default: "" },
    area: { type: String, trim: true, maxlength: 120, default: "" },
    gaon: { type: String, enum: [...AREA_SLUGS, ""], default: "" },
    phone: phoneField,
    whatsapp: phoneField,
    openingHours: { type: String, trim: true, maxlength: 200, default: "" },
    mapsUrl: httpsUrl(),
    images: { type: [imageSchema], default: [], validate: { validator: (v: unknown[]) => v.length <= 10, message: "At most 10 images" } },
    status: statusField,
    isFeatured: { type: Boolean, default: false },
    publishedAt: { type: Date },
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, slug: 1 }, { unique: true });
schema.index({ villageId: 1, status: 1, isFeatured: -1, createdAt: -1 });
schema.index({ villageId: 1, status: 1, categoryId: 1, createdAt: -1 });
// Mongo text search has no Marathi stemmer, so "none" does plain word matching.
schema.index({ name: "text", description: "text", area: "text" }, { default_language: "none", language_override: "textLanguage", name: "business_text" });

export const Business = defineModel("Business", schema);
