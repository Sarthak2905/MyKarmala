import Link from "next/link";
import { ListingImage } from "@/components/shared/listing-image";
import { toneFor } from "@/lib/business-display";
import { formatDate } from "@/lib/format";
import type { HomeNews } from "@/server/public-news";

/** The big story and three smaller ones. The lead picture is the biggest thing above the fold, so it loads first (unless an advertisement banner sits above it). */
export function LeadStory({ news, priority = true }: { news: HomeNews; priority?: boolean }) {
  const { lead, side, failed } = news;
  if (!lead) {
    return (
      <section aria-label="मुख्य बातमी" className="rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center">
        <h1 className="text-2xl font-bold text-forest-900 sm:text-3xl">जेऊर लोकल हब</h1>
        <p className="mt-3 text-ink-soft">{failed ? "बातम्या सध्या दाखवता येत नाहीत. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा." : "अजून कोणत्याही बातम्या प्रसिद्ध झालेल्या नाहीत."}</p>
      </section>
    );
  }
  return (
    <section aria-label="मुख्य बातमी" className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
      <article className="group">
        <Link href={`/news/${lead.slug}`} className="block">
          <ListingImage image={lead.images[0]} variant="full" alt={lead.title} tone={toneFor(lead.slug)} className="aspect-[16/9] w-full rounded-md" sizes="(min-width: 1024px) 60vw, 100vw" priority={priority} />
          <p className="mt-4 text-sm font-semibold text-forest-600">{lead.category}</p>
          <h1 className="mt-1 text-3xl font-bold leading-tight text-forest-900 group-hover:underline sm:text-4xl">{lead.title}</h1>
          {lead.summary && <p className="mt-3 text-lg leading-relaxed text-ink-soft">{lead.summary}</p>}
        </Link>
        <p className="mt-3 text-sm text-ink-soft">{lead.authorName && <>{lead.authorName} · </>}{lead.publishedAt && <time dateTime={lead.publishedAt}>{formatDate(lead.publishedAt)}</time>}</p>
      </article>

      {side.length > 0 && (
        <div className="divide-y divide-line border-t border-line lg:border-l lg:border-t-0 lg:pl-8">
          {side.map((n) => (
            <article key={n.id} className="group flex gap-4 py-5 first:pt-5 lg:first:pt-0">
              <ListingImage image={n.images[0]} alt={n.title} tone={toneFor(n.slug)} className="h-20 w-28 shrink-0 rounded-md" sizes="112px" />
              <div>
                <p className="text-xs font-semibold text-forest-600">{n.category}</p>
                <h2 className="text-base font-bold leading-snug text-forest-900 group-hover:underline"><Link href={`/news/${n.slug}`}>{n.title}</Link></h2>
                {n.publishedAt && <p className="mt-1 text-xs text-ink-soft"><time dateTime={n.publishedAt}>{formatDate(n.publishedAt)}</time></p>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
