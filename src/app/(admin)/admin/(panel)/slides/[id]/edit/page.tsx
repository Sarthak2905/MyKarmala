import { notFound } from "next/navigation";
import { updateSlideAction } from "@/actions/home-slide";
import { SlideForm } from "@/components/admin/slides/slide-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/home-slide";
import { NotFoundError } from "@/server/errors";
import { getSlideForAdmin } from "@/server/services/home-slide-service";

export const metadata = { title: "Edit slide" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("slides:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let item;
  try {
    item = await getSlideForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  if (item.status === "archived") notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Edit slide</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><SlideForm action={updateSlideAction.bind(null, item.id)} item={item} /></div>
    </div>
  );
}