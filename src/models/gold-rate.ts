import { Schema } from "mongoose";
import { defineModel, objectId, villageField } from "./_shared";

const rate = { type: Number, required: true, min: 1, max: 100_000_000 } as const;

/** One document per manual update. The newest `effectiveAt` is the current rate; older ones are the history. */
const schema = new Schema(
  {
    villageId: villageField,
    gold24: rate, // ₹ per 10 g, 24 karat
    gold22: rate, // ₹ per 10 g, 22 karat
    silverPerKg: rate, // ₹ per kg
    effectiveAt: { type: Date, required: true, default: Date.now },
    note: { type: String, trim: true, maxlength: 300 },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, effectiveAt: -1 });

export const GoldRate = defineModel("GoldRate", schema);
