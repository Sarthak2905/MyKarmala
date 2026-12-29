import { notFound } from "next/navigation";
import { updateContactAction } from "@/actions/contact";
import { ContactForm } from "@/components/admin/contacts/contact-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/contact";
import { NotFoundError } from "@/server/errors";
import { getContactForAdmin } from "@/server/services/contact-service";

export const metadata = { title: "Edit contact" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("contacts:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let item;
  try {
    item = await getContactForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  if (item.status === "archived") notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Edit contact</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><ContactForm action={updateContactAction.bind(null, item.id)} item={item} /></div>
    </div>
  );
}
