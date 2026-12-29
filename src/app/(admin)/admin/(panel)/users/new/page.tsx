import { inviteUserAction } from "@/actions/user";
import { UserForm } from "@/components/admin/users/user-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add user" };

export default async function Page() {
  await requirePermission("users:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add user</h1>
      <p className="mt-1 text-sm text-ink-soft">You will get a one-time link to send them. They choose their own password. Nobody, including you, ever sees it.</p>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><UserForm action={inviteUserAction} /></div>
    </div>
  );
}
