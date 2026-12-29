import { notFound } from "next/navigation";
import { updateRentalAction } from "@/actions/rental";
import { RentalForm } from "@/components/admin/rentals/rental-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/rental";
import { NotFoundError } from "@/server/errors";
import { getRentalForAdmin } from "@/server/services/rental-service";

export const metadata = { title: "Edit listing" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("rentals:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let rental;
  try {
    rental = await getRentalForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  if (rental.status === "archived") notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Edit rental listing</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><RentalForm action={updateRentalAction.bind(null, rental.id)} rental={rental} /></div>
    </div>
  );
}
