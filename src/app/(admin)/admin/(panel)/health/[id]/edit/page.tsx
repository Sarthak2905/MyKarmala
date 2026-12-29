import { notFound } from "next/navigation";
import { updateHealthAction } from "@/actions/health";
import { HealthForm } from "@/components/admin/health/health-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/health";
import { NotFoundError } from "@/server/errors";
import { getHealthForAdmin } from "@/server/services/health-service";

export const metadata = { title: "Edit health listing" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("health:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let item;
  try {
    item = await getHealthForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  if (item.status === "archived") notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Edit health listing</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><HealthForm action={updateHealthAction.bind(null, item.id)} item={item} /></div>
    </div>
  );
}
