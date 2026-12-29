import { notFound } from "next/navigation";
import { updateUserAction } from "@/actions/user";
import { ResetLinkButton } from "@/components/admin/users/reset-link-button";
import { UserForm } from "@/components/admin/users/user-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/user";
import { NotFoundError } from "@/server/errors";
import { getUserForAdmin } from "@/server/services/user-service";

export const metadata = { title: "Edit user" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePermission("users:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let user;
  try {
    user = await getUserForAdmin(me, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  return (
    <div className="grid max-w-3xl gap-6">
      <h1 className="text-2xl font-bold text-forest-900">Edit user</h1>
      <div className="rounded-xl border border-line bg-white p-6"><UserForm action={updateUserAction.bind(null, user.id)} user={user} isSelf={user.id === me.id} /></div>
      {user.isActive && (
        <section aria-label="Password" className="rounded-xl border border-line bg-white p-6">
          <h2 className="text-lg font-bold text-forest-900">Password</h2>
          <p className="mb-3 mt-1 text-sm text-ink-soft">If they forgot their password, create a one-time link and send it to them privately.</p>
          <ResetLinkButton userId={user.id} />
        </section>
      )}
    </div>
  );
}
