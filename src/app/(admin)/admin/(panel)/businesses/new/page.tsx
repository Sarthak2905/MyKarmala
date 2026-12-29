import Link from "next/link";
import { createBusinessAction } from "@/actions/business";
import { BusinessForm } from "@/components/admin/businesses/business-form";
import { requirePermission } from "@/lib/auth/dal";
import { listCategoriesForAdmin } from "@/server/services/business-service";

export const metadata = { title: "Add business" };

export default async function Page() {
  const user = await requirePermission("businesses:manage");
  const categories = await listCategoriesForAdmin(user);
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add business</h1>
      {categories.filter((c) => c.isActive).length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-6 text-sm text-ink">Add a category first. <Link href="/admin/businesses/categories" className="font-medium text-forest-800 underline">Manage categories</Link></p>
      ) : (
        <div className="mt-6 rounded-xl border border-line bg-white p-6"><BusinessForm action={createBusinessAction} categories={categories} /></div>
      )}
    </div>
  );
}
