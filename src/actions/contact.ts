"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { statusTargetSchema } from "@/lib/validations/business";
import { objectIdSchema, parseContactForm } from "@/lib/validations/contact";
import { describeError, revalidatePublic, runRowAction } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as contact from "@/server/services/contact-service";
import type { BusinessFormState } from "@/actions/business";

export type ContactFormState = BusinessFormState;

const BASE = "/admin/contacts";
const row = { base: BASE, scope: "Contact", permission: "contacts:manage" } as const;

export async function createContactAction(_prev: ContactFormState, formData: FormData): Promise<ContactFormState> {
  const parsed = parseContactForm(formData);
  try {
    const user = await authorize("contacts:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await contact.createContact(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Contact");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=created`);
}

export async function updateContactAction(id: string, _prev: ContactFormState, formData: FormData): Promise<ContactFormState> {
  const parsed = parseContactForm(formData);
  try {
    const user = await authorize("contacts:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Contact");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await contact.updateContact(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Contact");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=updated`);
}

export async function changeContactStatusAction(formData: FormData) {
  const to = statusTargetSchema.safeParse(formData.get("to"));
  await runRowAction(row, formData, async (id, user) => {
    if (!to.success) throw new NotFoundError("Status");
    await contact.changeContactStatus(user, id, to.data);
    return to.data === "published" ? "published" : to.data === "archived" ? "archived" : formData.get("from") === "archived" ? "restored" : "unpublished";
  });
}

export async function deleteContactAction(formData: FormData) {
  await runRowAction(row, formData, async (id, user) => {
    await contact.deleteContact(user, id);
    return "deleted";
  });
}
