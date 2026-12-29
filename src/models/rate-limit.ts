import { Schema } from "mongoose";
import { defineModel } from "./_shared";

/** Failed-attempt counters shared by every server instance. `keyHash` is a hash, so no emails or IPs are stored in clear. */
const schema = new Schema({
  keyHash: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 0 },
  resetAt: { type: Date, required: true },
});
schema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimit = defineModel("RateLimit", schema);
