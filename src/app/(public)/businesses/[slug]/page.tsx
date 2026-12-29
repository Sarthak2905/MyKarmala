import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, MapPin, MessageCircle, Phone, User } from "lucide-react";
import { AdSlot } from "@/components/public/ad-slot";
import { ListingImage } from "@/components/shared/listing-image";
import { DetailPicture } from "@/components/shared/detail-picture";
import { MediaImage } from "@/components/shared/media-image";
import { toneFor } from "@/lib/business-display";
import { isValidSlug, decodeSlug } from "@/lib/slug";
import { absoluteUrl, jsonLdString, metaDescription } from "@/lib/seo";
import { safeMapsUrl, telUrl, whatsappUrl } from "@/lib/links";
import { getBusinessDetail } from "@/server/public-businesses";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!isValidSlug(slug)) return null;
  return getBusinessDetail(slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug).catch(() => null);
  if (!data) return { title: "व्यवसाय सापडला नाही" };
  const { business: b } = data;
  const description = metaDescription(b.description || `${b.categoryName} - ${b.area}`);
  const cover = b.images[0]?.url;
  return { title: b.name, description, alternates: { canonical: `/businesses/${b.slug}` }, openGraph: { title: b.name, description, url: `/businesses/${b.slug}`, images: cover ? [{ url: cover }] : undefined } };
}

export default async function Page({ params }: Props) {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug);
  if (!data) notFound();
  const { business: b, related } = data;
  const tel = telUrl(b.phone);
  const wa = whatsappUrl(b.whatsapp, `नमस्कार, मला "${b.name}" बद्दल माहिती हवी आहे.`);
  const maps = safeMapsUrl(b.mapsUrl);
  const gallery = b.images.slice(1).filter((img) => img.url && img.thumbUrl); // the first picture is the cover above
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: b.name,
    url: absoluteUrl(`/businesses/${b.slug}`),
    description: metaDescription(b.description || b.name),
    telephone: b.phone || undefined,
    image: b.images.map((i) => i.url),
    address: b.address ? { "@type": "PostalAddress", streetAddress: b.address, addressLocality: b.area || undefined, addressCountry: "IN" } : undefined,
    openingHours: b.openingHours || undefined,
  };
  const btn = "inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium";

  return (
    <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <div className="mb-4 empty:hidden"><AdSlot placement="sponsored_business" /></div>
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/businesses" className="hover:text-forest-800">स्थानिक व्यवसाय</Link> <span aria-hidden="true">/</span> <span className="text-ink">{b.name}</span>
      </nav>

      <div className="mt-4 grid gap-8 lg:mt-6 lg:grid-cols-[1fr_360px] lg:gap-10">
        <article>
          {b.images[0]?.url ? <DetailPicture image={b.images[0]} alt={b.name} sizes="(min-width: 1024px) 66vw, 100vw" /> : <ListingImage alt={b.name} tone={toneFor(b.slug)} className="aspect-video w-full max-h-60 rounded-md" sizes="(min-width: 1024px) 66vw, 100vw" />}
          {gallery.length > 0 && (
            <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4" aria-label="आणखी छायाचित्रे">
              {gallery.map((img, i) => (
                <li key={img.key}>
                  <a href={img.url} target="_blank" rel="noopener noreferrer" aria-label={`${b.name}, छायाचित्र ${i + 2} मोठे पहा`} className="relative block aspect-4/3 overflow-hidden rounded-md bg-forest-50">
                    <MediaImage src={img.thumbUrl} alt={`${b.name} - छायाचित्र ${i + 2}`} sizes="(min-width: 640px) 16vw, 30vw" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm font-semibold text-forest-600">{b.categoryName}</p>
          <h1 className="mt-1 text-3xl font-bold text-forest-900 sm:text-4xl">{b.name}</h1>
          {b.description && <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink">{b.description}</p>}
        </article>

        <aside className="grid content-start gap-6" aria-label="संपर्क">
          <div className="rounded-md border border-line p-5">
            <h2 className="text-lg font-bold text-forest-900">संपर्क माहिती</h2>
            <ul className="mt-4 grid gap-3 text-sm text-ink">
              {b.ownerName && <li className="flex gap-2"><User size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{b.ownerName}</li>}
              {placeText(b.gaon, b.address || b.area) && <li className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{placeText(b.gaon, b.address || b.area)}</li>}
              {b.openingHours && <li className="flex gap-2"><Clock size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{b.openingHours}</li>}
              {b.phone && <li className="flex gap-2"><Phone size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{b.phone}</li>}
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              {tel && <a href={tel} className={`${btn} bg-forest-800 text-white hover:bg-forest-700`}><Phone size={16} aria-hidden="true" />फोन करा</a>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn} border border-forest-800 text-forest-800 hover:bg-forest-50`}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>}
              {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className={`${btn} border border-line text-ink hover:border-forest-500`}><MapPin size={16} aria-hidden="true" />नकाशा</a>}
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section aria-label="याच वर्गातील इतर व्यवसाय" className="mt-14">
          <h2 className="text-xl font-bold text-forest-900">याच वर्गातील इतर व्यवसाय</h2>
          <ul className="mt-4 divide-y divide-line">
            {related.map((r) => (
              <li key={r.id} className="py-3">
                <Link href={`/businesses/${r.slug}`} className="font-bold text-forest-900 hover:underline">{r.name}</Link>
                {r.area && <p className="text-sm text-ink-soft">{r.area}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}