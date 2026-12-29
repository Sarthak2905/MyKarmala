import { Schema } from "mongoose";
import { defineModel, imageSchema, objectId, slugField, statusField, villageField } from "./_shared";

const schema = new Schema(
  {
    villageId: villageField,
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: slugField,
    summary: { type: String, trim: true, maxlength: 500, default: "" },
    body: { type: String, trim: true, maxlength: 50000, default: "" },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    // Up to 10 pictures; the first is the cover (same shape as businesses, see src/lib/images.ts).
    images: { type: [imageSchema], default: [], validate: { validator: (v: unknown[]) => v.length <= 10, message: "At most 10 images" } },
    authorId: { type: objectId, ref: "User" },
    authorName: { type: String, trim: true, maxlength: 120, default: "" },
    status: statusField,
    isFeatured: { type: Boolean, default: false },
    createdBy: { type: objectId, ref: "User" },
    updatedBy: { type: objectId, ref: "User" },
    publishedAt: { type: Date },
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 170 },
  },
  { timestamps: true },
);
schema.index({ villageId: 1, slug: 1 }, { unique: true });
schema.index({ villageId: 1, status: 1, publishedAt: -1 });
schema.index({ villageId: 1, status: 1, category: 1, publishedAt: -1 });
schema.index({ villageId: 1, status: 1, isFeatured: -1, publishedAt: -1 });
schema.index({ title: "text", summary: "text" }, { default_language: "none", language_override: "textLanguage", name: "news_text" });

export const News = defineModel("News", schema);
