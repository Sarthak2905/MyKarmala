import { MapPin, Phone } from "lucide-react";
import { dialUrl, safeMapsUrl } from "@/lib/links";
import { placeText } from "@/lib/constants";
import type { ContactDTO } from "@/types/contact";

/** One important contact, with a large call button (the main use of this page on a phone). */
export function ContactCard({ c, compact = false }: { c: ContactDTO; compact?: boolean }) {
  const numbers = [c.phone, c.phone2].filter(Boolean);
  const map = safeMapsUrl(c.mapsUrl);
  const place = placeText(c.gaon, c.address);
  return (
    <li className="rounded-md border border-line bg-white p-4">
      <p className="font-bold text-forest-900">{c.name}</p>
      <p className="text-xs text-ink-soft">{c.categoryLabel}</p>
      {!compact && place && <p className="mt-2 flex items-start gap-1.5 text-sm text-ink-soft"><MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" />{place}</p>}
      {!compact && c.openingHours && <p className="text-sm text-ink-soft">{c.openingHours}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {numbers.map((n) => {
          const href = dialUrl(n);
          return href ? (
            <a key={n} href={href} aria-label={`${c.name} ला फोन करा ${n}`} className="inline-flex h-10 items-center gap-2 rounded-md bg-forest-800 px-4 text-sm font-medium text-white hover:bg-forest-700"><Phone size={15} aria-hidden="true" />{n}</a>
          ) : (
            <span key={n} className="inline-flex h-10 items-center text-sm text-ink">{n}</span>
          );
        })}
        {!compact && map && <a href={map} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-md border border-line px-4 text-sm text-ink hover:border-forest-500"><MapPin size={15} aria-hidden="true" />नकाशा</a>}
      </div>
    </li>
  );
}
