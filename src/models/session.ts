import { Schema } from "mongoose";
import { defineModel, objectId } from "./_shared";

/** Server-side login session. Only the SHA-256 hash of the cookie token is stored, never the token itself. */
const schema = new Schema(
  {
    userId: { type: objectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true }, // idle expiry, slides forward while the user is active
    absoluteExpiresAt: { type: Date, required: true }, // hard limit, never extended
    lastSeenAt: { type: Date, required: true, default: Date.now },
    ip: { type: String, maxlength: 64 },
    userAgent: { type: String, maxlength: 200 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ userId: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // MongoDB removes expired sessions automatically

export const Session = defineModel("Session", schema);
