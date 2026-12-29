import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { ContactCard } from "@/components/public/contact-card";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { listingPrice } from "@/lib/classified-display";
import { placeText } from "@/lib/constants";
import { rupee } from "@/lib/format";
import { first } from "@/lib/validations/common";
import { parseGaonParam } from "@/lib/validations/gaon";
import { searchAll } from "@/server/public-search";

export const metadata: Metadata = { title: "शोधा", robots: { index: false, follow: true } };
// Search depends on the address, so it is rendered per request.
export const dynamic = "force-dynamic";

type Row = { key: string; href: string; title: string; meta: string };

function Block({ title, rows, more }: { title: string; rows: Row[]; more?: string }) {
  if (rows.length === 0) return null;
  return (
    <section aria-label={title} className="mt-8">
      <div className="flex items-end justify-between border-b-2 border-forest-800 pb-1">
        <h2 className="text-xl font-bold text-forest-900">{title}</h2>
        {more && <Link href={more} className="text-sm font-medium text-forest-700 hover:underline">सर्व पहा</Link>}
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.key} className="py-3">
            <Link href={r.href} className="font-bold text-forest-900 hover:underline">{r.title}</Link>
            {r.meta && <p className="text-sm text-ink-soft">{r.meta}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

const join = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join(" · ");

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const gaon = parseGaonParam(first(params.gaon));
  const result = await searchAll(first(params.q), gaon || undefined);
  const q = result?.q ?? "";
  const href = (g: string | undefined) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (g) sp.set("gaon", g);
    return `/search?${sp.toString()}`;
  };
  const total = result ? result.rentals.length + result.market.length + result.farm.length + result.businesses.length + result.services.length + result.contacts.length + result.news.length : 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">शोधा</h1>
      <form action="/search" method="get" role="search" className="mt-6 flex gap-3">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
          <input name="q" defaultValue={q} maxLength={50} placeholder="घर, जागा, गाडी, दुकान शोधा" aria-label="शोधा" className="h-12 w-full rounded-lg border border-line pl-9 pr-3 outline-none focus:border-forest-500" />
        </div>
        {gaon && <input type="hidden" name="gaon" value={gaon} />}
        <button type="submit" className="h-12 rounded-lg bg-forest-800 px-6 text-sm font-medium text-white hover:bg-forest-700">शोधा</button>
      </form>
      <GaonFilter current={gaon || undefined} hrefFor={href} />

      {!result ? (
        <p className="mt-10 text-center text-ink-soft">काय शोधायचे ते वर लिहा. उदाहरण: 2BHK, ट्रॅक्टर, मेडिकल.</p>
      ) : (
        <>
          {result.failed.length > 0 && <p role="alert" className="mt-6 rounded-md border border-line bg-forest-50 p-3 text-sm text-ink-soft">काही विभागांतील माहिती सध्या दाखवता येत नाही, म्हणून निकाल अपूर्ण असू शकतात.</p>}
          {total === 0 && result.failed.length === 0 && <p className="mt-10 text-center font-medium text-ink">“{q}” साठी काहीही सापडले नाही. दुसरा शब्द वापरून पहा.</p>}
          <Block title="भाड्याने" more={`/rentals?q=${encodeURIComponent(q)}`} rows={result.rentals.map((r) => ({ key: r.id, href: `/rentals/${r.slug}`, title: r.title, meta: join(r.typeLabel, placeText(r.gaon, r.area), rupee(r.amount)) }))} />
          <Block title="खरेदी-विक्री" more={`/market?q=${encodeURIComponent(q)}`} rows={result.market.map((c) => ({ key: c.id, href: `/market/${c.slug}`, title: c.title, meta: join(c.categoryLabel, placeText(c.gaon, c.locality), listingPrice(c, false)) }))} />
          <Block title="शेती विभाग" more={`/agriculture?q=${encodeURIComponent(q)}`} rows={result.farm.map((c) => ({ key: c.id, href: `/market/${c.slug}`, title: c.title, meta: join(c.categoryLabel, placeText(c.gaon, c.locality), listingPrice(c, false)) }))} />
          <Block title="दुकानदार" more={`/businesses?q=${encodeURIComponent(q)}`} rows={result.businesses.map((b) => ({ key: b.id, href: `/businesses/${b.slug}`, title: b.name, meta: join(b.categoryName, placeText(b.gaon, b.area)) }))} />
          <Block title="सेवा" more={`/services?q=${encodeURIComponent(q)}`} rows={result.services.map((s) => ({ key: s.id, href: `/services/${s.slug}`, title: s.providerName, meta: join(s.categoryLabel, placeText(s.gaon, s.address)) }))} />
          {result.contacts.length > 0 && (
            <section aria-label="महत्त्वाचे संपर्क" className="mt-8">
              <div className="flex items-end justify-between border-b-2 border-forest-800 pb-1">
                <h2 className="text-xl font-bold text-forest-900">महत्त्वाचे संपर्क</h2>
                <Link href="/directory" className="text-sm font-medium text-forest-700 hover:underline">सर्व पहा</Link>
              </div>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">{result.contacts.map((c) => <ContactCard key={c.id} c={c} compact />)}</ul>
            </section>
          )}
          <Block title="बातम्या आणि लेख" more={`/news?q=${encodeURIComponent(q)}`} rows={result.news.map((n) => ({ key: n.id, href: `/news/${n.slug}`, title: n.title, meta: n.category }))} />
        </>
      )}
    </div>
  );
}
