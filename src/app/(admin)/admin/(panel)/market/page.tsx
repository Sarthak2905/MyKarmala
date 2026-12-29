import Link from "next/link";
import { Plus } from "lucide-react";
import { changeClassifiedStatusAction, deleteClassifiedAction, setClassifiedSaleStateAction } from "@/actions/classified";
import { Badge, EmptyRow, ModuleNotice, StatusActions, TableShell, addLinkCls, adminPageFirst as first, smallBtn } from "@/components/admin/ui";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { priceText } from "@/lib/classified-display";
import { CLASSIFIED_CATEGORIES } from "@/lib/constants";
import { ADMIN_STATUS_FILTERS } from "@/lib/validations/business";
import { parseAdminClassifiedQuery } from "@/lib/validations/classified";
import { listClassifiedsForAdmin } from "@/server/services/classified-service";

export const metadata = { title: "Buy & Sell" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("classifieds:manage");
  const raw = await searchParams;
  const query = parseAdminClassifiedQuery(raw);
  const { items, meta } = await listClassifiedsForAdmin(user, query);
  const filtered = Boolean(query.q || query.category || query.status !== "all");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Buy &amp; Sell</h1>
        <Link href="/admin/market/new" className={addLinkCls}><Plus size={16} aria-hidden="true" />Add listing</Link>
      </div>
      <ModuleNotice noun="Listing" notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter listings">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search title, locality…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All (not archived)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select name="category" defaultValue={query.category ?? ""} aria-label="Category" className="h-10 rounded-lg border border-line px-3 text-sm">
          <option value="">All categories</option>
          {CLASSIFIED_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <EmptyRow>No listings found. {filtered ? "Try different filters." : "Add the first one."}</EmptyRow>
        ) : (
          <TableShell caption="Buy and sell listings" minWidth={860} heads={[{ label: "Listing" }, { label: "Category" }, { label: "Price" }, { label: "Status" }, { label: "Sale" }, { label: "Actions", right: true }]}>
            {items.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3"><p className="font-medium text-forest-900">{c.title}</p><p className="text-xs text-ink-soft">{c.locality || c.phone || c.whatsapp || "No contact number"}</p></td>
                <td className="px-4 py-3 text-ink">{c.categoryLabel}</td>
                <td className="px-4 py-3 text-ink">{priceText(c.price, false)}</td>
                <td className="px-4 py-3"><Badge value={c.status} /></td>
                <td className="px-4 py-3"><Badge value={c.saleState} /></td>
                <td className="px-4 py-3">
                  <StatusActions id={c.id} status={c.status} name={c.title} editHref={`/admin/market/${c.id}/edit`} changeStatus={changeClassifiedStatusAction} remove={deleteClassifiedAction}>
                    {c.status !== "archived" && (
                      <form action={setClassifiedSaleStateAction}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="to" value={c.saleState === "available" ? "sold" : "available"} />
                        <button type="submit" className={smallBtn}>{c.saleState === "available" ? "Mark sold" : "Mark available"}</button>
                      </form>
                    )}
                  </StatusActions>
                </td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/market" params={{ q: query.q, status: query.status === "all" ? undefined : query.status, category: query.category }} labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
