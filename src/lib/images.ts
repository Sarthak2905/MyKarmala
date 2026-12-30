import { z } from "zod";
import type { ImageRef } from "@/types/image";

/**
 * Shared image rules. Pure (no Node or server imports) so the admin uploader in the browser uses the same limits as the server.
 *
 * Bucket layout, one folder per picture:
 *   <villageId>/<module>/<32 hex characters>/lg.webp   (up to 1600 px, for detail pages)
 *   <villageId>/<module>/<32 hex characters>/sm.webp   (up to 480 px, for cards and lists)
 * The database stores only the folder (`key`). File names are never taken from the visitor.
 */

/** Modules that can have uploaded pictures. The orphan cleaner only looks inside these folders, so add a module here only after its records are counted in image-repository. */
export const IMAGE_MODULES = ["businesses", "services", "news", "rentals", "advertisements", "health", "classifieds", "slides"] as const;
export type ImageModule = (typeof IMAGE_MODULES)[number];

export const MAX_IMAGES_PER_ITEM = 10;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel rejects request bodies over about 4.5 MB
export const MIN_IMAGE_SIDE = 100;
export const MAX_INPUT_PIXELS = 40_000_000;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const LARGE_SIDE = 1280;
export const THUMB_SIDE = 480;

export type ImageVariant = "lg" | "sm";

export const IMAGE_KEY_PATTERN = /^[a-f0-9]{24}\/[a-z-]{3,20}\/[a-f0-9]{32}$/;

export const isImageModule = (v: unknown): v is ImageModule => typeof v === "string" && (IMAGE_MODULES as readonly string[]).includes(v);

export const imageFolderPrefix = (villageId: string, module: ImageModule) => `${villageId}/${module}/`;
export const variantKey = (key: string, variant: ImageVariant) => `${key}/${variant}.webp`;

/** True only for a well-formed key that belongs to this village and module. */
export function isImageKeyFor(key: string, villageId: string, module: ImageModule): boolean {
  return IMAGE_KEY_PATTERN.test(key) && key.startsWith(imageFolderPrefix(villageId, module));
}

/** Public address of one variant. Returns "" when no media address is configured, so pages fall back to the sample picture. */
export function mediaUrl(baseUrl: string, key: string, variant: ImageVariant): string {
  if (!baseUrl || !IMAGE_KEY_PATTERN.test(key)) return "";
  return `${baseUrl.replace(/\/+$/, "")}/${variantKey(key, variant)}`;
}

export const imageRefSchema = z.object({
  key: z.string().regex(IMAGE_KEY_PATTERN, "Invalid image."),
  width: z.number().int().min(1).max(10_000),
  height: z.number().int().min(1).max(10_000),
});

export const imageRefsSchema = z
  .array(imageRefSchema, { error: "The pictures could not be read. Reload the page and try again." })
  .max(MAX_IMAGES_PER_ITEM, `Add at most ${MAX_IMAGES_PER_ITEM} pictures.`);

/**
 * Reads the hidden `images` field of an admin form (JSON written by the uploader).
 * A missing field returns undefined, which means "leave the pictures as they are".
 * Anything that is not valid JSON returns a marker that the schema rejects.
 */
export function imagesFromForm(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string") return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return "invalid";
  }
}

export function sameImageKeys(a: readonly ImageRef[], b: readonly ImageRef[]): boolean {
  return a.length === b.length && a.every((x, i) => x.key === b[i].key);
}