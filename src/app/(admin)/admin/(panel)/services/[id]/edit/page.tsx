import { notFound } from "next/navigation";
import { updateServiceAction } from "@/actions/service";
import { ServiceForm } from "@/components/admin/services/service-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/service";
import { NotFoundError } from "@/server/errors";
import { getServiceForAdmin } from "@/server/services/service-service";

export const metadata = { title: "Edit service" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("services:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let service;
  try {
    service = await getServiceForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  if (service.status === "archived") notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Edit service</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6">
        <ServiceForm action={updateServiceAction.bind(null, service.id)} service={service} />
      </div>
    </div>
  );
}
