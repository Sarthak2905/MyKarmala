import Link from "next/link";
import { Plus } from "lucide-react";
import { changeSlideStatusAction, deleteSlideAction } from "@/actions/home-slide";
import { Badge, EmptyRow, ModuleNotice, StatusActions, TableShell, addLinkCls, adminPageFirst as first } from "@/components/admin/ui";
import { MediaImage } from "@/components/shared/media-image";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { ADMIN_STATUS_FILTERS } from "@/lib/validations/business";
import { MAX_SLIDES, parseAdminSlideQuery } from "@/lib/validations/home-slide";
import { listSlidesForAdmin } from "@/server/services/home-slide-service";

export const metadata = { title: "Home Slider" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("slides:manage");
  const raw = await searchParams;
  const query = parseAdminSlideQuery(raw);
  const { items, meta } = await listSlidesForAdmin(user, query);
  const filtered = Boolean(query.q || query.status !== "all");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Home Slider</h1>
        <Link href="/admin/slides/new" className={addLinkCls}><Plus size={16} aria-hidden="true" />Add slide</Link>
      </div>
      <p className="mt-2 text-sm text-ink-soft">These photos slide at the top of the home page. The first {MAX_SLIDES} published photos are shown, in the order you set.</p>
      <ModuleNotice noun="Slide" notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter slides">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search name…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All (not archived)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <EmptyRow>No slides found. {filtered ? "Try different filters." : "Add the first photo."}</EmptyRow>
        ) : (
          <TableShell caption="Home slider photos" minWidth={640} heads={[{ label: "Photo" }, { label: "Order" }, { label: "Status" }, { label: "Actions", right: true }]}>
            {items.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md bg-forest-50">{s.images[0]?.thumbUrl && <MediaImage src={s.images[0].thumbUrl} alt={s.title} sizes="80px" />}</div>
                    <p className="font-medium text-forest-900">{s.title}</p>
                  </div>
                </td>
                <td className="px-4 py-3 text-ink">{s.sortOrder}</td>
                <td className="px-4 py-3"><Badge value={s.status} /></td>
                <td className="px-4 py-3"><StatusActions id={s.id} status={s.status} name={s.title} editHref={`/admin/slides/${s.id}/edit`} changeStatus={changeSlideStatusAction} remove={deleteSlideAction} /></td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/slides" params={{ q: query.q, status: query.status === "all" ? undefined : query.status }} labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}