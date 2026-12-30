import Link from "next/link";
import { Info } from "lucide-react";
import { SectionHeading } from "@/components/shared/section";
import { formatStamp, rupee } from "@/lib/format";
import { AdView } from "@/components/public/ad-view";
import { getAdFor } from "@/server/public-ads";
import { getHomeBusinesses } from "@/server/public-businesses";
import { getCurrentRateForHome } from "@/server/public-rates";

/** Gold rates, a sponsored box and featured businesses. Each part is left out when there is nothing to show, and the whole column disappears when all three are empty. */
export async function Sidebar() {
  const [{ featured }, { current: rate }, ad] = await Promise.all([getHomeBusinesses(), getCurrentRateForHome(), getAdFor("homepage_featured")]);
  if (!rate && !ad && featured.length === 0) return null;
  const rows = rate
    ? ([
        ["सोने २४ कॅरेट (१० ग्रॅम)", rate.gold24],
        ["सोने २२ कॅरेट (१० ग्रॅम)", rate.gold22],
        ["चांदी (१ किलो)", rate.silverPerKg],
      ] as const)
    : [];
  return (
    <aside className="grid items-start gap-10 md:grid-cols-2 lg:grid-cols-3" aria-label="आणखी माहिती">
      {rate && (
        <section aria-label="सोने-चांदी भाव">
          <SectionHeading title="सोने-चांदी भाव" href="/gold-rates" hrefLabel="तपशील" />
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
        </section>
      )}

      {ad && <AdView ad={ad} shape="box" />}

      {featured.length > 0 && (
        <section aria-label="निवडक व्यवसाय">
          <SectionHeading title="निवडक व्यवसाय" href="/businesses" />
          <ul className="divide-y divide-line">
            {featured.map((b) => (
              <li key={b.id} className="py-3 first:pt-0">
                <p className="text-xs font-semibold text-forest-600">{b.categoryName}</p>
                <Link href={`/businesses/${b.slug}`} className="font-bold text-forest-900 hover:underline">{b.name}</Link>
                {b.area && <p className="text-sm text-ink-soft">{b.area}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}