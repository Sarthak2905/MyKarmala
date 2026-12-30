import type { ImageDTO } from "@/types/image";
import { MediaImage } from "./media-image";

type Props = {
  /** The first picture of the record, if it has one. */
  image?: ImageDTO;
  alt: string;
  /** Kept so existing pages still compile. Nothing is drawn without a picture, so it is not used any more. */
  tone?: number;
  className: string;
  sizes: string;
  /** "thumb" for cards (480 px), "full" for the detail page (1280 px). */
  variant?: "thumb" | "full";
  priority?: boolean;
};

/** Shows the uploaded picture. A record without a picture shows no picture box at all (no sample or demo image). */
export function ListingImage({ image, alt, className, sizes, variant = "thumb", priority }: Props) {
  const src = image ? (variant === "full" ? image.url : image.thumbUrl) : "";
  if (!src) return null;
  return (
    <div className={`relative overflow-hidden bg-forest-50 ${className}`}>
      <MediaImage src={src} alt={alt} sizes={sizes} priority={priority} />
    </div>
  );
}