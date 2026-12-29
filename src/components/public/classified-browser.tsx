import { placeText } from "@/lib/constants";
import Link from "next/link";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { FilterChips } from "@/components/shared/filter-chips";
import { MapPin, Search } from "lucide-react";
import { ListingImage } from "@/components/shared/listing-image";
import { Pagination } from "@/components/shared/pagination";
import { toneFor } from "@/lib/business-display";
import { listingPrice } from "@/lib/classified-display";
import { parsePublicClassifiedQuery } from "@/lib/validations/classified";
import type { PublicClassifiedQuery } from "@/lib/validations/classified";
import { getClassifiedListing } from "@/server/public-classifieds";

type Category = { slug: string; label: string };
type Props = {
  /** "market" or "farm": decides which categories this page lists. */
  group: "market" | "farm";
  basePath: string;
  title: string;
  categories: readonly Category[];
  emptyText: string;
  searchParams: Record<string, string | string[] | undefined>;
};

export async function ClassifiedBrowser({ group, basePath, title, categories, emptyText, searchParams }: Props) {
  const parsed: PublicClassifiedQuery = parsePublicClassifiedQuery(searchParams);
  // A category from the other group in the address bar is ignored, so each page lists only its own kind.
  const query: PublicClassifiedQuery = { ...parsed, group, category: categories.some((x) => x.slug === parsed.category) ? parsed.category : undefined };
  let listing;
  try {
    listing = await getClassifiedListing(query);
  } catch (error) {
    console.error("Classified listing failed:", error instanceof Error ? error.name : "unknown");
  }
  const showAll = query.state === "all";
  const filtered = Boolean(query.q || query.category || query.gaon);
  const href = (extra: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { q: query.q, gaon: query.gaon, category: query.category, sort: query.sort === "newest" ? undefined : query.sort, show: showAll ? "all" : undefined, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">{title}</h1>

      <form action={basePath} method="get" role="search" className="mt-6 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input name="q" defaultValue={query.q ?? ""} maxLength={50} placeholder="शोधा" aria-label="शोधा" className="h-11 w-full rounded-lg border border-line pl-9 pr-3 outline-none focus:border-forest-500" />
        </div>
        {query.category && <input type="hidden" name="category" value={query.category} />}
        {query.gaon && <input type="hidden" name="gaon" value={query.gaon} />}
        {showAll && <input type="hidden" name="show" value="all" />}
        <select name="sort" defaultValue={query.sort} aria-label="क्रम" className="h-11 rounded-lg border border-line px-3 text-sm">
          <option value="newest">नवीन प्रथम</option>
          <option value="price_low">किंमत कमी ते जास्त</option>
          <option value="price_high">किंमत जास्त ते कमी</option>
        </select>
        <button type="submit" className="h-11 rounded-lg bg-forest-800 px-5 text-sm font-medium text-white hover:bg-forest-700">शोधा</button>
      </form>

      <GaonFilter current={query.gaon} hrefFor={(g) => href({ gaon: g })} />

      <FilterChips label="प्रकार" all={{ key: "all", label: "सर्व", href: href({ category: undefined }), active: !query.category }} items={categories.map((c) => ({ key: c.slug, label: c.label, href: href({ category: c.slug }), active: query.category === c.slug }))} />

      {!listing ? (
        <p role="alert" className="mt-10 text-center text-ink-soft">माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.</p>
      ) : (
        <>
          <p className="mt-6 flex flex-wrap items-center gap-3 text-sm text-ink-soft" aria-live="polite">
            <span>{listing.meta.total} {showAll ? "नोंदी" : "उपलब्ध"}</span>
            <Link href={href({ show: showAll ? undefined : "all" })} className="text-forest-800 underline">{showAll ? "फक्त उपलब्ध दाखवा" : "विकलेले देखील दाखवा"}</Link>
          </p>
          {listing.items.length === 0 ? (
            <div className="mt-4 rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center">
              <p className="font-medium text-ink">{filtered ? "कोणतीही नोंद सापडली नाही." : emptyText}</p>
              {filtered && <Link href={basePath} className="mt-4 inline-block rounded-md bg-forest-800 px-5 py-2 text-sm font-medium text-white hover:bg-forest-700">सर्व पहा</Link>}
            </div>
          ) : (
            <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {listing.items.map((c, i) => (
                <li key={c.id} className={`group ${c.saleState === "sold" ? "opacity-70" : ""}`}>
                  <div className="relative">
                    <ListingImage image={c.images[0]} alt={c.title} tone={toneFor(c.slug)} className="aspect-[16/10] w-full rounded-md" sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 100vw" priority={i === 0 && listing.meta.page === 1} />
                    {c.saleState === "sold" && <span className="absolute left-2 top-2 rounded bg-ink px-2 py-0.5 text-xs font-medium text-white">विकले गेले</span>}
                  </div>
                  <p className="mt-3 text-xs font-semibold text-forest-600">{c.categoryLabel}</p>
                  <h2 className="text-lg font-bold text-forest-900 group-hover:underline"><Link href={`/market/${c.slug}`}>{c.title}</Link></h2>
                  {placeText(c.gaon, c.locality) && <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin size={14} aria-hidden="true" />{placeText(c.gaon, c.locality)}</p>}
                  <p className="mt-1 text-lg font-bold text-forest-900">{listingPrice(c, false)}</p>
                </li>
              ))}
            </ul>
          )}
          <Pagination meta={listing.meta} basePath={basePath} params={{ q: query.q, gaon: query.gaon, category: query.category, sort: query.sort === "newest" ? undefined : query.sort, show: showAll ? "all" : undefined }} />
        </>
      )}
    </div>
  );
}
