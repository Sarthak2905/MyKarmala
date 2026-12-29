import type { ImageDTO } from "@/types/image";
import { MediaImage } from "./media-image";

const MIN_RATIO = 3 / 4;
const MAX_RATIO = 16 / 9;

/**
 * The main picture on a detail page. It shows the whole photo (never cropped), but the box has a small height limit
 * so a tall mobile photo does not push the title and contact details far down the page.
 */
export function DetailPicture({ image, alt, sizes, priority = true }: { image: ImageDTO; alt: string; sizes: string; priority?: boolean }) {
  const ratio = image.width > 0 && image.height > 0 ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, image.width / image.height)) : MAX_RATIO;
  return (
    <div className="relative max-h-60 w-full overflow-hidden rounded-md bg-forest-50 sm:max-h-72 lg:max-h-80" style={{ aspectRatio: String(ratio) }}>
      <MediaImage src={image.url} alt={alt} sizes={sizes} priority={priority} fit="contain" />
    </div>
  );
}