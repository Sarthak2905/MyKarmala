import { EmptyRow, TableShell, adminPageFirst as first } from "@/components/admin/ui";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { formatStamp } from "@/lib/format";
import { LOG_AREAS, listActivity } from "@/server/services/log-service";

export const metadata = { title: "Activity Logs" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("activity-logs:view");
  const raw = await searchParams;
  const { items, meta, prefix } = await listActivity(user, { area: first(raw.area), page: first(raw.page) });

  return (
    <div>
      <h1 className="text-2xl font-bold text-forest-900">Activity logs</h1>
      <p className="mt-1 text-sm text-ink-soft">Who changed what. Entries cannot be edited or deleted.</p>

      <form method="get" className="mt-6 flex gap-3" role="search" aria-label="Filter activity">
        <select name="area" defaultValue={prefix} aria-label="Area" className="h-10 rounded-lg border border-line px-3 text-sm">
          {LOG_AREAS.map((a) => <option key={a.prefix} value={a.prefix}>{a.label}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <EmptyRow>No activity recorded{prefix ? " for this area" : " yet"}.</EmptyRow>
        ) : (
          <TableShell caption="Activity" minWidth={720} heads={[{ label: "When" }, { label: "Who" }, { label: "What" }]}>
            {items.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatStamp(l.createdAt)}</td>
                <td className="px-4 py-3 text-ink">{l.actorName}</td>
                <td className="px-4 py-3"><p className="text-ink">{l.summary}</p><p className="text-xs text-ink-soft">{l.action}</p></td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/activity-logs" params={{ area: prefix || undefined }} labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
