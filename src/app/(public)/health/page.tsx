import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { FilterChips } from "@/components/shared/filter-chips";
import { Clock, MapPin, Phone, Search, Siren } from "lucide-react";
import { ListingImage } from "@/components/shared/listing-image";
import { Pagination } from "@/components/shared/pagination";
import { toneFor } from "@/lib/business-display";
import { DIAGNOSTIC_TESTS, GOVT_AMBULANCE_NUMBER, HEALTH_KINDS } from "@/lib/constants";
import { chargeLabel, testLabel } from "@/lib/health-display";
import { telUrl } from "@/lib/links";
import { parsePublicHealthQuery } from "@/lib/validations/health";
import { getHealthListing } from "@/server/public-health";

export const metadata: Metadata = { title: "आरोग्य", description: "गावातील दवाखाने, डॉक्टर, अँब्युलन्स, मेडिकल आणि तपासणी केंद्रे.", alternates: { canonical: "/health" } };
export const revalidate = 60;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = parsePublicHealthQuery(await searchParams);
  let listing;
  try {
    listing = await getHealthListing(query);
  } catch (error) {
    console.error("Health listing failed:", error instanceof Error ? error.name : "unknown");
  }
  const href = (extra: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: query.q, gaon: query.gaon, ...extra })) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `/health?${qs}` : "/health";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">आरोग्य</h1>

      <div role="region" aria-label="आपत्कालीन सेवा" className="mt-5 flex flex-wrap items-center gap-4 rounded-md border border-red-200 bg-red-50 p-4">
        <Siren size={28} className="text-red-700" aria-hidden="true" />
        <div className="grow">
          <p className="font-bold text-red-800">सरकारी अँब्युलन्स (मोफत): {GOVT_AMBULANCE_NUMBER}</p>
          <p className="text-sm text-red-900">आपत्कालीन स्थितीत प्रथम {GOVT_AMBULANCE_NUMBER} वर कॉल करा.</p>
        </div>
        <a href={`tel:${GOVT_AMBULANCE_NUMBER}`} className="inline-flex h-11 items-center gap-2 rounded-md bg-red-700 px-5 text-sm font-medium text-white hover:bg-red-800"><Phone size={16} aria-hidden="true" />{GOVT_AMBULANCE_NUMBER} वर कॉल करा</a>
      </div>

      <form action="/health" method="get" role="search" className="mt-6 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input name="q" defaultValue={query.q ?? ""} maxLength={50} placeholder="डॉक्टर, दवाखाना, मेडिकल शोधा" aria-label="शोधा" className="h-11 w-full rounded-lg border border-line pl-9 pr-3 outline-none focus:border-forest-500" />
        </div>
        {query.kind && !query.test && <input type="hidden" name="kind" value={query.kind} />}
        {query.gaon && <input type="hidden" name="gaon" value={query.gaon} />}
        {query.test && <input type="hidden" name="test" value={query.test} />}
        {query.scheme && <input type="hidden" name="scheme" value="1" />}
        <button type="submit" className="h-11 rounded-lg bg-forest-800 px-5 text-sm font-medium text-white hover:bg-forest-700">शोधा</button>
      </form>

      <GaonFilter current={query.gaon} hrefFor={(g) => href({ gaon: g })} />

      <FilterChips label="प्रकार" all={{ key: "all", label: "सर्व", href: href({}), active: !query.kind && !query.scheme }} items={[...HEALTH_KINDS.map((k) => ({ key: k.slug, label: k.label, href: href({ kind: k.slug }), active: query.kind === k.slug && !query.test && !query.scheme })), { key: "scheme", label: "शासकीय योजना हॉस्पिटल", href: href({ scheme: "1" }), active: Boolean(query.scheme) }]} preview={5} />
      <FilterChips label="तपासणी" className="mt-2" items={DIAGNOSTIC_TESTS.filter((t) => t.slug !== "other").map((t) => ({ key: t.slug, label: t.label, href: href({ test: t.slug }), active: query.test === t.slug }))} preview={3} />

      {!listing ? (
        <p role="alert" className="mt-10 text-center text-ink-soft">माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.</p>
      ) : listing.items.length === 0 ? (
        <div className="mt-8 rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center">
          <p className="font-medium text-ink">{query.q || query.kind || query.scheme ? "कोणतीही नोंद सापडली नाही." : "सध्या आरोग्य सेवांची माहिती उपलब्ध नाही."}</p>
          {(query.q || query.kind || query.scheme) && <Link href="/health" className="mt-4 inline-block rounded-md bg-forest-800 px-5 py-2 text-sm font-medium text-white hover:bg-forest-700">सर्व पहा</Link>}
        </div>
      ) : (
        <>
          <p className="mt-6 text-sm text-ink-soft" aria-live="polite">{listing.meta.total} नोंदी</p>
          <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {listing.items.map((h, i) => {
              const tel = telUrl(h.phone);
              return (
                <li key={h.id} className="group flex flex-col">
                  <ListingImage image={h.images[0]} alt={h.name} tone={toneFor(h.slug)} className="aspect-[16/10] w-full rounded-md" sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 100vw" priority={i === 0 && listing.meta.page === 1} />
                  <p className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-forest-600">
                    {h.kindLabel}
                    {h.open24x7 && <span className="inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 text-red-700"><Clock size={12} aria-hidden="true" />२४ तास</span>}
                  </p>
                  <h2 className="text-lg font-bold text-forest-900 group-hover:underline"><Link href={`/health/${h.slug}`}>{h.name}</Link></h2>
                  {(h.doctorName || h.specialization) && <p className="text-sm text-ink">{[h.doctorName && `डॉ. ${h.doctorName.replace(/^डॉ\.?\s*/, "")}`, h.specialization].filter(Boolean).join(" · ")}</p>}
                  {h.kind === "diagnostic" && h.tests.length > 0 && <p className="text-sm text-ink">{h.tests.map(testLabel).join(", ")}</p>}
                  {h.kind === "ambulance" && <p className="text-sm text-ink">{chargeLabel(h.chargeType, "")}</p>}
                  {placeText(h.gaon, h.address) && <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-soft"><MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />{placeText(h.gaon, h.address)}</p>}
                  {tel && <a href={tel} className="mt-3 inline-flex h-10 w-fit items-center gap-2 rounded-md border border-forest-800 px-4 text-sm font-medium text-forest-800 hover:bg-forest-50"><Phone size={14} aria-hidden="true" />{h.phone}</a>}
                </li>
              );
            })}
          </ul>
          <Pagination meta={listing.meta} basePath="/health" params={{ q: query.q, gaon: query.gaon, kind: query.kind, test: query.test, scheme: query.scheme ? "1" : undefined }} />
        </>
      )}
    </div>
  );
}
