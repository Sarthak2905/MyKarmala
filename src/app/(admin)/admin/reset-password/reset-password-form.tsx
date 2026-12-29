"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction, type ResetState } from "@/actions/auth";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPasswordAction, undefined);

  if (state?.success) {
    return (
      <div className="mt-6 grid gap-4">
        <p role="status" className="rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800">Your password has been set. You can sign in now.</p>
        <Link href="/admin/login" className="grid h-11 place-items-center rounded-lg bg-forest-800 font-medium text-white transition-colors hover:bg-forest-700">Go to sign in</Link>
      </div>
    );
  }

  return (
    <form action={action} className="mt-6 grid gap-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12}
          className="h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-forest-500" />
      </div>
      <div>
        <label htmlFor="confirm" className="mb-1.5 block text-sm font-medium text-ink">Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required
          className="h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-forest-500" />
      </div>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}
      <button type="submit" disabled={pending}
        className="h-11 rounded-lg bg-forest-800 font-medium text-white transition-colors hover:bg-forest-700 disabled:opacity-60">
        {pending ? "Saving…" : "Set password"}
      </button>
    </form>
  );
}
