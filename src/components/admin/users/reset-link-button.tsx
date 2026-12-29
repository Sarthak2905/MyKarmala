"use client";

import { useActionState } from "react";
import { createResetLinkAction, type ResetLinkState } from "@/actions/user";
import { LinkCard } from "@/components/admin/users/link-card";
import { smallBtn } from "@/components/admin/ui";

export function ResetLinkButton({ userId }: { userId: string }) {
  const [state, formAction, pending] = useActionState<ResetLinkState, FormData>(createResetLinkAction.bind(null, userId), undefined);
  return (
    <div className="grid gap-3">
      <form action={formAction}>
        <button type="submit" disabled={pending} className={smallBtn} onClick={(e) => { if (!window.confirm("Create a new password link? Any older link stops working.")) e.preventDefault(); }}>
          {pending ? "Creating…" : "New password link"}
        </button>
      </form>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state?.created && <LinkCard result={state.created} title="Password link created" />}
    </div>
  );
}
