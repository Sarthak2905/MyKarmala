import Link from "next/link";
import { Plus } from "lucide-react";
import { changeHealthStatusAction, deleteHealthAction } from "@/actions/health";
import { Badge, EmptyRow, ModuleNotice, StatusActions, TableShell, addLinkCls, adminPageFirst as first } from "@/components/admin/ui";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { HEALTH_KINDS } from "@/lib/constants";
import { ADMIN_STATUS_FILTERS } from "@/lib/validations/business";
import { parseAdminHealthQuery } from "@/lib/validations/health";
import { listHealthForAdmin } from "@/server/services/health-service";

export const metadata = { title: "Health" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("health:manage");
  const raw = await searchParams;
  const query = parseAdminHealthQuery(raw);
  const { items, meta } = await listHealthForAdmin(user, query);
  const filtered = Boolean(query.q || query.kind || query.status !== "all");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Health</h1>
        <Link href="/admin/health/new" className={addLinkCls}><Plus size={16} aria-hidden="true" />Add listing</Link>
      </div>
      <ModuleNotice noun="Listing" notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter health listings">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search name, doctor, address…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All (not archived)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select name="kind" defaultValue={query.kind ?? ""} aria-label="Kind" className="h-10 rounded-lg border border-line px-3 text-sm">
          <option value="">All kinds</option>
          {HEALTH_KINDS.map((k) => <option key={k.slug} value={k.slug}>{k.label}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <EmptyRow>No listings found. {filtered ? "Try different filters." : "Add the first one."}</EmptyRow>
        ) : (
          <TableShell caption="Health listings" minWidth={760} heads={[{ label: "Listing" }, { label: "Kind" }, { label: "Phone" }, { label: "Status" }, { label: "Actions", right: true }]}>
            {items.map((h) => (
              <tr key={h.id}>
                <td className="px-4 py-3"><p className="font-medium text-forest-900">{h.name}</p><p className="text-xs text-ink-soft">{h.doctorName || h.address || "—"}</p></td>
                <td className="px-4 py-3 text-ink">{h.kindLabel}{h.open24x7 && <span className="ml-1 text-xs text-ink-soft">· 24 hr</span>}</td>
                <td className="px-4 py-3 text-ink">{h.phone || <span className="text-ink-soft">None</span>}</td>
                <td className="px-4 py-3"><Badge value={h.status} /></td>
                <td className="px-4 py-3"><StatusActions id={h.id} status={h.status} name={h.name} editHref={`/admin/health/${h.id}/edit`} changeStatus={changeHealthStatusAction} remove={deleteHealthAction} /></td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/health" params={{ q: query.q, status: query.status === "all" ? undefined : query.status, kind: query.kind }} labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
