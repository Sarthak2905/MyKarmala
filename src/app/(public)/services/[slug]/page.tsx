import type { Metadata } from "next";
import { placeText } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { MediaImage } from "@/components/shared/media-image";
import { summarize } from "@/lib/business-display";
import { telUrl, whatsappUrl } from "@/lib/links";
import { isValidSlug, decodeSlug } from "@/lib/slug";
import { getServiceDetail } from "@/server/public-services";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!isValidSlug(slug)) return null;
  return getServiceDetail(slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug).catch(() => null);
  if (!data) return { title: "सेवा सापडली नाही" };
  const { service: s } = data;
  return { title: s.providerName, description: summarize(s.description || `${s.categoryLabel} - ${s.serviceAreas.join(", ")}`, 160) };
}

export default async function Page({ params }: Props) {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug);
  if (!data) notFound();
  const { service: s, related } = data;
  const tel = telUrl(s.phone);
  const wa = whatsappUrl(s.whatsapp, `नमस्कार, मला "${s.providerName}" यांची सेवा हवी आहे.`);
  const pictures = s.images.filter((img) => img.url && img.thumbUrl);
  const btn = "inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/services" className="hover:text-forest-800">स्थानिक सेवा</Link> <span aria-hidden="true">/</span> <span className="text-ink">{s.providerName}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_360px]">
        <article>
          {pictures.length > 0 && (
            <>
              <div className="relative aspect-video w-full overflow-hidden rounded-md bg-forest-50"><MediaImage src={pictures[0].url} alt={s.providerName} sizes="(min-width: 1024px) 66vw, 100vw" priority /></div>
              {pictures.length > 1 && (
                <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4" aria-label="आणखी छायाचित्रे">
                  {pictures.slice(1).map((img, i) => (
                    <li key={img.key}>
                      <a href={img.url} target="_blank" rel="noopener noreferrer" aria-label={`${s.providerName}, छायाचित्र ${i + 2} मोठे पहा`} className="relative block aspect-4/3 overflow-hidden rounded-md bg-forest-50">
                        <MediaImage src={img.thumbUrl} alt={`${s.providerName} - छायाचित्र ${i + 2}`} sizes="(min-width: 640px) 16vw, 30vw" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <p className={`text-sm font-semibold text-forest-600 ${pictures.length > 0 ? "mt-5" : ""}`}>{s.categoryLabel}</p>
          <h1 className="mt-1 text-3xl font-bold text-forest-900 sm:text-4xl">{s.providerName}</h1>
          {s.description && <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink">{s.description}</p>}
          {s.serviceAreas.length > 0 && (
            <section aria-label="सेवा क्षेत्र" className="mt-8">
              <h2 className="text-lg font-bold text-forest-900">सेवा क्षेत्र</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {s.serviceAreas.map((a) => <li key={a} className="rounded-full border border-line px-3 py-1 text-sm text-ink">{a}</li>)}
              </ul>
            </section>
          )}
        </article>

        <aside className="grid content-start gap-6" aria-label="संपर्क">
          <div className="rounded-md border border-line p-5">
            <h2 className="text-lg font-bold text-forest-900">संपर्क माहिती</h2>
            <ul className="mt-4 grid gap-3 text-sm text-ink">
              {placeText(s.gaon, s.address) && <li className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{placeText(s.gaon, s.address)}</li>}
              {s.phone && <li className="flex gap-2"><Phone size={16} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{s.phone}</li>}
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              {tel && <a href={tel} className={`${btn} bg-forest-800 text-white hover:bg-forest-700`}><Phone size={16} aria-hidden="true" />फोन करा</a>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn} border border-forest-800 text-forest-800 hover:bg-forest-50`}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>}
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section aria-label="याच प्रकारच्या इतर सेवा" className="mt-14">
          <h2 className="text-xl font-bold text-forest-900">याच प्रकारच्या इतर सेवा</h2>
          <ul className="mt-4 divide-y divide-line">
            {related.map((r) => (
              <li key={r.id} className="py-3">
                <Link href={`/services/${r.slug}`} className="font-bold text-forest-900 hover:underline">{r.providerName}</Link>
                {r.serviceAreas.length > 0 && <p className="text-sm text-ink-soft">{r.serviceAreas.join(", ")}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
