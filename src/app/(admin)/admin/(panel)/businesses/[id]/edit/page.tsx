import { notFound } from "next/navigation";
import { updateBusinessAction } from "@/actions/business";
import { BusinessForm } from "@/components/admin/businesses/business-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/business";
import { NotFoundError } from "@/server/errors";
import { getBusinessForAdmin, listCategoriesForAdmin } from "@/server/services/business-service";

export const metadata = { title: "Edit business" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("businesses:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let business;
  try {
    business = await getBusinessForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  if (business.status === "archived") notFound();
  const categories = await listCategoriesForAdmin(user);
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Edit business</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6">
        <BusinessForm action={updateBusinessAction.bind(null, business.id)} categories={categories} business={business} />
      </div>
    </div>
  );
}
