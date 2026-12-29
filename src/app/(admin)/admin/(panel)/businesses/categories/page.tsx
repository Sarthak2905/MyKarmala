import Link from "next/link";
import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from "@/actions/business";
import { ConfirmButton } from "@/components/admin/businesses/confirm-button";
import { Notice } from "@/components/admin/businesses/notice";
import { requirePermission } from "@/lib/auth/dal";
import { listCategoriesForAdmin } from "@/server/services/business-service";

export const metadata = { title: "Business categories" };

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const input = "h-10 rounded-lg border border-line px-3 text-sm outline-none focus:border-forest-500";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requirePermission("businesses:manage");
  const raw = await searchParams;
  const categories = await listCategoriesForAdmin(user);
  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-forest-900">Business categories</h1>
        <Link href="/admin/businesses" className="text-sm text-forest-800 hover:underline">Back to businesses</Link>
      </div>
      <Notice notice={first(raw.notice)} error={first(raw.error)} />

      <form action={createCategoryAction} className="mt-6 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-white p-4">
        <div>
          <label htmlFor="new-name" className="mb-1.5 block text-sm font-medium text-ink">New category</label>
          <input id="new-name" name="name" required minLength={2} maxLength={80} className={`${input} w-64`} />
        </div>
        <div>
          <label htmlFor="new-order" className="mb-1.5 block text-sm font-medium text-ink">Order</label>
          <input id="new-order" name="sortOrder" type="number" min={0} max={9999} defaultValue={categories.length + 1} className={`${input} w-24`} />
        </div>
        <button type="submit" className="h-10 rounded-lg bg-forest-800 px-4 text-sm font-medium text-white hover:bg-forest-700">Add</button>
      </form>

      <ul className="mt-6 divide-y divide-line rounded-xl border border-line bg-white">
        {categories.length === 0 && <li className="p-6 text-center text-sm text-ink-soft">No categories yet.</li>}
        {categories.map((c) => (
          <li key={c.id} className="flex flex-wrap items-end gap-3 p-4">
            <form action={updateCategoryAction} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={c.id} />
              <div>
                <label htmlFor={`name-${c.id}`} className="mb-1 block text-xs text-ink-soft">Name</label>
                <input id={`name-${c.id}`} name="name" defaultValue={c.name} required minLength={2} maxLength={80} className={`${input} w-56`} />
              </div>
              <div>
                <label htmlFor={`order-${c.id}`} className="mb-1 block text-xs text-ink-soft">Order</label>
                <input id={`order-${c.id}`} name="sortOrder" type="number" min={0} max={9999} defaultValue={c.sortOrder} className={`${input} w-20`} />
              </div>
              <label className="flex h-10 items-center gap-2 text-sm text-ink">
                <input type="hidden" name="isActive" value="off" />
                <input type="checkbox" name="isActive" defaultChecked={c.isActive} className="size-4 accent-forest-800" />Visible
              </label>
              <button type="submit" className="h-10 rounded-lg border border-line px-3 text-sm font-medium hover:border-forest-500">Save</button>
            </form>
            <form action={deleteCategoryAction}>
              <input type="hidden" name="id" value={c.id} />
              <ConfirmButton message={`Delete category "${c.name}"?`} className="h-10 rounded-lg border border-red-200 px-3 text-sm font-medium text-red-700 hover:bg-red-50">Delete</ConfirmButton>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
