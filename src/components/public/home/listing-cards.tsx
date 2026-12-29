import Link from "next/link";
import { MapPin, MessageCircle } from "lucide-react";
import { ListingImage } from "@/components/shared/listing-image";
import { SectionHeading } from "@/components/shared/section";
import { toneFor } from "@/lib/business-display";
import { whatsappUrl } from "@/lib/links";
import type { NewListing } from "@/server/public-home";

/** Photo, price, place and a WhatsApp button, for the "new listings" and farm blocks. */
export function ListingCards({ title, href, items, empty }: { title: string; href: string; items: NewListing[]; empty: string }) {
  return (
    <section aria-label={title}>
      <SectionHeading title={title} href={href} />
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-forest-300 bg-forest-50 p-6 text-center text-sm text-ink-soft">{empty}</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((l) => {
            const wa = whatsappUrl(l.whatsapp, `नमस्कार, "${l.title}" याबद्दल माहिती हवी आहे.`);
            return (
              <li key={l.id} className="group overflow-hidden rounded-xl border border-line bg-white shadow-sm">
                <ListingImage image={l.image} alt={l.title} tone={toneFor(l.slug)} className="aspect-[16/10] w-full" sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 100vw" />
                <div className="p-4">
                  <p className="inline-block rounded-full bg-forest-100 px-2.5 py-0.5 text-xs font-semibold text-forest-800">{l.tag}</p>
                  <h3 className="mt-2 text-lg font-bold leading-snug text-forest-900 group-hover:underline"><Link href={l.href}>{l.title}</Link></h3>
                  {l.place && <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin size={14} aria-hidden="true" />{l.place}</p>}
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-lg font-bold text-forest-800">{l.price}</p>
                    {wa && <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`${l.title} बद्दल WhatsApp करा`} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#1a7f4b] px-3 text-sm font-medium text-white hover:bg-[#146a3d]"><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
