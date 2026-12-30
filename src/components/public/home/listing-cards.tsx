import Link from "next/link";
import { Clock, MapPin } from "lucide-react";
import { ListingImage } from "@/components/shared/listing-image";
import { SectionHeading } from "@/components/shared/section";
import { isRecent, timeAgoMr } from "@/lib/format";
import type { NewListing } from "@/server/public-home";

const NEW_FOR_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * "नवीन जाहिराती": a row of cards you swipe sideways on a phone (a grid on a computer).
 * Not shown at all when nothing has been added in admin.
 */
export function ListingCards({ title, href, items }: { title: string; href: string; items: NewListing[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title}>
      <SectionHeading title={title} href={href} />
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:px-0 xl:grid-cols-4 no-scrollbar">
        {items.map((l) => {
          const isNew = isRecent(l.when, NEW_FOR_MS);
          const badge = (
            <span className={`rounded-md px-2 py-0.5 text-xs font-bold text-white ${isNew ? "bg-leaf-600" : "bg-forest-900/80"}`}>{isNew ? "नवीन" : l.tag}</span>
          );
          return (
            <li key={l.id} className="relative w-64 shrink-0 snap-start overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-shadow focus-within:shadow-lift hover:shadow-lift lg:w-auto">
              {l.image ? (
                <div className="relative">
                  <ListingImage image={l.image} alt={l.title} className="aspect-16/10 w-full" sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, 256px" />
                  <span className="absolute left-2 top-2">{badge}</span>
                </div>
              ) : (
                <div className="px-3 pt-3">{badge}</div>
              )}
              <div className="p-3">
                <h3 className="line-clamp-2 text-base font-bold leading-snug text-forest-900">
                  <Link href={l.href} className="after:absolute after:inset-0 hover:underline">{l.title}</Link>
                </h3>
                {l.place && <p className="mt-1 flex items-center gap-1 text-sm text-ink-soft"><MapPin size={14} aria-hidden="true" className="shrink-0" /><span className="truncate">{l.place}</span></p>}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-lg font-bold text-leaf-600">{l.price}</p>
                  <p className="flex shrink-0 items-center gap-1 text-xs text-ink-soft"><Clock size={13} aria-hidden="true" />{timeAgoMr(l.when)}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}