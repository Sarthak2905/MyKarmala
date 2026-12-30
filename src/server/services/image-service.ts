import "server-only";
import { randomBytes } from "node:crypto";
import { consumeLimit } from "@/lib/auth/rate-limit";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { MAX_IMAGES_PER_ITEM, MAX_UPLOAD_BYTES, IMAGE_MODULES, imageFolderPrefix, isImageKeyFor, mediaUrl, variantKey, type ImageModule } from "@/lib/images";
import { userCan, type Permission } from "@/lib/permissions";
import type { ImageDTO, ImageRef } from "@/types/image";
import { ForbiddenError, ValidationError } from "@/server/errors";
import * as images from "@/server/repositories/image-repository";
import { getImageStorage, mediaBaseUrl } from "@/server/storage";
import { processImage } from "@/server/storage/process-image";
import { getDefaultVillage } from "@/server/village";

/**
 * Picture upload, attach and cleanup rules. The browser is never trusted:
 * who may upload, which village and module a key belongs to, what the file really is, and the picture size all come from here.
 */

const MODULE_PERMISSION: Record<ImageModule, Permission> = {
  businesses: "businesses:manage",
  services: "services:manage",
  news: "news:manage",
  rentals: "rentals:manage",
  advertisements: "advertisements:manage",
  health: "health:manage",
  classifieds: "classifieds:manage",
  slides: "slides:manage",
};
export const UPLOADS_PER_WINDOW = 60; // per person, per 15 minutes (the shared limiter's window)

async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}

function guard(actor: AuthUser, module: ImageModule) {
  if (!userCan(actor, MODULE_PERMISSION[module])) throw new ForbiddenError();
}

export class TooManyUploadsError extends Error {
  constructor() {
    super("Too many uploads. Please wait a few minutes and try again.");
    this.name = "TooManyUploadsError";
  }
}

/** Validates, re-encodes and stores one uploaded picture. Returns what the form needs to show and later save it. */
export async function uploadImage(actor: AuthUser, module: ImageModule, file: { bytes: Buffer }): Promise<ImageDTO> {
  guard(actor, module);
  const villageId = await villageOf(actor);
  if (file.bytes.length === 0) throw new ValidationError({ file: "Choose a picture to upload." });
  if (file.bytes.length > MAX_UPLOAD_BYTES) throw new ValidationError({ file: `The picture is too large. Use one under ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB.` });
  if (!(await consumeLimit(`upload:${actor.id}`, UPLOADS_PER_WINDOW))) throw new TooManyUploadsError();

  const processed = await processImage(file.bytes);
  const storage = getImageStorage();
  const key = `${imageFolderPrefix(villageId, module)}${randomBytes(16).toString("hex")}`;
  const metadata = { width: String(processed.width), height: String(processed.height) };
  try {
    await storage.put(variantKey(key, "lg"), processed.lg, { contentType: "image/webp", metadata });
    await storage.put(variantKey(key, "sm"), processed.sm, { contentType: "image/webp", metadata });
  } catch (error) {
    await storage.deleteMany([variantKey(key, "lg"), variantKey(key, "sm")]).catch(() => undefined); // do not leave half a picture behind
    throw error;
  }
  await logActivity({ action: "image.upload", actor, villageId, entityType: "Image", entityId: key.split("/")[2], summary: `Uploaded a picture for ${module}` });

  const base = mediaBaseUrl();
  return { key, width: processed.width, height: processed.height, url: mediaUrl(base, key, "lg"), thumbUrl: mediaUrl(base, key, "sm") };
}

const INVALID_IMAGE = "One of the pictures is not valid. Remove it and upload it again.";

/**
 * Decides which pictures a record keeps after a save.
 * - `submitted` undefined means "leave the pictures alone".
 * - A picture that is already on the record is kept as stored (the browser cannot change its size).
 * - A new picture must live in this village and module's folder, must not belong to another record, and must really exist in storage.
 *   Its size comes from what our server wrote when it was uploaded, not from what the browser says.
 * Returns the final list (cover first) and the keys that were dropped, to be deleted once the save has succeeded.
 */
export async function prepareImagesForSave(args: {
  villageId: string;
  module: ImageModule;
  recordId?: string;
  existing: readonly ImageRef[];
  submitted: readonly ImageRef[] | undefined;
}): Promise<{ images: ImageRef[]; removed: string[] }> {
  const { villageId, module, recordId, existing, submitted } = args;
  if (submitted === undefined) return { images: [...existing], removed: [] };

  const wanted = [...new Map(submitted.map((i) => [i.key, i])).values()]; // drop duplicates, keep the order
  if (wanted.length > MAX_IMAGES_PER_ITEM) throw new ValidationError({ images: `Add at most ${MAX_IMAGES_PER_ITEM} pictures.` });

  const have = new Map(existing.map((i) => [i.key, { key: i.key, width: i.width, height: i.height }]));
  const result: ImageRef[] = [];
  for (const item of wanted) {
    const kept = have.get(item.key);
    if (kept) {
      result.push(kept);
      continue;
    }
    if (!isImageKeyFor(item.key, villageId, module)) throw new ValidationError({ images: INVALID_IMAGE });
    if (await images.isImageKeyInUse(villageId, item.key, recordId ? { module, id: recordId } : undefined)) throw new ValidationError({ images: INVALID_IMAGE });
    const storage = getImageStorage();
    const [large, small] = await Promise.all([storage.head(variantKey(item.key, "lg")), storage.head(variantKey(item.key, "sm"))]);
    const width = Number(large?.metadata.width);
    const height = Number(large?.metadata.height);
    if (!large || !small || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new ValidationError({ images: INVALID_IMAGE });
    result.push({ key: item.key, width, height });
  }
  const kept = new Set(result.map((i) => i.key));
  return { images: result, removed: existing.filter((i) => !kept.has(i.key)).map((i) => i.key) };
}

/** Deletes both files of each picture. Never throws: a failed delete only leaves an orphan for the cleanup script, it must not undo a save. */
export async function discardImages(keys: readonly string[]): Promise<void> {
  if (keys.length === 0) return;
  try {
    await getImageStorage().deleteMany(keys.flatMap((k) => [variantKey(k, "lg"), variantKey(k, "sm")]));
  } catch (error) {
    console.error("Image cleanup failed:", error instanceof Error ? error.name : "unknown");
  }
}

// ---------- orphan cleanup (used by `npm run images:cleanup`) ----------

const baseKeyOf = (objectKey: string) => objectKey.replace(/\/(lg|sm)\.webp$/, "");

/** Pictures in the bucket that no record uses and that are older than `olderThanHours` (so a picture in an open form is never touched). */
export async function findOrphanImageKeys(villageId: string, opts: { olderThanHours?: number; now?: Date } = {}): Promise<string[]> {
  const cutoff = (opts.now ?? new Date()).getTime() - (opts.olderThanHours ?? 24) * 3_600_000;
  const referenced = await images.listReferencedImageKeys(villageId);
  const storage = getImageStorage();
  const newest = new Map<string, number>();
  for (const area of IMAGE_MODULES) {
    for (const o of await storage.list(imageFolderPrefix(villageId, area))) {
      const base = baseKeyOf(o.key);
      if (!isImageKeyFor(base, villageId, area)) continue; // not one of ours, leave it alone
      newest.set(base, Math.max(newest.get(base) ?? 0, o.lastModified.getTime()));
    }
  }
  return [...newest].filter(([key, modified]) => !referenced.has(key) && modified < cutoff).map(([key]) => key).sort();
}