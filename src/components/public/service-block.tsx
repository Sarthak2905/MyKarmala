import Link from "next/link";
import { MediaImage } from "@/components/shared/media-image";
import { SectionHeading } from "@/components/shared/section";
import { getHomeServices } from "@/server/public-services";

export async function ServiceBlock() {
  const { services, failed } = await getHomeServices();
  return (
    <section aria-label="स्थानिक सेवा">
      <SectionHeading title="स्थानिक सेवा" href="/services" />
      {services.length === 0 ? (
        <p className="rounded-md border border-dashed border-forest-300 bg-forest-50 p-6 text-center text-sm text-ink-soft">
          {failed ? "सेवांची माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा." : "अजून कोणत्याही सेवा जोडलेल्या नाहीत."}
        </p>
      ) : (
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <li key={s.id} className="flex gap-3 border-b border-line py-3">
              {s.images[0]?.thumbUrl && (
                <div className="relative size-12 shrink-0 overflow-hidden rounded-md bg-forest-50"><MediaImage src={s.images[0].thumbUrl} alt={s.providerName} sizes="48px" /></div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-forest-600">{s.categoryLabel}</p>
                <Link href={`/services/${s.slug}`} className="font-bold text-forest-900 hover:underline">{s.providerName}</Link>
                {s.serviceAreas.length > 0 && <p className="text-sm text-ink-soft">{s.serviceAreas.join(", ")}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
