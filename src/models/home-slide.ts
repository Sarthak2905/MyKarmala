import { Schema } from "mongoose";
import { defineModel, imageSchema, objectId, statusField, villageField } from "./_shared";

/** One photo of the slider at the top of the home page. The headline written over the photos is fixed in the code; only the photos are managed in admin. */
const schema = new Schema(
  {
    villageId: villageField,
    /** Only a name for the admin list and the screen-reader description of the photo. */
    title: { type: String, trim: true, required: true, minlength: 2, maxlength: 80 },
    images: { type: [imageSchema], default: [], validate: { validator: (v: unknown[]) => v.length <= 1, message: "A slide has one photo" } },
    sortOrder: { type: Number, min: 0, max: 9999, default: 100 },
    status: statusField,
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, status: 1, sortOrder: 1 });

export const HomeSlide = defineModel("HomeSlide", schema);