import { createSlideAction } from "@/actions/home-slide";
import { SlideForm } from "@/components/admin/slides/slide-form";
import { requirePermission } from "@/lib/auth/dal";

export const metadata = { title: "Add slide" };

export default async function Page() {
  await requirePermission("slides:manage");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Add slide</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><SlideForm action={createSlideAction} /></div>
    </div>
  );
}