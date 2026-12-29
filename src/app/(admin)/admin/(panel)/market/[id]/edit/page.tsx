import { notFound } from "next/navigation";
import { updateClassifiedAction } from "@/actions/classified";
import { ClassifiedForm } from "@/components/admin/market/classified-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/classified";
import { NotFoundError } from "@/server/errors";
import { getClassifiedForAdmin } from "@/server/services/classified-service";

export const metadata = { title: "Edit buy & sell listing" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("classifieds:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let item;
  try {
    item = await getClassifiedForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  if (item.status === "archived") notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Edit buy &amp; sell listing</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><ClassifiedForm action={updateClassifiedAction.bind(null, item.id)} item={item} /></div>
    </div>
  );
}
