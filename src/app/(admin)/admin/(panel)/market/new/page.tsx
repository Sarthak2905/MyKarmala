import { createClassifiedAction } from "@/actions/classified";
import { ClassifiedForm } from "@/components/admin/market/classified-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add buy & sell listing" };

export default async function Page() {
  await requirePermission("classifieds:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add buy &amp; sell listing</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><ClassifiedForm action={createClassifiedAction} /></div>
    </div>
  );
}
