import Link from "next/link";
import { placeText } from "@/lib/constants";
import { Clock, MapPin } from "lucide-react";
import { ListingImage } from "@/components/shared/listing-image";
import { SectionHeading } from "@/components/shared/section";
import { summarize, toneFor } from "@/lib/business-display";
import { getHomeBusinesses } from "@/server/public-businesses";

export async function BusinessBlock() {
  const { categories, businesses, failed } = await getHomeBusinesses();
  return (
    <section aria-label="स्थानिक व्यवसाय">
      <SectionHeading title="स्थानिक व्यवसाय" href="/businesses" />
      {categories.length > 0 && (
        <ul className="mb-6 flex flex-wrap gap-2">
          {categories.map((c) => (
            <li key={c.slug}>
              <Link href={`/businesses?category=${c.slug}`} className="inline-block rounded-full border border-line px-3 py-1 text-sm text-ink hover:border-forest-500 hover:text-forest-800">{c.name}</Link>
            </li>
          ))}
        </ul>
      )}
      {businesses.length === 0 ? (
        <p className="rounded-md border border-dashed border-forest-300 bg-forest-50 p-6 text-center text-sm text-ink-soft">
          {failed ? "व्यवसायांची माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा." : "अजून कोणतेही व्यवसाय जोडलेले नाहीत."}
        </p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {businesses.map((b) => (
            <li key={b.id} className="group">
              <ListingImage image={b.images[0]} alt={b.name} tone={toneFor(b.slug)} className="aspect-[4/3] w-full rounded-md" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
              <p className="mt-3 text-xs font-semibold text-forest-600">{b.categoryName}</p>
              <h3 className="text-lg font-bold text-forest-900 group-hover:underline"><Link href={`/businesses/${b.slug}`}>{b.name}</Link></h3>
              {b.description && <p className="mt-1 text-sm text-ink-soft">{summarize(b.description)}</p>}
              {placeText(b.gaon, b.area) && <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft"><MapPin size={14} aria-hidden="true" />{placeText(b.gaon, b.area)}</p>}
              {b.openingHours && <p className="flex items-center gap-1.5 text-sm text-ink-soft"><Clock size={14} aria-hidden="true" />{b.openingHours}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
