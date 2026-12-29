import { Schema } from "mongoose";
import { defineModel, slugField } from "./_shared";

const villageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    nameEn: { type: String, trim: true, maxlength: 120 },
    slug: { ...slugField, unique: true },
    district: { type: String, required: true, trim: true, maxlength: 120 },
    state: { type: String, required: true, trim: true, maxlength: 120 },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

export const Village = defineModel("Village", villageSchema);
