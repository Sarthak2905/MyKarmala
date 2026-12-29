import { createHealthAction } from "@/actions/health";
import { HealthForm } from "@/components/admin/health/health-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add health listing" };

export default async function Page() {
  await requirePermission("health:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add health listing</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><HealthForm action={createHealthAction} /></div>
    </div>
  );
}
