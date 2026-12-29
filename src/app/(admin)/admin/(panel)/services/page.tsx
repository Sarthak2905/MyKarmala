import Link from "next/link";
import { Plus } from "lucide-react";
import { changeServiceStatusAction, deleteServiceAction } from "@/actions/service";
import { ConfirmButton } from "@/components/admin/businesses/confirm-button";
import { ServiceNotice } from "@/components/admin/services/notice";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { SERVICE_CATEGORIES } from "@/lib/constants";
import { ADMIN_STATUS_FILTERS } from "@/lib/validations/business";
import { parseAdminServiceQuery } from "@/lib/validations/service";
import { listServicesForAdmin } from "@/server/services/service-service";
import type { ServiceDTO } from "@/types/service";

export const metadata = { title: "Services" };

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const badge: Record<string, string> = {
  published: "bg-forest-50 text-forest-800",
  draft: "bg-saffron-soft text-ink",
  archived: "bg-gray-100 text-ink-soft",
};
const small = "rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink hover:border-forest-500 hover:text-forest-800";

function RowActions({ s }: { s: ServiceDTO }) {
  const status = (to: string, text: string, extra?: Record<string, string>) => (
    <form action={changeServiceStatusAction}>
      <input type="hidden" name="id" value={s.id} />
      <input type="hidden" name="to" value={to} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className={small}>{text}</button>
    </form>
  );
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {s.status !== "archived" && <Link href={`/admin/services/${s.id}/edit`} className={small}>Edit</Link>}
      {s.status === "draft" && status("published", "Publish")}
      {s.status === "published" && status("draft", "Unpublish")}
      {s.status !== "archived" && status("archived", "Archive")}
      {s.status === "archived" && status("draft", "Restore", { from: "archived" })}
      {s.status === "archived" && (
        <form action={deleteServiceAction}>
          <input type="hidden" name="id" value={s.id} />
          <ConfirmButton message={`Delete "${s.providerName}" permanently? This cannot be undone.`} className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50">Delete</ConfirmButton>
        </form>
      )}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requirePermission("services:manage");
  const raw = await searchParams;
  const query = parseAdminServiceQuery(raw);
  const { items, meta } = await listServicesForAdmin(user, query);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Services</h1>
        <Link href="/admin/services/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-forest-800 px-4 text-sm font-medium text-white hover:bg-forest-700"><Plus size={16} aria-hidden="true" />Add service</Link>
      </div>

      <ServiceNotice notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter services">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search name, area…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All (not archived)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select name="category" defaultValue={query.category ?? ""} aria-label="Service type" className="h-10 rounded-lg border border-line px-3 text-sm">
          <option value="">All service types</option>
          {SERVICE_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <p className="p-10 text-center text-sm text-ink-soft">No services found. {query.q || query.status !== "all" || query.category ? "Try different filters." : "Add the first one."}</p>
        ) : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Services</caption>
            <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
              <tr><th scope="col" className="px-4 py-3">Provider</th><th scope="col" className="px-4 py-3">Type</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-forest-900">{s.providerName}</p>
                    <p className="text-xs text-ink-soft">{s.phone || s.whatsapp || "No contact number"}</p>
                  </td>
                  <td className="px-4 py-3 text-ink">{s.categoryLabel}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge[s.status]}`}>{s.status}</span></td>
                  <td className="px-4 py-3"><RowActions s={s} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/services" params={{ q: query.q, status: query.status === "all" ? undefined : query.status, category: query.category }}
        labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
