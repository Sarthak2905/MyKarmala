import { createRentalAction } from "@/actions/rental";
import { RentalForm } from "@/components/admin/rentals/rental-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add listing" };

export default async function Page() {
  await requirePermission("rentals:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add rental listing</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><RentalForm action={createRentalAction} /></div>
    </div>
  );
}
