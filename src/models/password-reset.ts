import { Schema } from "mongoose";
import { defineModel, objectId } from "./_shared";

/** One-time password setup/reset link. Only the token hash is stored. */
const schema = new Schema(
  {
    userId: { type: objectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ userId: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordReset = defineModel("PasswordReset", schema);
