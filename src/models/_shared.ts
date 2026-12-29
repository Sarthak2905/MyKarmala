import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { SLUG_PATTERN, MAX_SLUG_LENGTH } from "@/lib/slug";
import { CONTENT_STATUSES } from "@/lib/constants";
import { IMAGE_KEY_PATTERN } from "@/lib/images";

/** Reuse a compiled model across hot reloads / warm invocations. */
export function defineModel<S extends Schema>(name: string, schema: S): Model<InferSchemaType<S>> {
  return ((models[name] as Model<InferSchemaType<S>> | undefined) ?? model(name, schema as Schema)) as Model<InferSchemaType<S>>;
}

export const objectId = Schema.Types.ObjectId;

/** Every village-scoped collection carries this. All queries must filter by it. */
export const villageField = { type: objectId, ref: "Village", required: true } as const;

export const slugField = {
  type: String,
  required: true,
  trim: true,
  lowercase: true,
  maxlength: MAX_SLUG_LENGTH,
  validate: { validator: (v: string) => SLUG_PATTERN.test(v), message: "Invalid slug" },
} as const;

export const statusField = { type: String, enum: CONTENT_STATUSES, default: "draft", required: true } as const;

// An empty string means "not set" (same as phoneField). Required fields are still caught by `required`.
const isHttps = (v: string) => {
  if (v === "") return true;
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};
export const httpsUrl = (maxlength = 2048) =>
  ({ type: String, trim: true, maxlength, validate: { validator: isHttps, message: "Must be an https URL" } }) as const;

export const phoneField = {
  type: String,
  trim: true,
  validate: { validator: (v: string) => v === "" || /^\+?\d{10,13}$/.test(v), message: "Invalid phone number" },
} as const;

/**
 * One uploaded picture. `key` is the folder of its two files in the Cloudflare R2 bucket (see src/lib/images.ts).
 * We store the key, not a URL, so the media domain can change later without touching any data.
 */
export const imageSchema = new Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 100, validate: { validator: (v: string) => IMAGE_KEY_PATTERN.test(v), message: "Invalid image key" } },
    width: { type: Number, required: true, min: 1, max: 10000 },
    height: { type: Number, required: true, min: 1, max: 10000 },
  },
  { _id: false },
);

export const timestampOptions = { timestamps: true } as const;
