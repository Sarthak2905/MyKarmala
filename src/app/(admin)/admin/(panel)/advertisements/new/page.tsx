import { createAdAction } from "@/actions/advertisement";
import { AdForm } from "@/components/admin/ads/ad-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add advertisement" };

export default async function Page() {
  await requirePermission("advertisements:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add advertisement</h1>
      <p className="mt-1 text-sm text-ink-soft">It is saved as a draft. Add the banner picture, then press “Go live” on the list.</p>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><AdForm action={createAdAction} /></div>
    </div>
  );
}
