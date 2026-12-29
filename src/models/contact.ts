import { Schema } from "mongoose";
import { AREA_SLUGS, CONTACT_CATEGORY_SLUGS } from "@/lib/constants";
import { defineModel, httpsUrl, objectId, statusField, villageField } from "./_shared";

/** Short numbers such as 108 are allowed here, unlike the 10-digit mobile rule used elsewhere. */
const contactNumber = { type: String, trim: true, default: "", validate: { validator: (v: string) => v === "" || /^\+?\d{3,13}$/.test(v), message: "Invalid phone number" } } as const;

/** An important public contact: tehsil office, police station, rural hospital, electricity office, bus depot, railway station. */
const schema = new Schema(
  {
    villageId: villageField,
    category: { type: String, enum: CONTACT_CATEGORY_SLUGS, required: true },
    name: { type: String, trim: true, required: true, minlength: 2, maxlength: 150 },
    phone: contactNumber,
    phone2: contactNumber,
    address: { type: String, trim: true, maxlength: 300, default: "" },
    gaon: { type: String, enum: [...AREA_SLUGS, ""], default: "" },
    mapsUrl: { ...httpsUrl(), default: "" },
    openingHours: { type: String, trim: true, maxlength: 200, default: "" },
    sortOrder: { type: Number, min: 0, max: 9999, default: 100 },
    status: statusField,
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, status: 1, category: 1, sortOrder: 1 });
schema.index({ villageId: 1, status: 1, gaon: 1 });

export const ImportantContact = defineModel("ImportantContact", schema);
