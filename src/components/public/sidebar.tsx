import Link from "next/link";
import { Info } from "lucide-react";
import { SectionHeading } from "@/components/shared/section";
import { formatStamp, rupee } from "@/lib/format";
import { AdSlot } from "@/components/public/ad-slot";
import { getHomeBusinesses } from "@/server/public-businesses";
import { getCurrentRateForHome } from "@/server/public-rates";

export async function Sidebar() {
  const { featured } = await getHomeBusinesses();
  const { current: rate, failed: rateFailed } = await getCurrentRateForHome();
  const rows = rate
    ? ([
        ["सोने २४ कॅरेट (१० ग्रॅम)", rate.gold24],
        ["सोने २२ कॅरेट (१० ग्रॅम)", rate.gold22],
        ["चांदी (१ किलो)", rate.silverPerKg],
      ] as const)
    : [];
  return (
    <aside className="grid content-start gap-10" aria-label="बाजूचे विभाग">
      <section aria-label="सोने-चांदी भाव">
        <SectionHeading title="सोने-चांदी भाव" href="/gold-rates" hrefLabel="तपशील" />
        {rate ? (
          <>
            <table className="w-full text-left">
              <caption className="sr-only">आजचे सोने-चांदीचे भाव</caption>
              <tbody className="divide-y divide-line">
                {rows.map(([label, v]) => (
                  <tr key={label}>
                    <th scope="row" className="py-3 pr-3 text-sm font-medium text-ink">{label}</th>
                    <td className="py-3 text-right text-base font-bold text-forest-900">{rupee(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-ink-soft">अद्ययावत: {formatStamp(rate.effectiveAt)}</p>
            <p className="mt-2 flex gap-2 text-xs text-ink-soft">
              <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              भाव हाताने अद्ययावत केले जातात आणि सराफानुसार वेगळे असू शकतात.
            </p>
          </>
        ) : (
          <p className="rounded-md border border-dashed border-forest-300 bg-forest-50 p-4 text-sm text-ink-soft">{rateFailed ? "भाव सध्या दाखवता येत नाहीत." : "आजचे भाव अजून जोडलेले नाहीत."}</p>
        )}
      </section>

      <AdSlot
        placement="homepage_featured"
        shape="box"
        fallback={
          <section aria-label="जाहिरात">
            <div className="grid min-h-60 place-items-center rounded-md border border-dashed border-forest-300 bg-forest-50 p-6 text-center">
              <div>
                <p className="text-lg font-bold text-forest-900">तुमची जाहिरात येथे झळकू शकते</p>
                <Link href="/advertise" className="mt-4 inline-block rounded-md bg-forest-800 px-4 py-2 text-sm font-medium text-white hover:bg-forest-700">जाहिरात द्या</Link>
              </div>
            </div>
          </section>
        }
      />

      <section aria-label="निवडक व्यवसाय">
        <SectionHeading title="निवडक व्यवसाय" href="/businesses" />
        {featured.length === 0 ? (
          <p className="text-sm text-ink-soft">अजून कोणतेही व्यवसाय जोडलेले नाहीत.</p>
        ) : (
          <ul className="divide-y divide-line">
            {featured.map((b) => (
              <li key={b.id} className="py-3 first:pt-0">
                <p className="text-xs font-semibold text-forest-600">{b.categoryName}</p>
                <Link href={`/businesses/${b.slug}`} className="font-bold text-forest-900 hover:underline">{b.name}</Link>
                {b.area && <p className="text-sm text-ink-soft">{b.area}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
