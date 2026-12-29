import Link from "next/link";
import { Plus } from "lucide-react";
import { changeAdStatusAction, deleteAdAction } from "@/actions/advertisement";
import { ConfirmButton } from "@/components/admin/businesses/confirm-button";
import { Badge, EmptyRow, ModuleNotice, TableShell, addLinkCls, adminPageFirst as first, dangerBtn, smallBtn } from "@/components/admin/ui";
import { Pagination } from "@/components/shared/pagination";
import { effectiveAdStatus } from "@/lib/ad-rules";
import { requirePermission } from "@/lib/auth/dal";
import { AD_PLACEMENT_LABELS } from "@/lib/constants";
import { formatDate, rupee } from "@/lib/format";
import { AD_ADMIN_STATUS_FILTERS, AD_PAYMENT_FILTERS, parseAdminAdQuery } from "@/lib/validations/advertisement";
import { listAdsForAdmin } from "@/server/services/ad-service";
import type { AdStatus } from "@/types/advertisement";

export const metadata = { title: "Advertisements" };

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("advertisements:manage");
  const raw = await searchParams;
  const query = parseAdminAdQuery(raw);
  const now = new Date();
  const { items, meta } = await listAdsForAdmin(user, query, now);
  const filtered = Boolean(query.q || query.status !== "all" || query.payment !== "all");

  const move = (id: string, to: string, text: string) => (
    <form action={changeAdStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
      <button type="submit" className={smallBtn}>{text}</button>
    </form>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Advertisements</h1>
        <Link href="/admin/advertisements/new" className={addLinkCls}><Plus size={16} aria-hidden="true" />Add advertisement</Link>
      </div>
      <ModuleNotice noun="Advertisement" notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter advertisements">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search advertiser…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {AD_ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All statuses" : cap(s)}</option>)}
        </select>
        <select name="payment" defaultValue={query.payment} aria-label="Payment" className="h-10 rounded-lg border border-line px-3 text-sm">
          {AD_PAYMENT_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All payments" : cap(s)}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <EmptyRow>No advertisements found. {filtered ? "Try different filters." : "Add the first one."}</EmptyRow>
        ) : (
          <TableShell caption="Advertisements" minWidth={900} heads={[{ label: "Advertiser" }, { label: "Place" }, { label: "Runs" }, { label: "Status" }, { label: "Payment" }, { label: "Actions", right: true }]}>
            {items.map((a) => {
              const status: AdStatus = effectiveAdStatus(a.status, a.endDate, now);
              return (
                <tr key={a.id}>
                  <td className="px-4 py-3"><p className="font-medium text-forest-900">{a.advertiserName}</p><p className="text-xs text-ink-soft">{a.businessName || "—"}</p></td>
                  <td className="px-4 py-3 text-ink">{AD_PLACEMENT_LABELS[a.placement]}</td>
                  <td className="px-4 py-3 text-ink-soft">{formatDate(a.startDate)} – {formatDate(a.endDate)}</td>
                  <td className="px-4 py-3"><Badge value={status} /></td>
                  <td className="px-4 py-3"><Badge value={a.paymentStatus} /><p className="mt-1 text-xs text-ink-soft">{rupee(a.paidAmount)} of {rupee(a.amount)}</p></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <Link href={`/admin/advertisements/${a.id}/edit`} className={smallBtn}>Edit / payments</Link>
                      {(status === "draft" || status === "paused") && move(a.id, "active", status === "paused" ? "Resume" : "Go live")}
                      {status === "active" && move(a.id, "paused", "Pause")}
                      {(status === "paused" || status === "expired") && move(a.id, "draft", "Back to draft")}
                      {status !== "active" && (
                        <form action={deleteAdAction}>
                          <input type="hidden" name="id" value={a.id} />
                          <ConfirmButton message={`Delete the advertisement for "${a.advertiserName}" permanently, with its payment record? This cannot be undone.`} className={dangerBtn}>Delete</ConfirmButton>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </TableShell>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/advertisements" params={{ q: query.q, status: query.status === "all" ? undefined : query.status, payment: query.payment === "all" ? undefined : query.payment }} labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
