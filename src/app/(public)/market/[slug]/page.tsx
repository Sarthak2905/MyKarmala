import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { MediaImage } from "@/components/shared/media-image";
import { detailRows, priceText } from "@/lib/classified-display";
import { safeMapsUrl, telUrl, whatsappUrl } from "@/lib/links";
import { jsonLdString, metaDescription } from "@/lib/seo";
import { isValidSlug, decodeSlug } from "@/lib/slug";
import { getClassifiedDetail } from "@/server/public-classifieds";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!isValidSlug(slug)) return null;
  return getClassifiedDetail(slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug).catch(() => null);
  if (!data) return { title: "नोंद सापडली नाही", robots: { index: false } };
  const { item: c } = data;
  const description = metaDescription(c.description || `${c.categoryLabel} - ${c.title}. ${priceText(c.price, false)}`);
  const cover = c.images[0]?.url;
  return { title: c.title, description, alternates: { canonical: `/market/${c.slug}` }, openGraph: { title: c.title, description, url: `/market/${c.slug}`, images: cover ? [{ url: cover }] : undefined } };
}

export default async function Page({ params }: Props) {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug);
  if (!data) notFound();
  const { item: c, related } = data;
  const tel = telUrl(c.phone);
  const wa = whatsappUrl(c.whatsapp, `नमस्कार, "${c.title}" याबद्दल माहिती हवी आहे.`);
  const map = safeMapsUrl(c.mapsUrl);
  const pictures = c.images.filter((img) => img.url && img.thumbUrl);
  const sold = c.saleState === "sold";
  const rows = detailRows(c);
  const btn = "inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: c.title,
    description: c.description || undefined,
    image: pictures.map((p) => p.url),
    offers: c.price ? { "@type": "Offer", price: c.price, priceCurrency: "INR", availability: sold ? "https://schema.org/SoldOut" : "https://schema.org/InStock" } : undefined,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/market" className="hover:text-forest-800">खरेदी-विक्री</Link> <span aria-hidden="true">/</span> <span className="text-ink">{c.title}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
        <article>
          {pictures.length > 0 && (
            <>
              <div className="relative aspect-video w-full overflow-hidden rounded-md bg-forest-50"><MediaImage src={pictures[0].url} alt={c.title} sizes="(min-width: 1024px) 66vw, 100vw" priority /></div>
              {pictures.length > 1 && (
                <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4" aria-label="आणखी छायाचित्रे">
                  {pictures.slice(1).map((img, i) => (
                    <li key={img.key}>
                      <a href={img.url} target="_blank" rel="noopener noreferrer" aria-label={`${c.title}, छायाचित्र ${i + 2} मोठे पहा`} className="relative block aspect-4/3 overflow-hidden rounded-md bg-forest-50">
                        <MediaImage src={img.thumbUrl} alt={`${c.title} - छायाचित्र ${i + 2}`} sizes="(min-width: 640px) 16vw, 30vw" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <p className={`text-sm font-semibold text-forest-600 ${pictures.length > 0 ? "mt-5" : ""}`}>{c.categoryLabel}{sold && " · विकले गेले"}</p>
          <h1 className="mt-1 text-3xl font-bold text-forest-900 sm:text-4xl">{c.title}</h1>
          <p className="mt-2 text-2xl font-bold text-forest-900">{priceText(c.price, c.negotiable)}</p>
          {c.description && <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink">{c.description}</p>}
          {rows.length > 0 && (
            <dl className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-[200px_1fr]">
              {rows.map(([k, value]) => (
                <div key={k} className="contents"><dt className="text-sm font-semibold text-forest-800">{k}</dt><dd className="text-ink">{value}</dd></div>
              ))}
            </dl>
          )}
          <p className="mt-8 rounded-md bg-forest-50 px-4 py-3 text-sm text-ink-soft">खरेदी-विक्री व्यवहार करण्यापूर्वी कागदपत्रे, मालकी आणि किंमत स्वतः खात्री करून घ्या. या व्यवहारांना वेबसाईट जबाबदार नाही.</p>
        </article>

        <aside className="grid content-start gap-6" aria-label="संपर्क">
          <div className="rounded-md border border-line p-5">
            <h2 className="text-lg font-bold text-forest-900">संपर्क माहिती</h2>
            {sold && <p className="mt-2 rounded bg-gray-100 px-3 py-2 text-sm text-ink">हे विकले गेले आहे.</p>}
            <ul className="mt-4 grid gap-3 text-sm text-ink">
              {c.ownerName && <li>{c.ownerName}</li>}
              {placeText(c.gaon, c.locality) && <li className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{placeText(c.gaon, c.locality)}</li>}
              {c.phone && <li className="flex gap-2"><Phone size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{c.phone}</li>}
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              {tel && <a href={tel} className={`${btn} bg-forest-800 text-white hover:bg-forest-700`}><Phone size={16} aria-hidden="true" />फोन करा</a>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn} border border-forest-800 text-forest-800 hover:bg-forest-50`}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>}
              {map && <a href={map} target="_blank" rel="noopener noreferrer" className={`${btn} border border-line text-ink hover:border-forest-500`}><MapPin size={16} aria-hidden="true" />नकाशा</a>}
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
                <Link href={`/market/${x.slug}`} className="font-bold text-forest-900 hover:underline">{x.title}</Link>
                <p className="text-sm text-ink-soft">{priceText(x.price, false)}{x.locality && ` · ${x.locality}`}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
