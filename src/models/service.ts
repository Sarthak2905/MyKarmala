import { Schema } from "mongoose";
import { SERVICE_CATEGORY_SLUGS, AREA_SLUGS } from "@/lib/constants";
import { defineModel, imageSchema, phoneField, slugField, statusField, objectId, villageField } from "./_shared";

const schema = new Schema(
  {
    villageId: villageField,
    providerName: { type: String, required: true, trim: true, maxlength: 150 },
    slug: slugField,
    category: { type: String, enum: SERVICE_CATEGORY_SLUGS, required: true },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    phone: phoneField,
    whatsapp: phoneField,
    address: { type: String, trim: true, maxlength: 300, default: "" },
    gaon: { type: String, enum: [...AREA_SLUGS, ""], default: "" },
    serviceAreas: { type: [{ type: String, trim: true, maxlength: 80 }], default: [], validate: { validator: (v: string[]) => v.length <= 20, message: "At most 20 service areas" } },
    images: { type: [imageSchema], default: [], validate: { validator: (v: unknown[]) => v.length <= 10, message: "At most 10 images" } },
    status: statusField,
    publishedAt: { type: Date },
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, slug: 1 }, { unique: true });
schema.index({ villageId: 1, status: 1, category: 1, createdAt: -1 });
schema.index({ providerName: "text", description: "text" }, { default_language: "none", language_override: "textLanguage", name: "service_text" });

export const Service = defineModel("Service", schema);
