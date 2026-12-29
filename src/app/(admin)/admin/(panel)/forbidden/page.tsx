import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";

export const metadata = { title: "Access denied" };

export default async function ForbiddenPage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-md rounded-xl border border-line bg-white p-10 text-center">
      <h1 className="text-2xl font-bold text-forest-900">Access denied</h1>
      <p className="mt-2 text-sm text-ink-soft">Your role does not have permission to open that page.</p>
      <Link href="/admin/dashboard" className="mt-6 inline-block rounded-lg bg-forest-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-forest-700">Back to dashboard</Link>
    </div>
  );
}
