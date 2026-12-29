import Link from "next/link";
import { Leaf } from "lucide-react";
import { isResetTokenUsable } from "@/lib/auth/password-reset";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata = { title: "Set password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token: raw } = await searchParams;
  const token = typeof raw === "string" ? raw : "";
  const usable = await isResetTokenUsable(token);
  return (
    <main className="grid min-h-screen place-items-center bg-forest-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-8 shadow-lift">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-800 text-white"><Leaf size={20} aria-hidden="true" /></span>
          <div className="leading-tight">
            <p className="font-bold text-forest-900">Jeur Local Hub</p>
            <p className="text-xs text-ink-soft">Admin panel</p>
          </div>
        </div>
        <h1 className="mt-6 text-2xl font-bold text-forest-900">Set your password</h1>
        {usable ? (
          <>
            <p className="mt-1 text-sm text-ink-soft">Choose a password of at least 12 characters.</p>
            <ResetPasswordForm token={token} />
          </>
        ) : (
          <>
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">This link is invalid or has expired. Ask your administrator for a new one.</p>
            <Link href="/admin/login" className="mt-6 inline-block text-sm font-medium text-forest-800 hover:underline">Go to sign in</Link>
          </>
        )}
      </div>
    </main>
  );
}
