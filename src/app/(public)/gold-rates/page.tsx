import type { Metadata } from "next";
import { Info, TrendingDown, TrendingUp } from "lucide-react";
import { formatStamp, rupee } from "@/lib/format";
import { getRatesView } from "@/server/public-rates";
import type { GoldRateDTO } from "@/types/rate";

export const metadata: Metadata = { title: "सोने-चांदी भाव", description: "सोने आणि चांदीचे आजचे भाव आणि मागील नोंदी.", alternates: { canonical: "/gold-rates" } };
export const revalidate = 60;

type Key = "gold24" | "gold22" | "silverPerKg";
const ROWS: { key: Key; label: string }[] = [
  { key: "gold24", label: "सोने २४ कॅरेट (१० ग्रॅम)" },
  { key: "gold22", label: "सोने २२ कॅरेट (१० ग्रॅम)" },
  { key: "silverPerKg", label: "चांदी (१ किलो)" },
];

/** Change against the entry before it. Hidden when there is nothing to compare with or nothing changed. */
function Change({ now, before, k }: { now: GoldRateDTO; before?: GoldRateDTO; k: Key }) {
  if (!before) return null;
  const diff = now[k] - before[k];
  if (diff === 0) return <span className="text-xs text-ink-soft">बदल नाही</span>;
  const up = diff > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${up ? "text-forest-700" : "text-red-700"}`}>
      <Icon size={14} aria-hidden="true" />{up ? "+" : "−"}{rupee(Math.abs(diff))}<span className="sr-only">{up ? " वाढ" : " घट"}</span>
    </span>
  );
}

export default async function Page() {
  const { current, history, failed } = await getRatesView(15);
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">सोने-चांदी भाव</h1>

      {!current ? (
        <p role={failed ? "alert" : undefined} className="mt-8 rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center text-ink-soft">
          {failed ? "भाव सध्या दाखवता येत नाहीत. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा." : "आजचे भाव अजून जोडलेले नाहीत."}
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-ink-soft">अद्ययावत: {formatStamp(current.effectiveAt)}</p>
          <table className="mt-6 w-full text-left">
            <caption className="sr-only">आजचे सोने-चांदीचे भाव</caption>
            <tbody className="divide-y divide-line border-y border-line">
              {ROWS.map((r) => (
                <tr key={r.key}>
                  <th scope="row" className="py-4 pr-3 text-base font-medium text-ink">{r.label}</th>
                  <td className="py-4 text-right"><span className="block text-xl font-bold text-forest-900">{rupee(current[r.key])}</span><Change now={current} before={history[1]} k={r.key} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {current.note && <p className="mt-3 text-sm text-ink">{current.note}</p>}
          <p className="mt-3 flex gap-2 text-xs text-ink-soft"><Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />भाव हाताने अद्ययावत केले जातात आणि सराफानुसार वेगळे असू शकतात. खरेदीपूर्वी सराफाकडे खात्री करा.</p>

          {history.length > 1 && (
            <section aria-label="मागील भाव" className="mt-12">
              <h2 className="text-xl font-bold text-forest-900">मागील भाव</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <caption className="sr-only">मागील भावांची नोंद</caption>
                  <thead className="border-b border-line text-xs text-ink-soft"><tr><th scope="col" className="py-2 pr-3">वेळ</th><th scope="col" className="py-2 pr-3">सोने २४ कॅ.</th><th scope="col" className="py-2 pr-3">सोने २२ कॅ.</th><th scope="col" className="py-2">चांदी / किलो</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {history.slice(1).map((h) => (
                      <tr key={h.id}><td className="py-2 pr-3 text-ink-soft">{formatStamp(h.effectiveAt)}</td><td className="py-2 pr-3">{rupee(h.gold24)}</td><td className="py-2 pr-3">{rupee(h.gold22)}</td><td className="py-2">{rupee(h.silverPerKg)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
