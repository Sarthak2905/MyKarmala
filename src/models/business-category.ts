import { Schema } from "mongoose";
import { defineModel, slugField, villageField } from "./_shared";

const schema = new Schema(
  {
    villageId: villageField,
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: slugField,
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, slug: 1 }, { unique: true });
schema.index({ villageId: 1, isActive: 1, sortOrder: 1 });

export const BusinessCategory = defineModel("BusinessCategory", schema);
