import Link from "next/link";
import { Plus } from "lucide-react";
import { changeNewsStatusAction, deleteNewsAction, toggleNewsFeaturedAction } from "@/actions/news";
import { Badge, EmptyRow, ModuleNotice, StatusActions, TableShell, addLinkCls, adminPageFirst as first, smallBtn } from "@/components/admin/ui";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { NEWS_CATEGORIES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { ADMIN_STATUS_FILTERS } from "@/lib/validations/business";
import { parseAdminNewsQuery } from "@/lib/validations/news";
import { listNewsForAdmin } from "@/server/services/news-service";

export const metadata = { title: "News" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("news:manage");
  const raw = await searchParams;
  const query = parseAdminNewsQuery(raw);
  const { items, meta } = await listNewsForAdmin(user, query);
  const filtered = Boolean(query.q || query.category || query.status !== "all");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">News</h1>
        <Link href="/admin/news/new" className={addLinkCls}><Plus size={16} aria-hidden="true" />Add story</Link>
      </div>
      <ModuleNotice noun="Story" notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter news">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search headline…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All (not archived)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select name="category" defaultValue={query.category ?? ""} aria-label="Category" className="h-10 rounded-lg border border-line px-3 text-sm">
          <option value="">All categories</option>
          {NEWS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <EmptyRow>No stories found. {filtered ? "Try different filters." : "Add the first one."}</EmptyRow>
        ) : (
          <TableShell caption="News stories" heads={[{ label: "Headline" }, { label: "Category" }, { label: "Status" }, { label: "Published" }, { label: "Actions", right: true }]}>
            {items.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3"><p className="font-medium text-forest-900">{s.title}</p>{s.isFeatured && <p className="text-xs text-saffron-700">★ Featured</p>}</td>
                <td className="px-4 py-3 text-ink">{s.category}</td>
                <td className="px-4 py-3"><Badge value={s.status} /></td>
                <td className="px-4 py-3 text-ink-soft">{s.publishedAt ? formatDate(s.publishedAt) : "–"}</td>
                <td className="px-4 py-3">
                  <StatusActions id={s.id} status={s.status} name={s.title} editHref={`/admin/news/${s.id}/edit`} changeStatus={changeNewsStatusAction} remove={deleteNewsAction}>
                    {s.status !== "archived" && (
                      <form action={toggleNewsFeaturedAction}>
                        <input type="hidden" name="id" value={s.id} />
                        {!s.isFeatured && <input type="hidden" name="featured" value="on" />}
                        <button type="submit" className={smallBtn}>{s.isFeatured ? "Unfeature" : "Feature"}</button>
                      </form>
                    )}
                  </StatusActions>
                </td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/news" params={{ q: query.q, status: query.status === "all" ? undefined : query.status, category: query.category }} labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
