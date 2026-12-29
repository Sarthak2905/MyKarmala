import "server-only";
import { mediaUrl } from "@/lib/images";
import type { ImageDTO } from "@/types/image";
import { mediaBaseUrl } from "./index";

type StoredImage = { key?: string; width?: number; height?: number };

/** Database images -> what pages use. Entries without a key (old records from before R2) are skipped. */
export function toImageDTOs(images: readonly StoredImage[] | undefined): ImageDTO[] {
  const base = mediaBaseUrl();
  const out: ImageDTO[] = [];
  for (const i of images ?? []) {
    if (!i.key || !i.width || !i.height) continue;
    out.push({ key: i.key, width: i.width, height: i.height, url: mediaUrl(base, i.key, "lg"), thumbUrl: mediaUrl(base, i.key, "sm") });
  }
  return out;
}
