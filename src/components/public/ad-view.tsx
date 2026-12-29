import { MediaImage } from "@/components/shared/media-image";
import { isSafeAdLink } from "@/lib/validations/advertisement";
import type { PublicAdDTO } from "@/types/advertisement";

type Props = {
  ad: PublicAdDTO;
  /** Only for an advertisement that is the first big thing on the page (the homepage banner). Everything else loads lazily. */
  priority?: boolean;
  /** "wide" is a full-width banner, "box" a sidebar box. */
  shape?: "wide" | "box";
};

/**
 * One advertisement. The box keeps the picture's own proportions, so the page does not jump when it loads.
 * The link is checked again here, and is marked as paid ("sponsored") so search engines do not treat it as an endorsement.
 */
export function AdView({ ad, priority = false, shape = "wide" }: Props) {
  const { image } = ad;
  const label = ad.businessName || ad.advertiserName;
  const picture = (
    <div className="relative w-full overflow-hidden rounded-md bg-forest-50" style={{ aspectRatio: `${image.width} / ${image.height}` }}>
      <MediaImage src={shape === "wide" ? image.url : image.thumbUrl} alt={`जाहिरात: ${label}`} sizes={shape === "wide" ? "(min-width: 1280px) 1216px, 100vw" : "320px"} priority={priority} />
    </div>
  );
  const link = isSafeAdLink(ad.linkUrl) ? ad.linkUrl : "";
  return (
    <aside aria-label="जाहिरात" data-ad-placement={ad.placement}>
      <p className="mb-1 text-xs text-ink-soft">जाहिरात</p>
      {link ? (
        <a href={link} target="_blank" rel="sponsored noopener noreferrer" className="block">{picture}</a>
      ) : (
        picture
      )}
    </aside>
  );
}
