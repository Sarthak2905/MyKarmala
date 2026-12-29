import Link from "next/link";
import { Plus } from "lucide-react";
import { changeContactStatusAction, deleteContactAction } from "@/actions/contact";
import { Badge, EmptyRow, ModuleNotice, StatusActions, TableShell, addLinkCls, adminPageFirst as first } from "@/components/admin/ui";
import { Pagination } from "@/components/shared/pagination";
import { requirePermission } from "@/lib/auth/dal";
import { CONTACT_CATEGORIES, areaLabel } from "@/lib/constants";
import { ADMIN_STATUS_FILTERS } from "@/lib/validations/business";
import { parseAdminContactQuery } from "@/lib/validations/contact";
import { listContactsForAdmin } from "@/server/services/contact-service";

export const metadata = { title: "Important Contacts" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("contacts:manage");
  const raw = await searchParams;
  const query = parseAdminContactQuery(raw);
  const { items, meta } = await listContactsForAdmin(user, query);
  const filtered = Boolean(query.q || query.category || query.status !== "all");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Important Contacts</h1>
        <Link href="/admin/contacts/new" className={addLinkCls}><Plus size={16} aria-hidden="true" />Add contact</Link>
      </div>
      <ModuleNotice noun="Contact" notice={first(raw.notice)} error={first(raw.error)} />

      <form method="get" className="mt-6 flex flex-wrap gap-3" role="search" aria-label="Filter contacts">
        <input name="q" defaultValue={query.q ?? ""} placeholder="Search name, address, phone…" aria-label="Search" className="h-10 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500 sm:w-64" />
        <select name="status" defaultValue={query.status} aria-label="Status" className="h-10 rounded-lg border border-line px-3 text-sm">
          {ADMIN_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s === "all" ? "All (not archived)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select name="category" defaultValue={query.category ?? ""} aria-label="Type" className="h-10 rounded-lg border border-line px-3 text-sm">
          <option value="">All types</option>
          {CONTACT_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-forest-500">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {items.length === 0 ? (
          <EmptyRow>No contacts found. {filtered ? "Try different filters." : "Add the first one."}</EmptyRow>
        ) : (
          <TableShell caption="Important contacts" minWidth={760} heads={[{ label: "Contact" }, { label: "Type" }, { label: "Phone" }, { label: "Status" }, { label: "Actions", right: true }]}>
            {items.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3"><p className="font-medium text-forest-900">{c.name}</p><p className="text-xs text-ink-soft">{areaLabel(c.gaon) || c.address || "—"}</p></td>
                <td className="px-4 py-3 text-ink">{c.categoryLabel}</td>
                <td className="px-4 py-3 text-ink">{c.phone || c.phone2 || <span className="text-ink-soft">None</span>}</td>
                <td className="px-4 py-3"><Badge value={c.status} /></td>
                <td className="px-4 py-3"><StatusActions id={c.id} status={c.status} name={c.name} editHref={`/admin/contacts/${c.id}/edit`} changeStatus={changeContactStatusAction} remove={deleteContactAction} /></td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Pagination meta={meta} basePath="/admin/contacts" params={{ q: query.q, status: query.status === "all" ? undefined : query.status, category: query.category }} labels={{ prev: "Previous", next: "Next", page: (p, t) => `Page ${p} of ${t}` }} />
    </div>
  );
}
