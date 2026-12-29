import { createServiceAction } from "@/actions/service";
import { ServiceForm } from "@/components/admin/services/service-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add service" };

export default async function Page() {
  await requirePermission("services:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add service</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><ServiceForm action={createServiceAction} /></div>
    </div>
  );
}
