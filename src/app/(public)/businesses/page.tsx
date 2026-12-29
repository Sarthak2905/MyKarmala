import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { FilterChips } from "@/components/shared/filter-chips";
import { Clock, MapPin, Search } from "lucide-react";
import { AdSlot } from "@/components/public/ad-slot";
import { ListingImage } from "@/components/shared/listing-image";
import { Pagination } from "@/components/shared/pagination";
import { summarize, toneFor } from "@/lib/business-display";
import { parsePublicBusinessQuery } from "@/lib/validations/business";
import { getBusinessListing } from "@/server/public-businesses";

export const metadata: Metadata = { title: "स्थानिक व्यवसाय", description: "गावातील दुकाने, सेवा आणि व्यवसायांची यादी." };
export const revalidate = 60;

type Search_ = Record<string, string | string[] | undefined>;

export default async function Page({ searchParams }: { searchParams: Promise<Search_> }) {
  const query = parsePublicBusinessQuery(await searchParams);
  let listing;
  try {
    listing = await getBusinessListing(query);
  } catch (error) {
    console.error("Business listing failed:", error instanceof Error ? error.name : "unknown");
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-forest-900">स्थानिक व्यवसाय</h1>
        <p role="alert" className="mt-3 text-ink-soft">माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.</p>
      </div>
    );
  }
  const { items, categories, meta } = listing;
  const filtered = Boolean(query.q || query.category || query.gaon);
  const withParams = (extra: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { q: query.q, gaon: query.gaon, sort: query.sort === "featured" ? undefined : query.sort, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `/businesses?${qs}` : "/businesses";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">स्थानिक व्यवसाय</h1>

      <form action="/businesses" method="get" role="search" className="mt-6 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input name="q" defaultValue={query.q ?? ""} maxLength={50} placeholder="व्यवसाय शोधा" aria-label="व्यवसाय शोधा" className="h-11 w-full rounded-lg border border-line pl-9 pr-3 outline-none focus:border-forest-500" />
        </div>
        {query.category && <input type="hidden" name="category" value={query.category} />}
        {query.gaon && <input type="hidden" name="gaon" value={query.gaon} />}
        <select name="sort" defaultValue={query.sort} aria-label="क्रम" className="h-11 rounded-lg border border-line px-3 text-sm">
          <option value="featured">निवडक प्रथम</option>
          <option value="newest">नवीन प्रथम</option>
          <option value="name">नावानुसार</option>
        </select>
        <button type="submit" className="h-11 rounded-lg bg-forest-800 px-5 text-sm font-medium text-white hover:bg-forest-700">शोधा</button>
      </form>

      <GaonFilter current={query.gaon} hrefFor={(g) => withParams({ gaon: g })} />

      {categories.length > 0 && (
        <FilterChips label="वर्ग" all={{ key: "all", label: "सर्व", href: withParams({ category: undefined }), active: !query.category }} items={categories.map((c) => ({ key: c.slug, label: c.name, href: withParams({ category: c.slug }), active: query.category === c.slug }))} />
      )}

      <div className="mt-6"><AdSlot placement="business_category" /></div>

      <p className="mt-6 text-sm text-ink-soft" aria-live="polite">{meta.total} व्यवसाय</p>

      {items.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center">
          <p className="font-medium text-ink">{filtered ? "कोणताही व्यवसाय सापडला नाही." : "अजून कोणतेही व्यवसाय जोडलेले नाहीत."}</p>
          {filtered && <Link href="/businesses" className="mt-4 inline-block rounded-md bg-forest-800 px-5 py-2 text-sm font-medium text-white hover:bg-forest-700">सर्व व्यवसाय पहा</Link>}
        </div>
      ) : (
        <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((b) => (
            <li key={b.id} className="group">
              <ListingImage image={b.images[0]} alt={b.name} tone={toneFor(b.slug)} className="aspect-[4/3] w-full rounded-md" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
              <p className="mt-3 text-xs font-semibold text-forest-600">{b.categoryName}{b.isFeatured && <span className="ml-2 rounded-full bg-saffron-soft px-2 py-0.5 text-ink">निवडक</span>}</p>
              <h2 className="text-lg font-bold text-forest-900 group-hover:underline"><Link href={`/businesses/${b.slug}`}>{b.name}</Link></h2>
              {b.description && <p className="mt-1 text-sm text-ink-soft">{summarize(b.description)}</p>}
              {placeText(b.gaon, b.area) && <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin size={14} aria-hidden="true" />{placeText(b.gaon, b.area)}</p>}
              {b.openingHours && <p className="flex items-center gap-1.5 text-sm text-ink-soft"><Clock size={14} aria-hidden="true" />{b.openingHours}</p>}
            </li>
          ))}
        </ul>
      )}

      <Pagination meta={meta} basePath="/businesses" params={{ q: query.q, gaon: query.gaon, category: query.category, sort: query.sort === "featured" ? undefined : query.sort }} />
    </div>
  );
}
