import { Schema } from "mongoose";
import { ROLES, PERMISSIONS } from "@/lib/permissions";
import { defineModel, objectId } from "./_shared";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, unique: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    // Never returned by default. Only the login code asks for it with .select("+passwordHash").
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    // Extra permissions granted on top of the role (for example, letting one Editor manage rentals).
    extraPermissions: { type: [{ type: String, enum: PERMISSIONS }], default: [] },
    // null = all villages (Super Admin). Otherwise the user can only act inside this village.
    villageId: { type: objectId, ref: "Village", default: null },
    isActive: { type: Boolean, default: true, required: true },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date },
    mustChangePassword: { type: Boolean, default: false },
  },
  { timestamps: true },
);
userSchema.index({ villageId: 1, role: 1 });

export const User = defineModel("User", userSchema);
