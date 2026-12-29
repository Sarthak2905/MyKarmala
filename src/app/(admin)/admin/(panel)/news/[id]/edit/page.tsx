import { notFound } from "next/navigation";
import { updateNewsAction } from "@/actions/news";
import { NewsForm } from "@/components/admin/news/news-form";
import { requirePermission } from "@/lib/auth/dal";
import { objectIdSchema } from "@/lib/validations/news";
import { NotFoundError } from "@/server/errors";
import { getNewsForAdmin } from "@/server/services/news-service";

export const metadata = { title: "Edit story" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("news:manage");
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let story;
  try {
    story = await getNewsForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  if (story.status === "archived") notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-forest-900">Edit story</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6"><NewsForm action={updateNewsAction.bind(null, story.id)} story={story} /></div>
    </div>
  );
}
