import { deleteRateAction } from "@/actions/rate";
import { addRateAction } from "@/actions/rate";
import { ConfirmButton } from "@/components/admin/businesses/confirm-button";
import { RateForm } from "@/components/admin/rates/rate-form";
import { EmptyRow, ModuleNotice, TableShell, adminPageFirst as first, dangerBtn } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/dal";
import { formatStamp, rupee } from "@/lib/format";
import { getRatesForAdmin } from "@/server/services/rate-service";

export const metadata = { title: "Gold & silver rates" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("gold-rates:manage");
  const raw = await searchParams;
  const { current, history } = await getRatesForAdmin(user);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-bold text-forest-900">Gold &amp; silver rates</h1>
        <p className="mt-1 text-sm text-ink-soft">{current ? `Showing on the website: 24k ${rupee(current.gold24)}, 22k ${rupee(current.gold22)}, silver ${rupee(current.silverPerKg)} (${formatStamp(current.effectiveAt)})` : "No rate has been entered yet, so visitors see no rates."}</p>
        <ModuleNotice noun="Rate" notice={first(raw.notice)} error={first(raw.error)} />
      </div>

      <section aria-label="Add rates" className="max-w-4xl rounded-xl border border-line bg-white p-6">
        <h2 className="mb-4 text-lg font-bold text-forest-900">Enter new rates</h2>
        <RateForm action={addRateAction} last={current} />
      </section>

      <section aria-label="Rate history">
        <h2 className="mb-3 text-lg font-bold text-forest-900">History</h2>
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          {history.length === 0 ? (
            <EmptyRow>No entries yet.</EmptyRow>
          ) : (
            <TableShell caption="Rate history" minWidth={640} heads={[{ label: "Time" }, { label: "24k" }, { label: "22k" }, { label: "Silver / kg" }, { label: "Actions", right: true }]}>
              {history.map((r, i) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 text-ink">{formatStamp(r.effectiveAt)}{i === 0 && <span className="ml-2 rounded-full bg-forest-50 px-2 py-0.5 text-xs text-forest-800">Live</span>}{r.note && <p className="text-xs text-ink-soft">{r.note}</p>}</td>
                  <td className="px-4 py-3">{rupee(r.gold24)}</td>
                  <td className="px-4 py-3">{rupee(r.gold22)}</td>
                  <td className="px-4 py-3">{rupee(r.silverPerKg)}</td>
                  <td className="px-4 py-3 text-right">
                    <form action={deleteRateAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <ConfirmButton message="Delete this rate entry? The previous entry becomes the live rate." className={dangerBtn}>Delete</ConfirmButton>
                    </form>
                  </td>
                </tr>
              ))}
            </TableShell>
          )}
        </div>
      </section>
    </div>
  );
}
