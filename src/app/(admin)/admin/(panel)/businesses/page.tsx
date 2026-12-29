import Link from "next/link";
import { Plus } from "lucide-react";
import { changeStatusAction, deleteBusinessAction, toggleFeaturedAction } from "@/actions/business";
import { ConfirmButton } from "@/components/admin/businesses/confirm-button";
import { Notice } from "@/components/admin/businesses/notice";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { parseAdminBusinessQuery, ADMIN_STATUS_FILTERS } from "@/lib/validations/business";
import { listBusinessesForAdmin, listCategoriesForAdmin } from "@/server/services/business-service";
import type { BusinessDTO } from "@/types/business";

export const metadata = { title: "Businesses" };

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const badge: Record<string, string> = {
  published: "bg-forest-50 text-forest-800",
  draft: "bg-saffron-soft text-ink",
  archived: "bg-gray-100 text-ink-soft",
};
const small = "rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink hover:border-forest-500 hover:text-forest-800";

function RowActions({ b }: { b: BusinessDTO }) {
  const status = (to: string, text: string, extra?: Record<string, string>) => (
    <form action={changeStatusAction}>
      <input type="hidden" name="id" value={b.id} />
      <input type="hidden" name="to" value={to} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className={small}>{text}</button>
    </form>
  );
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {b.status !== "archived" && <Link href={`/admin/businesses/${b.id}/edit`} className={small}>Edit</Link>}
      {b.status === "draft" && status("published", "Publish")}
      {b.status === "published" && status("draft", "Unpublish")}
      {b.status !== "archived" && (
        <form action={toggleFeaturedAction}>
          <input type="hidden" name="id" value={b.id} />
          <input type="hidden" name="featured" value={String(!b.isFeatured)} />
          <button type="submit" className={small}>{b.isFeatured ? "Unfeature" : "Feature"}</button>
        </form>
      )}
      {b.status !== "archived" && status("archived", "Archive")}
      {b.status === "archived" && status("draft", "Restore", { from: "archived" })}
      {b.status === "archived" && (
        <form action={deleteBusinessAction}>
          <input type="hidden" name="id" value={b.id} />
          <ConfirmButton message={`Delete "${b.name}" permanently? This cannot be undone.`} className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50">Delete</ConfirmButton>
        </form>
      )}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requirePermission("businesses:manage");
  const raw = await searchParams;
  const query = parseAdminBusinessQuery(raw);
  const [{ items, meta }, categories] = await Promise.all([listBusinessesForAdmin(user, query), listCategoriesForAdmin(user)]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Businesses</h1>
        <div className="flex gap-2">
          <Link href="/admin/businesses/categories" className="grid h-10 place-items-center rounded-lg border border-line px-4 text-sm text-ink hover:border-forest-500">Categories</Link>
          <Link href="/admin/businesses/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-forest-800 px-4 text-sm font-medium text-white hover:bg-forest-700"><Plus size={16} aria-hidden="true" />Add business</Link>
        </div>
      </div>

      <Notice notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter businesses">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search name, area…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All (not archived)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select name="category" defaultValue={query.categoryId ?? ""} aria-label="Category" className="h-10 rounded-lg border border-line px-3 text-sm">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <p className="p-10 text-center text-sm text-ink-soft">No businesses found. {query.q || query.status !== "all" || query.categoryId ? "Try different filters." : "Add the first one."}</p>
        ) : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Businesses</caption>
            <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
              <tr><th scope="col" className="px-4 py-3">Name</th><th scope="col" className="px-4 py-3">Category</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-forest-900">{b.name}{b.isFeatured && <span className="ml-2 rounded-full bg-saffron-soft px-2 py-0.5 text-xs">Featured</span>}</p>
                    <p className="text-xs text-ink-soft">{b.area || "—"}</p>
                  </td>
                  <td className="px-4 py-3 text-ink">{b.categoryName || "—"}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge[b.status]}`}>{b.status}</span></td>
                  <td className="px-4 py-3"><RowActions b={b} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/businesses" params={{ q: query.q, status: query.status === "all" ? undefined : query.status, category: query.categoryId }}
        labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
