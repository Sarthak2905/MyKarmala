import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, MapPin, MessageCircle, Phone, Siren } from "lucide-react";
import { DetailPicture } from "@/components/shared/detail-picture";
import { MediaImage } from "@/components/shared/media-image";
import { GOVT_AMBULANCE_NUMBER } from "@/lib/constants";
import { SCHEMA_TYPE, ambulanceTypeLabel, chargeLabel, testLabel } from "@/lib/health-display";
import { safeMapsUrl, telUrl, whatsappUrl } from "@/lib/links";
import { jsonLdString, metaDescription } from "@/lib/seo";
import { isValidSlug, decodeSlug } from "@/lib/slug";
import { getHealthDetail } from "@/server/public-health";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!isValidSlug(slug)) return null;
  return getHealthDetail(slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug).catch(() => null);
  if (!data) return { title: "नोंद सापडली नाही", robots: { index: false } };
  const { item: h } = data;
  const description = metaDescription(h.description || `${h.kindLabel} - ${h.name}. ${h.address}`);
  const cover = h.images[0]?.url;
  return { title: h.name, description, alternates: { canonical: `/health/${h.slug}` }, openGraph: { title: h.name, description, url: `/health/${h.slug}`, images: cover ? [{ url: cover }] : undefined } };
}

export default async function Page({ params }: Props) {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug);
  if (!data) notFound();
  const { item: h, related } = data;
  const tel = telUrl(h.phone);
  const wa = whatsappUrl(h.whatsapp, `नमस्कार, "${h.name}" याबद्दल माहिती हवी आहे.`);
  const map = safeMapsUrl(h.mapsUrl);
  const pictures = h.images.filter((img) => img.url && img.thumbUrl);
  const btn = "inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPE[h.kind] ?? "MedicalBusiness",
    name: h.name,
    description: h.description || undefined,
    address: h.address || undefined,
    telephone: h.phone ? `+91${h.phone}` : undefined,
    openingHours: h.open24x7 ? "Mo-Su 00:00-23:59" : h.openingHours || undefined,
    image: pictures.map((p) => p.url),
  };
  const rows: [string, string][] = [
    ["डॉक्टर", h.doctorName],
    ["विशेषज्ञता", h.specialization],
    ["मालक", h.ownerName],
    ["अँब्युलन्स प्रकार", ambulanceTypeLabel(h.ambulanceType)],
    ["गाडी क्रमांक", h.vehicleNumber],
    ["ड्रायव्हर", h.driverName],
    ["भाडे", h.kind === "ambulance" ? chargeLabel(h.chargeType, h.chargeNote) : ""],
    ["तपासण्या", h.tests.map(testLabel).join(", ")],
    ["शासकीय योजना", h.schemes.join(", ")],
    ["सुविधा", h.facilities.join(", ")],
    ["वेळ", h.open24x7 ? "२४ तास" : h.openingHours],
  ];
  const shown = rows.filter(([, value]) => value);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/health" className="hover:text-forest-800">आरोग्य</Link> <span aria-hidden="true">/</span> <span className="text-ink">{h.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
        <article>
          {pictures.length > 0 && (
            <>
              <DetailPicture image={pictures[0]} alt={h.name} sizes="(min-width: 1024px) 66vw, 100vw" />
              {pictures.length > 1 && (
                <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4" aria-label="आणखी छायाचित्रे">
                  {pictures.slice(1).map((img, i) => (
                    <li key={img.key}>
                      <a href={img.url} target="_blank" rel="noopener noreferrer" aria-label={`${h.name}, छायाचित्र ${i + 2} मोठे पहा`} className="relative block aspect-4/3 overflow-hidden rounded-md bg-forest-50">
                        <MediaImage src={img.thumbUrl} alt={`${h.name} - छायाचित्र ${i + 2}`} sizes="(min-width: 640px) 16vw, 30vw" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <p className={`flex items-center gap-2 text-sm font-semibold text-forest-600 ${pictures.length > 0 ? "mt-5" : ""}`}>
            {h.kindLabel}
            {h.open24x7 && <span className="inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 text-red-700"><Clock size={12} aria-hidden="true" />२४ तास</span>}
          </p>
          <h1 className="mt-1 text-3xl font-bold text-forest-900 sm:text-4xl">{h.name}</h1>
          {h.description && <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink">{h.description}</p>}
          {shown.length > 0 && (
            <dl className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-[180px_1fr]">
              {shown.map(([k, value]) => (
                <div key={k} className="contents"><dt className="text-sm font-semibold text-forest-800">{k}</dt><dd className="text-ink">{value}</dd></div>
              ))}
            </dl>
          )}
          <p className="mt-8 rounded-md bg-forest-50 px-4 py-3 text-sm text-ink-soft">ही माहिती संबंधित व्यक्ती/संस्थेकडून मिळालेली आहे. उपचार किंवा शुल्काबाबत थेट संपर्क साधून खात्री करा.</p>
        </article>

        <aside className="grid content-start gap-6" aria-label="संपर्क">
          <div className="rounded-md border border-line p-5">
            <h2 className="text-lg font-bold text-forest-900">संपर्क माहिती</h2>
            <ul className="mt-4 grid gap-3 text-sm text-ink">
              {placeText(h.gaon, h.address) && <li className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{placeText(h.gaon, h.address)}</li>}
              {h.phone && <li className="flex gap-2"><Phone size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{h.phone}</li>}
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              {tel && <a href={tel} className={`${btn} bg-forest-800 text-white hover:bg-forest-700`}><Phone size={16} aria-hidden="true" />फोन करा</a>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn} border border-forest-800 text-forest-800 hover:bg-forest-50`}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>}
              {map && <a href={map} target="_blank" rel="noopener noreferrer" className={`${btn} border border-line text-ink hover:border-forest-500`}><MapPin size={16} aria-hidden="true" />नकाशा</a>}
            </div>
          </div>
          <div className="rounded-md border border-red-200 bg-red-50 p-4">
            <p className="flex items-center gap-2 font-bold text-red-800"><Siren size={18} aria-hidden="true" />आपत्कालीन: {GOVT_AMBULANCE_NUMBER}</p>
            <a href={`tel:${GOVT_AMBULANCE_NUMBER}`} className="mt-2 inline-block text-sm font-medium text-red-800 underline">सरकारी अँब्युलन्सला कॉल करा</a>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section aria-label="याच प्रकारच्या इतर नोंदी" className="mt-14">
          <h2 className="text-xl font-bold text-forest-900">याच प्रकारच्या इतर नोंदी</h2>
          <ul className="mt-4 divide-y divide-line">
            {related.map((x) => (
              <li key={x.id} className="py-3">
                <Link href={`/health/${x.slug}`} className="font-bold text-forest-900 hover:underline">{x.name}</Link>
                {x.address && <p className="text-sm text-ink-soft">{x.address}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}