import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { FilterChips } from "@/components/shared/filter-chips";
import { MapPin, Search } from "lucide-react";
import { ListingImage } from "@/components/shared/listing-image";
import { Pagination } from "@/components/shared/pagination";
import { toneFor } from "@/lib/business-display";
import { RENTAL_TYPES, VEHICLE_KINDS } from "@/lib/constants";
import { rupee } from "@/lib/format";
import { parsePublicRentalQuery } from "@/lib/validations/rental";
import { getRentalListing } from "@/server/public-rentals";

export const metadata: Metadata = { title: "भाड्यासाठी", description: "गावातील भाड्याची घरे, दुकाने आणि वाहने.", alternates: { canonical: "/rentals" } };
export const revalidate = 60;

const UNIT: Record<string, string> = { month: "महिना", day: "दिवस", trip: "फेरी" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = parsePublicRentalQuery(await searchParams);
  let listing;
  try {
    listing = await getRentalListing(query);
  } catch (error) {
    console.error("Rental listing failed:", error instanceof Error ? error.name : "unknown");
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-forest-900">भाड्यासाठी</h1>
        <p role="alert" className="mt-3 text-ink-soft">माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.</p>
      </div>
    );
  }
  const { items, meta } = listing;
  const filtered = Boolean(query.q || query.type || query.gaon);
  const showAll = query.availability === "all";
  const withParams = (extra: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { q: query.q, gaon: query.gaon, vehicle: query.vehicleKind, sort: query.sort === "newest" ? undefined : query.sort, show: showAll ? "all" : undefined, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `/rentals?${qs}` : "/rentals";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">भाड्यासाठी</h1>

      <form action="/rentals" method="get" role="search" className="mt-6 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input name="q" defaultValue={query.q ?? ""} maxLength={50} placeholder="शोधा" aria-label="शोधा" className="h-11 w-full rounded-lg border border-line pl-9 pr-3 outline-none focus:border-forest-500" />
        </div>
        {query.type && <input type="hidden" name="type" value={query.type} />}
        {query.gaon && <input type="hidden" name="gaon" value={query.gaon} />}
        {query.vehicleKind && <input type="hidden" name="vehicle" value={query.vehicleKind} />}
        {showAll && <input type="hidden" name="show" value="all" />}
        <select name="sort" defaultValue={query.sort} aria-label="क्रम" className="h-11 rounded-lg border border-line px-3 text-sm">
          <option value="newest">नवीन प्रथम</option>
          <option value="price_low">भाडे कमी ते जास्त</option>
          <option value="price_high">भाडे जास्त ते कमी</option>
        </select>
        <button type="submit" className="h-11 rounded-lg bg-forest-800 px-5 text-sm font-medium text-white hover:bg-forest-700">शोधा</button>
      </form>

      <GaonFilter current={query.gaon} hrefFor={(g) => withParams({ gaon: g })} />

      <FilterChips label="प्रकार" all={{ key: "all", label: "सर्व", href: withParams({ type: undefined }), active: !query.type }} items={RENTAL_TYPES.map((t) => ({ key: t.slug, label: t.label, href: withParams({ type: t.slug }), active: query.type === t.slug }))} />

      {query.type === "vehicle" && (
        <FilterChips label="वाहन प्रकार" className="mt-3" all={{ key: "all", label: "सर्व वाहने", href: withParams({ type: "vehicle", vehicle: undefined }), active: !query.vehicleKind }} items={VEHICLE_KINDS.map((k) => ({ key: k.slug, label: k.label, href: withParams({ type: "vehicle", vehicle: k.slug }), active: query.vehicleKind === k.slug }))} />
      )}

      <p className="mt-6 flex flex-wrap items-center gap-3 text-sm text-ink-soft" aria-live="polite">
        <span>{meta.total} {showAll ? "नोंदी" : "उपलब्ध"}</span>
        <Link href={withParams({ show: showAll ? undefined : "all" })} className="text-forest-800 underline">{showAll ? "फक्त उपलब्ध दाखवा" : "भाड्याने दिलेले देखील दाखवा"}</Link>
      </p>

      {items.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center">
          <p className="font-medium text-ink">{filtered ? "कोणतीही नोंद सापडली नाही." : "सध्या भाड्यासाठी कोणतीही मालमत्ता उपलब्ध नाही."}</p>
          {(filtered || !showAll) && <Link href={filtered ? "/rentals" : withParams({ show: "all" })} className="mt-4 inline-block rounded-md bg-forest-800 px-5 py-2 text-sm font-medium text-white hover:bg-forest-700">{filtered ? "सर्व पहा" : "भाड्याने दिलेले पहा"}</Link>}
        </div>
      ) : (
        <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((r, i) => (
            <li key={r.id} className={`group ${r.availability === "rented" ? "opacity-70" : ""}`}>
              <div className="relative">
                <ListingImage image={r.images[0]} alt={r.title} tone={toneFor(r.slug)} className="aspect-[16/10] w-full rounded-md" sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 100vw" priority={i === 0 && meta.page === 1} />
                {r.availability === "rented" && <span className="absolute left-2 top-2 rounded bg-ink px-2 py-0.5 text-xs font-medium text-white">भाड्याने दिले</span>}
              </div>
              <p className="mt-3 text-xs font-semibold text-forest-600">{r.typeLabel}</p>
              <h2 className="text-lg font-bold text-forest-900 group-hover:underline"><Link href={`/rentals/${r.slug}`}>{r.title}</Link></h2>
              {placeText(r.gaon, r.area) && <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin size={14} aria-hidden="true" />{placeText(r.gaon, r.area)}</p>}
              <p className="mt-1 text-lg font-bold text-forest-900">{rupee(r.amount)} <span className="text-sm font-normal text-ink-soft">/ {UNIT[r.unit] ?? r.unit}</span></p>
            </li>
          ))}
        </ul>
      )}

      <Pagination meta={meta} basePath="/rentals" params={{ q: query.q, gaon: query.gaon, type: query.type, vehicle: query.vehicleKind, sort: query.sort === "newest" ? undefined : query.sort, show: showAll ? "all" : undefined }} />
    </div>
  );
}
