import { createNewsAction } from "@/actions/news";
import { NewsForm } from "@/components/admin/news/news-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add story" };

export default async function Page() {
  await requirePermission("news:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add story</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><NewsForm action={createNewsAction} /></div>
    </div>
  );
}
