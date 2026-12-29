import Link from "next/link";
import { ListingImage } from "@/components/shared/listing-image";
import { SectionHeading } from "@/components/shared/section";
import { toneFor } from "@/lib/business-display";
import { formatDate } from "@/lib/format";
import type { NewsDTO } from "@/types/news";

/** More stories below the lead. Not shown at all when there is nothing beyond the lead block. */
export function NewsList({ items }: { items: NewsDTO[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-label="ताज्या बातम्या">
      <SectionHeading title="ताज्या बातम्या" href="/news" />
      <ul className="divide-y divide-line">
        {items.map((n) => (
          <li key={n.id} className="group flex gap-4 py-5 first:pt-0">
            <ListingImage image={n.images[0]} alt={n.title} tone={toneFor(n.slug)} className="h-24 w-32 shrink-0 rounded-md sm:h-28 sm:w-44" sizes="(min-width: 640px) 176px, 128px" />
            <div>
              <p className="text-xs font-semibold text-forest-600">{n.category}</p>
              <h3 className="text-lg font-bold leading-snug text-forest-900 group-hover:underline"><Link href={`/news/${n.slug}`}>{n.title}</Link></h3>
              {n.summary && <p className="mt-1 hidden text-ink-soft sm:block">{n.summary}</p>}
              <p className="mt-2 text-xs text-ink-soft">{n.authorName && <>{n.authorName} · </>}{n.publishedAt && <time dateTime={n.publishedAt}>{formatDate(n.publishedAt)}</time>}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
