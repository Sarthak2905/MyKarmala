import { createContactAction } from "@/actions/contact";
import { ContactForm } from "@/components/admin/contacts/contact-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add contact" };

export default async function Page() {
  await requirePermission("contacts:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add contact</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><ContactForm action={createContactAction} /></div>
    </div>
  );
}
