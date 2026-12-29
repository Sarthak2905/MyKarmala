import { Schema } from "mongoose";
import { AD_PLACEMENTS, AD_STATUSES, PAYMENT_STATUSES } from "@/lib/constants";
import { defineModel, httpsUrl, imageSchema, objectId, phoneField, villageField } from "./_shared";

const paymentSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 1, max: 100_000_000 },
    paidAt: { type: Date, required: true, default: Date.now },
    method: { type: String, enum: ["cash", "upi", "bank", "other"], default: "cash" },
    note: { type: String, trim: true, maxlength: 300 },
    recordedBy: { type: objectId, ref: "User" },
  },
  { _id: true },
);

const schema = new Schema(
  {
    villageId: villageField,
    advertiserName: { type: String, required: true, trim: true, maxlength: 150 },
    businessName: { type: String, trim: true, maxlength: 150, default: "" },
    // At most one banner picture (an array so it uses the same upload code as every other module).
    images: { type: [imageSchema], default: [], validate: { validator: (v: unknown[]) => v.length <= 1, message: "An advertisement has at most one banner" } },
    linkUrl: httpsUrl(),
    placement: { type: String, enum: AD_PLACEMENTS, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0, max: 100_000_000 },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "unpaid", required: true },
    payments: { type: [paymentSchema], default: [] },
    status: { type: String, enum: AD_STATUSES, default: "draft", required: true },
    contactNumber: phoneField,
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.path("endDate").validate(function (this: { startDate?: Date }, v: Date) {
  return !this.startDate || v >= this.startDate;
}, "End date must not be before start date");
// Public queries: active ads for a placement whose window includes "now".
schema.index({ villageId: 1, status: 1, placement: 1, startDate: 1, endDate: 1 });
schema.index({ villageId: 1, paymentStatus: 1 });
schema.index({ villageId: 1, endDate: 1 });

export const Advertisement = defineModel("Advertisement", schema);
