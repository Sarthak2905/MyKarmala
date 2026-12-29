import type { ImageDTO } from "@/types/image";
import { MediaImage } from "./media-image";
import { PlaceholderImage } from "./placeholder-image";

type Props = {
  /** The first picture of the record, if it has one. */
  image?: ImageDTO;
  alt: string;
  tone?: number;
  className: string;
  sizes: string;
  /** "thumb" for cards (480 px), "full" for the detail page (1600 px). */
  variant?: "thumb" | "full";
  priority?: boolean;
};

/** Shows the uploaded picture when there is one, otherwise the same sample picture the site always had. Same size classes either way. */
export function ListingImage({ image, alt, tone = 0, className, sizes, variant = "thumb", priority }: Props) {
  const src = image ? (variant === "full" ? image.url : image.thumbUrl) : "";
  if (!src) return <PlaceholderImage tone={tone} className={className} />;
  return (
    <div className={`relative overflow-hidden bg-forest-50 ${className}`}>
      <MediaImage src={src} alt={alt} sizes={sizes} priority={priority} />
    </div>
  );
}
