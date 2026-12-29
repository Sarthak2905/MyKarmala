import type { Metadata } from "next";
import Link from "next/link";
import { FilterChips } from "@/components/shared/filter-chips";
import { Search } from "lucide-react";
import { AdSlot } from "@/components/public/ad-slot";
import { ListingImage } from "@/components/shared/listing-image";
import { Pagination } from "@/components/shared/pagination";
import { toneFor } from "@/lib/business-display";
import { NEWS_CATEGORIES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { parsePublicNewsQuery } from "@/lib/validations/news";
import { getNewsListing } from "@/server/public-news";

export const metadata: Metadata = { title: "बातम्या", description: "जेऊर गावातील ताज्या बातम्या, सूचना आणि घडामोडी.", alternates: { canonical: "/news" } };
export const revalidate = 60;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = parsePublicNewsQuery(await searchParams);
  let listing;
  try {
    listing = await getNewsListing(query);
  } catch (error) {
    console.error("News listing failed:", error instanceof Error ? error.name : "unknown");
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-forest-900">बातम्या</h1>
        <p role="alert" className="mt-3 text-ink-soft">बातम्या सध्या दाखवता येत नाहीत. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.</p>
      </div>
    );
  }
  const { items, meta } = listing;
  const filtered = Boolean(query.q || query.category);
  const withParams = (category?: string) => {
    const sp = new URLSearchParams();
    if (query.q) sp.set("q", query.q);
    if (category) sp.set("category", category);
    const qs = sp.toString();
    return qs ? `/news?${qs}` : "/news";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">बातम्या</h1>

      <form action="/news" method="get" role="search" className="mt-6 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input name="q" defaultValue={query.q ?? ""} maxLength={50} placeholder="बातम्या शोधा" aria-label="बातम्या शोधा" className="h-11 w-full rounded-lg border border-line pl-9 pr-3 outline-none focus:border-forest-500" />
        </div>
        {query.category && <input type="hidden" name="category" value={query.category} />}
        <button type="submit" className="h-11 rounded-lg bg-forest-800 px-5 text-sm font-medium text-white hover:bg-forest-700">शोधा</button>
      </form>

      <FilterChips label="बातमीचा प्रकार" all={{ key: "all", label: "सर्व", href: withParams(), active: !query.category }} items={NEWS_CATEGORIES.map((c) => ({ key: c, label: c, href: withParams(c), active: query.category === c }))} />

      <div className="mt-6"><AdSlot placement="news_page" /></div>

      <p className="mt-6 text-sm text-ink-soft" aria-live="polite">{meta.total} बातम्या</p>

      {items.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center">
          <p className="font-medium text-ink">{filtered ? "कोणतीही बातमी सापडली नाही." : "अजून कोणत्याही बातम्या प्रसिद्ध झालेल्या नाहीत."}</p>
          {filtered && <Link href="/news" className="mt-4 inline-block rounded-md bg-forest-800 px-5 py-2 text-sm font-medium text-white hover:bg-forest-700">सर्व बातम्या पहा</Link>}
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {items.map((n, i) => (
            <li key={n.id} className="group flex gap-4 py-5">
              {/* Only the first row can be on screen when the page opens; the rest load as the reader scrolls. */}
              <ListingImage image={n.images[0]} alt={n.title} tone={toneFor(n.slug)} className="h-24 w-32 shrink-0 rounded-md sm:h-28 sm:w-44" sizes="(min-width: 640px) 176px, 128px" priority={i === 0 && meta.page === 1} />
              <div>
                <p className="text-xs font-semibold text-forest-600">{n.category}</p>
                <h2 className="text-lg font-bold leading-snug text-forest-900 group-hover:underline"><Link href={`/news/${n.slug}`}>{n.title}</Link></h2>
                {n.summary && <p className="mt-1 hidden text-ink-soft sm:block">{n.summary}</p>}
                <p className="mt-2 text-xs text-ink-soft">{n.authorName && <>{n.authorName} · </>}{n.publishedAt && <time dateTime={n.publishedAt}>{formatDate(n.publishedAt)}</time>}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination meta={meta} basePath="/news" params={{ q: query.q, category: query.category }} />
    </div>
  );
}
