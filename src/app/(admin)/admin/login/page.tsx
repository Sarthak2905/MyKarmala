import { redirect } from "next/navigation";
import { Leaf } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/dal";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/admin/dashboard");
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
        <h1 className="mt-6 text-2xl font-bold text-forest-900">Sign in</h1>
        <p className="mt-1 text-sm text-ink-soft">Authorised staff only.</p>
        <LoginForm />
      </div>
    </main>
  );
}
