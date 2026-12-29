import Link from "next/link";
import { Plus } from "lucide-react";
import { changeRentalStatusAction, deleteRentalAction, setRentalAvailabilityAction } from "@/actions/rental";
import { Badge, EmptyRow, ModuleNotice, StatusActions, TableShell, addLinkCls, adminPageFirst as first, smallBtn } from "@/components/admin/ui";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { RENTAL_TYPES } from "@/lib/constants";
import { rupee } from "@/lib/format";
import { ADMIN_STATUS_FILTERS } from "@/lib/validations/business";
import { parseAdminRentalQuery } from "@/lib/validations/rental";
import { listRentalsForAdmin } from "@/server/services/rental-service";

export const metadata = { title: "Rentals" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("rentals:manage");
  const raw = await searchParams;
  const query = parseAdminRentalQuery(raw);
  const { items, meta } = await listRentalsForAdmin(user, query);
  const filtered = Boolean(query.q || query.type || query.status !== "all");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Rentals</h1>
        <Link href="/admin/rentals/new" className={addLinkCls}><Plus size={16} aria-hidden="true" />Add listing</Link>
      </div>
      <ModuleNotice noun="Listing" notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter rentals">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search title, area…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All (not archived)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select name="type" defaultValue={query.type ?? ""} aria-label="Type" className="h-10 rounded-lg border border-line px-3 text-sm">
          <option value="">All types</option>
          {RENTAL_TYPES.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <EmptyRow>No listings found. {filtered ? "Try different filters." : "Add the first one."}</EmptyRow>
        ) : (
          <TableShell caption="Rental listings" minWidth={820} heads={[{ label: "Listing" }, { label: "Type" }, { label: "Rent" }, { label: "Status" }, { label: "Availability" }, { label: "Actions", right: true }]}>
            {items.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3"><p className="font-medium text-forest-900">{r.title}</p><p className="text-xs text-ink-soft">{r.area || r.phone || r.whatsapp || "No contact number"}</p></td>
                <td className="px-4 py-3 text-ink">{r.typeLabel}</td>
                <td className="px-4 py-3 text-ink">{rupee(r.amount)}<span className="text-xs text-ink-soft"> / {r.unit}</span></td>
                <td className="px-4 py-3"><Badge value={r.status} /></td>
                <td className="px-4 py-3"><Badge value={r.availability} /></td>
                <td className="px-4 py-3">
                  <StatusActions id={r.id} status={r.status} name={r.title} editHref={`/admin/rentals/${r.id}/edit`} changeStatus={changeRentalStatusAction} remove={deleteRentalAction}>
                    {r.status !== "archived" && (
                      <form action={setRentalAvailabilityAction}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="to" value={r.availability === "available" ? "rented" : "available"} />
                        <button type="submit" className={smallBtn}>{r.availability === "available" ? "Mark rented" : "Mark available"}</button>
                      </form>
                    )}
                  </StatusActions>
                </td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/rentals" params={{ q: query.q, status: query.status === "all" ? undefined : query.status, type: query.type }} labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
