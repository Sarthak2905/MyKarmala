"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, undefined);
  return (
    <form action={action} className="mt-6 grid gap-4" noValidate>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required
          className="h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-forest-500" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required
          className="h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-forest-500" />
      </div>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}
      <button type="submit" disabled={pending}
        className="h-11 rounded-lg bg-forest-800 font-medium text-white transition-colors hover:bg-forest-700 disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
