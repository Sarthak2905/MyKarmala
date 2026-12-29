"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { UserFormState } from "@/actions/user";
import { LinkCard } from "@/components/admin/users/link-card";
import { Field, ariaFor, inputCls, primaryBtn } from "@/components/admin/ui";
import { GRANTABLE_PERMISSIONS, ROLES, rolePermissions, roleLabels, type Permission } from "@/lib/permissions";
import type { UserDTO } from "@/server/repositories/user-repository";

const PERM_LABELS: Record<string, string> = {
  "businesses:manage": "Businesses", "services:manage": "Services", "news:manage": "News", "rentals:manage": "Rentals", "gold-rates:manage": "Gold rates", "advertisements:manage": "Advertisements",
};

type Props = { action: (prev: UserFormState, data: FormData) => Promise<UserFormState>; user?: UserDTO; isSelf?: boolean };

export function UserForm({ action, user, isSelf }: Props) {
  const [state, formAction, pending] = useActionState<UserFormState, FormData>(action, undefined);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(user);
  const role = v("role", user?.role ?? "");

  if (state?.created) {
    return (
      <div className="grid gap-4">
        <LinkCard result={state.created} title="Account created" />
        <Link href="/admin/users" className="grid h-11 w-fit place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Back to users</Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Full name *" error={errors.name}>
          <input id="name" name="name" required maxLength={120} defaultValue={v("name", user?.name)} className={inputCls} {...ariaFor(errors, "name")} />
        </Field>
        <Field id="email" label="Email *" error={errors.email} hint={isEdit ? "The email cannot be changed." : "They sign in with this."}>
          <input id="email" name="email" type="email" required={!isEdit} disabled={isEdit} autoComplete="off" defaultValue={v("email", user?.email)} className={`${inputCls} disabled:bg-gray-50`} {...ariaFor(errors, "email")} />
        </Field>
      </div>

      <Field id="role" label="Role *" error={errors.role} hint={isSelf ? "You cannot change your own role." : undefined}>
        <select key={role} id="role" name="role" required disabled={isSelf} defaultValue={role} className={inputCls} {...ariaFor(errors, "role")}>
          <option value="" disabled>Select a role</option>
          {ROLES.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
        </select>
      </Field>
      {isSelf && <input type="hidden" name="role" value={user?.role} />}

      <fieldset className="rounded-lg border border-line p-4" disabled={isSelf}>
        <legend className="px-1 text-sm font-medium text-ink">Extra access (optional)</legend>
        <p className="mb-3 text-xs text-ink-soft">Added on top of the role. Users, settings and logs can never be granted.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {GRANTABLE_PERMISSIONS.map((p: Permission) => {
            const byRole = role !== "" && (rolePermissions[role as keyof typeof rolePermissions] ?? []).includes(p);
            const checked = byRole || (user?.extraPermissions ?? []).includes(p);
            return (
              <label key={p} className="flex items-center gap-2 text-sm text-ink">
                <input key={`${p}-${role}`} type="checkbox" name="extraPermissions" value={p} defaultChecked={checked} disabled={byRole} className="h-4 w-4" />
                {PERM_LABELS[p] ?? p}{byRole && <span className="text-xs text-ink-soft">(included in role)</span>}
              </label>
            );
          })}
        </div>
      </fieldset>
      {isSelf && (user?.extraPermissions ?? []).map((p) => <input key={p} type="hidden" name="extraPermissions" value={p} />)}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={primaryBtn}>{pending ? "Saving…" : isEdit ? "Save changes" : "Create account"}</button>
        <Link href="/admin/users" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
