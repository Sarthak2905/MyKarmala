import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { FilterChips } from "@/components/shared/filter-chips";
import { MapPin, Search } from "lucide-react";
import { MediaImage } from "@/components/shared/media-image";
import { Pagination } from "@/components/shared/pagination";
import { SERVICE_CATEGORIES } from "@/lib/constants";
import { summarize } from "@/lib/business-display";
import { parsePublicServiceQuery } from "@/lib/validations/service";
import { getServiceListing } from "@/server/public-services";

export const metadata: Metadata = { title: "स्थानिक सेवा", description: "गावातील इलेक्ट्रिशियन, प्लंबर, सुतार आणि इतर सेवा देणाऱ्यांची यादी." };
export const revalidate = 60;

type Search_ = Record<string, string | string[] | undefined>;

export default async function Page({ searchParams }: { searchParams: Promise<Search_> }) {
  const query = parsePublicServiceQuery(await searchParams);
  let listing;
  try {
    listing = await getServiceListing(query);
  } catch (error) {
    console.error("Service listing failed:", error instanceof Error ? error.name : "unknown");
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-forest-900">स्थानिक सेवा</h1>
        <p role="alert" className="mt-3 text-ink-soft">माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.</p>
      </div>
    );
  }
  const { items, meta } = listing;
  const filtered = Boolean(query.q || query.category || query.gaon);
  const withParams = (extra: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { q: query.q, gaon: query.gaon, sort: query.sort === "newest" ? undefined : query.sort, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `/services?${qs}` : "/services";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">स्थानिक सेवा</h1>

      <form action="/services" method="get" role="search" className="mt-6 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input name="q" defaultValue={query.q ?? ""} maxLength={50} placeholder="सेवा शोधा" aria-label="सेवा शोधा" className="h-11 w-full rounded-lg border border-line pl-9 pr-3 outline-none focus:border-forest-500" />
        </div>
        {query.category && <input type="hidden" name="category" value={query.category} />}
        {query.gaon && <input type="hidden" name="gaon" value={query.gaon} />}
        <select name="sort" defaultValue={query.sort} aria-label="क्रम" className="h-11 rounded-lg border border-line px-3 text-sm">
          <option value="newest">नवीन प्रथम</option>
          <option value="name">नावानुसार</option>
        </select>
        <button type="submit" className="h-11 rounded-lg bg-forest-800 px-5 text-sm font-medium text-white hover:bg-forest-700">शोधा</button>
      </form>

      <GaonFilter current={query.gaon} hrefFor={(g) => withParams({ gaon: g })} />

      <FilterChips label="सेवेचा प्रकार" all={{ key: "all", label: "सर्व", href: withParams({ category: undefined }), active: !query.category }} items={SERVICE_CATEGORIES.map((c) => ({ key: c.slug, label: c.label, href: withParams({ category: c.slug }), active: query.category === c.slug }))} />

      <p className="mt-6 text-sm text-ink-soft" aria-live="polite">{meta.total} सेवा</p>

      {items.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center">
          <p className="font-medium text-ink">{filtered ? "कोणतीही सेवा सापडली नाही." : "अजून कोणत्याही सेवा जोडलेल्या नाहीत."}</p>
          {filtered && <Link href="/services" className="mt-4 inline-block rounded-md bg-forest-800 px-5 py-2 text-sm font-medium text-white hover:bg-forest-700">सर्व सेवा पहा</Link>}
        </div>
      ) : (
        <ul className="mt-4 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((s) => (
            <li key={s.id} className="flex gap-4 border-b border-line py-4">
              {s.images[0]?.thumbUrl && (
                <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-forest-50"><MediaImage src={s.images[0].thumbUrl} alt={s.providerName} sizes="64px" /></div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-forest-600">{s.categoryLabel}</p>
                <h2 className="text-lg font-bold text-forest-900"><Link href={`/services/${s.slug}`} className="hover:underline">{s.providerName}</Link></h2>
                {s.description && <p className="mt-1 text-sm text-ink-soft">{summarize(s.description)}</p>}
                {(s.gaon || s.serviceAreas.length > 0) && <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin size={14} aria-hidden="true" />{placeText(s.gaon, s.serviceAreas.join(", "))}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination meta={meta} basePath="/services" params={{ q: query.q, gaon: query.gaon, category: query.category, sort: query.sort === "newest" ? undefined : query.sort }} />
    </div>
  );
}
