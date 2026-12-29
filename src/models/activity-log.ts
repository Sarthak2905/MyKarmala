import { Schema } from "mongoose";
import { defineModel, objectId } from "./_shared";

const schema = new Schema(
  {
    villageId: { type: objectId, ref: "Village", default: null },
    actorId: { type: objectId, ref: "User" },
    actorName: { type: String, trim: true, maxlength: 120, default: "" },
    action: { type: String, required: true, trim: true, maxlength: 60 }, // e.g. "business.create", "auth.login_failed"
    entityType: { type: String, trim: true, maxlength: 40 },
    entityId: { type: String, trim: true, maxlength: 64 },
    summary: { type: String, trim: true, maxlength: 300, default: "" },
    ip: { type: String, trim: true, maxlength: 64 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ villageId: 1, createdAt: -1 });
schema.index({ actorId: 1, createdAt: -1 });
schema.index({ action: 1, createdAt: -1 });

export const ActivityLog = defineModel("ActivityLog", schema);
