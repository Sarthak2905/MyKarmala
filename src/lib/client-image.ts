import { ACCEPTED_IMAGE_TYPES, LARGE_SIDE, MAX_UPLOAD_BYTES } from "@/lib/images";

/**
 * Browser-side helper: shrink a big phone photo before it is uploaded, so it stays under the 4 MB limit and uploads fast on mobile data.
 * It is only a convenience. The server re-checks and re-encodes everything, so if this fails or is skipped nothing breaks.
 */
export async function shrinkForUpload(file: File): Promise<File> {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) return file; // the server will give the proper message
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, LARGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    // Use the smaller file, but always the shrunk one when the original is too big to upload.
    if (!blob || (blob.size >= file.size && file.size <= MAX_UPLOAD_BYTES)) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}
