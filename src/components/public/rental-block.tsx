import Link from "next/link";
import { placeText } from "@/lib/constants";
import { MapPin } from "lucide-react";
import { ListingImage } from "@/components/shared/listing-image";
import { SectionHeading } from "@/components/shared/section";
import { toneFor } from "@/lib/business-display";
import { rupee } from "@/lib/format";
import { getHomeRentals } from "@/server/public-rentals";

const UNIT: Record<string, string> = { month: "महिना", day: "दिवस" };

export async function RentalBlock() {
  const { rentals, failed } = await getHomeRentals();
  return (
    <section aria-label="भाड्यासाठी उपलब्ध">
      <SectionHeading title="भाड्यासाठी उपलब्ध" href="/rentals" />
      {rentals.length === 0 ? (
        <p className="rounded-md border border-dashed border-forest-300 bg-forest-50 p-6 text-center text-sm text-ink-soft">
          {failed ? "भाड्याची माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा." : "सध्या भाड्यासाठी कोणतीही मालमत्ता उपलब्ध नाही."}
        </p>
      ) : (
        <ul className="grid gap-6 md:grid-cols-3">
          {rentals.map((r) => (
            <li key={r.id} className="group">
              <ListingImage image={r.images[0]} alt={r.title} tone={toneFor(r.slug)} className="aspect-[16/10] w-full rounded-md" sizes="(min-width: 1024px) 280px, (min-width: 768px) 30vw, 100vw" />
              <p className="mt-3 text-xs font-semibold text-forest-600">{r.typeLabel}</p>
              <h3 className="text-lg font-bold text-forest-900 group-hover:underline"><Link href={`/rentals/${r.slug}`}>{r.title}</Link></h3>
              {placeText(r.gaon, r.area) && <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin size={14} aria-hidden="true" />{placeText(r.gaon, r.area)}</p>}
              <p className="mt-1 text-lg font-bold text-forest-900">{rupee(r.amount)} <span className="text-sm font-normal text-ink-soft">/ {UNIT[r.unit] ?? r.unit}</span></p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
