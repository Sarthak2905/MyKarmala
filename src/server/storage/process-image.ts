import "server-only";
import sharp, { type Metadata } from "sharp";
import { LARGE_SIDE, MAX_INPUT_PIXELS, MIN_IMAGE_SIDE, THUMB_SIDE } from "@/lib/images";
import { ValidationError } from "@/server/errors";

export type ProcessedImage = { lg: Buffer; sm: Buffer; width: number; height: number };

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
const reject = (message: string) => new ValidationError({ file: message });

/**
 * Turns an uploaded file into the two WebP files we store.
 * The real file type is read from the bytes (never from the name or the browser's content type), animated images are refused,
 * EXIF data (including GPS location) is dropped, and the picture is re-encoded, so nothing hidden inside the original is ever served.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const open = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" });

  let meta: Metadata;
  try {
    meta = await open().metadata();
  } catch {
    throw reject("This file is not a picture we can use. Upload a JPG, PNG or WebP photo.");
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw reject("Only JPG, PNG and WebP pictures are accepted.");
  if ((meta.pages ?? 1) > 1) throw reject("Animated pictures are not accepted. Upload a still photo.");
  if (!meta.width || !meta.height) throw reject("This file is not a picture we can use.");
  if (Math.min(meta.width, meta.height) < MIN_IMAGE_SIDE) throw reject(`The picture is too small. Use one that is at least ${MIN_IMAGE_SIDE} pixels on each side.`);

  try {
    const base = open().rotate().toColourspace("srgb"); // apply the camera's orientation, then drop the EXIF data
    const [lg, sm] = await Promise.all([
      base.clone().resize({ width: LARGE_SIDE, height: LARGE_SIDE, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true }),
      base.clone().resize({ width: THUMB_SIDE, height: THUMB_SIDE, fit: "inside", withoutEnlargement: true }).webp({ quality: 75 }).toBuffer(),
    ]);
    return { lg: lg.data, sm, width: lg.info.width, height: lg.info.height };
  } catch {
    throw reject("This picture could not be processed. Try a different file.");
  }
}
