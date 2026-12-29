"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { site } from "@/lib/site";
import { objectIdSchema, parseUserForm, parseUserUpdateForm } from "@/lib/validations/user";
import { describeError, revalidatePublic } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as users from "@/server/services/user-service";
import type { FormValues } from "@/lib/validations/business";

const BASE = "/admin/users";

/** What the page shows ONCE after creating an account or a reset link. It is never stored or logged. */
export type LinkResult = { email: string; link: string; expiresAt: string };
export type UserFormState = { error?: string; fieldErrors?: Record<string, string>; values?: FormValues; created?: LinkResult } | undefined;
export type ResetLinkState = { error?: string; created?: LinkResult } | undefined;

function setupLink(token: string) {
  return `${site.url.replace(/\/+$/, "")}/admin/reset-password?token=${token}`;
}

export async function inviteUserAction(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const parsed = parseUserForm(formData);
  try {
    const user = await authorize("users:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    const { user: created, token, expiresAt } = await users.inviteUser(user, parsed.data);
    return { created: { email: created.email, link: setupLink(token), expiresAt: expiresAt.toISOString() } };
  } catch (error) {
    const d = describeError(error, "User");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
}

export async function updateUserAction(id: string, _prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const parsed = parseUserUpdateForm(formData);
  try {
    const user = await authorize("users:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("User");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await users.updateUser(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "User");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  redirect(`${BASE}?notice=updated`);
}

export async function setUserActiveAction(formData: FormData) {
  let target = `${BASE}?notice=updated`;
  try {
    const user = await authorize("users:manage");
    const id = objectIdSchema.safeParse(formData.get("id"));
    if (!id.success) throw new NotFoundError("User");
    const active = formData.get("active") === "on";
    await users.setUserActive(user, id.data, active);
    target = `${BASE}?notice=${active ? "activated" : "deactivated"}`;
    revalidatePublic();
  } catch (error) {
    target = `${BASE}?error=${describeError(error, "User").code}`;
  }
  redirect(target);
}

export async function createResetLinkAction(id: string, _prev: ResetLinkState): Promise<ResetLinkState> {
  try {
    const user = await authorize("users:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("User");
    const { user: target, token, expiresAt } = await users.createResetLink(user, id);
    return { created: { email: target.email, link: setupLink(token), expiresAt: expiresAt.toISOString() } };
  } catch (error) {
    return { error: describeError(error, "User").error };
  }
}
