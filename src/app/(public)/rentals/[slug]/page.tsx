import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { MediaImage } from "@/components/shared/media-image";
import { summarize } from "@/lib/business-display";
import { rupee } from "@/lib/format";
import { rentalDetailRows, VEHICLE_HIRE_DISCLAIMER } from "@/lib/rental-display";
import { telUrl, whatsappUrl } from "@/lib/links";
import { jsonLdString, metaDescription } from "@/lib/seo";
import { isValidSlug, decodeSlug } from "@/lib/slug";
import { getRentalDetail } from "@/server/public-rentals";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };
const UNIT: Record<string, string> = { month: "महिना", day: "दिवस", trip: "फेरी" };

async function load(slug: string) {
  if (!isValidSlug(slug)) return null;
  return getRentalDetail(slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug).catch(() => null);
  if (!data) return { title: "नोंद सापडली नाही", robots: { index: false } };
  const { rental: r } = data;
  const description = metaDescription(r.description || `${r.typeLabel} ${r.area} - ${rupee(r.amount)} / ${UNIT[r.unit]}`);
  const cover = r.images[0]?.url;
  return { title: r.title, description, alternates: { canonical: `/rentals/${r.slug}` }, openGraph: { title: r.title, description, url: `/rentals/${r.slug}`, images: cover ? [{ url: cover }] : undefined } };
}

export default async function Page({ params }: Props) {
 const slug = decodeSlug((await params).slug);
  const data = await load(slug);
  if (!data) notFound();
  const { rental: r, related } = data;
  const tel = telUrl(r.phone);
  const wa = whatsappUrl(r.whatsapp, `नमस्कार, "${r.title}" याबद्दल माहिती हवी आहे.`);
  const pictures = r.images.filter((img) => img.url && img.thumbUrl);
  const detailRows = rentalDetailRows(r);
  const rented = r.availability === "rented";
  const btn = "inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Offer",
    name: r.title,
    price: r.amount,
    priceCurrency: "INR",
    availability: rented ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
    areaServed: r.area || undefined,
    image: pictures.map((p) => p.url),
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/rentals" className="hover:text-forest-800">भाड्यासाठी</Link> <span aria-hidden="true">/</span> <span className="text-ink">{r.title}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
        <article>
          {pictures.length > 0 && (
            <>
              <div className="relative aspect-video w-full overflow-hidden rounded-md bg-forest-50"><MediaImage src={pictures[0].url} alt={r.title} sizes="(min-width: 1024px) 66vw, 100vw" priority /></div>
              {pictures.length > 1 && (
                <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4" aria-label="आणखी छायाचित्रे">
                  {pictures.slice(1).map((img, i) => (
                    <li key={img.key}>
                      <a href={img.url} target="_blank" rel="noopener noreferrer" aria-label={`${r.title}, छायाचित्र ${i + 2} मोठे पहा`} className="relative block aspect-4/3w-hidden rounded-md bg-forest-50">
                        <MediaImage src={img.thumbUrl} alt={`${r.title} - छायाचित्र ${i + 2}`} sizes="(min-width: 640px) 16vw, 30vw" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <p className={`text-sm font-semibold text-forest-600 ${pictures.length > 0 ? "mt-5" : ""}`}>{r.typeLabel}{rented && " · भाड्याने दिले"}</p>
          <h1 className="mt-1 text-3xl font-bold text-forest-900 sm:text-4xl">{r.title}</h1>
          <p className="mt-2 text-2xl font-bold text-forest-900">{rupee(r.amount)} <span className="text-base font-normal text-ink-soft">/ {UNIT[r.unit] ?? r.unit}</span></p>
          {r.description && <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink">{r.description}</p>}
          {detailRows.length > 0 && (
            <dl className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-[200px_1fr]">
              {detailRows.map(([k, value]) => (
                <div key={k} className="contents"><dt className="text-sm font-semibold text-forest-800">{k}</dt><dd className="text-ink">{value}</dd></div>
              ))}
            </dl>
          )}
          {r.type === "vehicle" && <p className="mt-8 rounded-md bg-forest-50 px-4 py-3 text-sm text-ink-soft">{VEHICLE_HIRE_DISCLAIMER}</p>}
        </article>

        <aside className="grid content-start gap-6" aria-label="संपर्क">
          <div className="rounded-md border border-line p-5">
            <h2 className="text-lg font-bold text-forest-900">संपर्क माहिती</h2>
            {rented && <p className="mt-2 rounded bg-gray-100 px-3 py-2 text-sm text-ink">ही मालमत्ता सध्या भाड्याने दिली आहे.</p>}
            <ul className="mt-4 grid gap-3 text-sm text-ink">
              {r.contactName && <li>{r.contactName}</li>}
              {placeText(r.gaon, r.address || r.area) && <li className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{placeText(r.gaon, r.address || r.area)}</li>}
              {r.phone && <li className="flex gap-2"><Phone size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{r.phone}</li>}
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              {tel && <a href={tel} className={`${btn} bg-forest-800 text-white hover:bg-forest-700`}><Phone size={16} aria-hidden="true" />फोन करा</a>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn} border border-forest-800 text-forest-800 hover:bg-forest-50`}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>}
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section aria-label="याच प्रकारच्या इतर नोंदी" className="mt-14">
          <h2 className="text-xl font-bold text-forest-900">याच प्रकारच्या इतर नोंदी</h2>
          <ul className="mt-4 divide-y divide-line">
            {related.map((x) => (
              <li key={x.id} className="py-3">
                <Link href={`/rentals/${x.slug}`} className="font-bold text-forest-900 hover:underline">{x.title}</Link>
                <p className="text-sm text-ink-soft">{rupee(x.amount)} / {UNIT[x.unit] ?? x.unit}{x.area && ` · ${summarize(x.area, 40)}`}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
