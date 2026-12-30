import Link from "next/link";
import { Clock } from "lucide-react";
import { ListingImage } from "@/components/shared/listing-image";
import { SectionHeading } from "@/components/shared/section";
import { timeAgoMr } from "@/lib/format";
import { site } from "@/lib/site";
import type { HomeNews } from "@/server/public-news";

const SHOWN = 5;

/** "आजची न्यूज": the newest stories as a compact list, each with a small photo when it has one. Not shown at all when there are no stories. */
export function TodayNews({ news }: { news: HomeNews }) {
  const items = [news.lead, ...news.side, ...news.more].filter((n): n is NonNullable<typeof n> => Boolean(n)).slice(0, SHOWN);
  if (items.length === 0) return null;
  return (
    <section aria-label="आजची न्यूज">
      <SectionHeading title="आजची न्यूज" href="/news" hrefLabel="सर्व न्यूज" />
      <ul className="grid gap-3 lg:grid-cols-2">
        {items.map((n, i) => (
          <li key={n.id} className="relative flex gap-3 rounded-2xl border border-line bg-white p-2.5 shadow-sm transition-shadow focus-within:shadow-lift hover:shadow-lift">
            {n.images[0] && (
              <div className="relative h-20 w-28 shrink-0">
                <ListingImage image={n.images[0]} alt={n.title} className="h-full w-full rounded-lg" sizes="112px" />
                {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">ताजे</span>}
              </div>
            )}
            <div className="min-w-0 self-center">
              <h3 className="line-clamp-2 text-base font-bold leading-snug text-forest-900">
                <Link href={`/news/${n.slug}`} className="after:absolute after:inset-0 hover:underline">{n.title}</Link>
              </h3>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-soft">
                <Clock size={13} aria-hidden="true" />
                {n.authorName || `${site.nameMr} न्यूज`}
                {n.publishedAt && <><span aria-hidden="true">•</span><time dateTime={n.publishedAt}>{timeAgoMr(n.publishedAt)}</time></>}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}