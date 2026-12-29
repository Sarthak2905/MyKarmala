"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { statusTargetSchema } from "@/lib/validations/business";
import { objectIdSchema, parseClassifiedForm } from "@/lib/validations/classified";
import { describeError, revalidatePublic, runRowAction } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as classifieds from "@/server/services/classified-service";
import type { BusinessFormState } from "@/actions/business";

export type ClassifiedFormState = BusinessFormState;

const BASE = "/admin/market";
const row = { base: BASE, scope: "Listing", permission: "classifieds:manage" } as const;

export async function createClassifiedAction(_prev: ClassifiedFormState, formData: FormData): Promise<ClassifiedFormState> {
  const parsed = parseClassifiedForm(formData);
  try {
    const user = await authorize("classifieds:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await classifieds.createClassified(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Listing");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=created`);
}

export async function updateClassifiedAction(id: string, _prev: ClassifiedFormState, formData: FormData): Promise<ClassifiedFormState> {
  const parsed = parseClassifiedForm(formData);
  try {
    const user = await authorize("classifieds:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Listing");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await classifieds.updateClassified(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Listing");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=updated`);
}

export async function changeClassifiedStatusAction(formData: FormData) {
  const to = statusTargetSchema.safeParse(formData.get("to"));
  await runRowAction(row, formData, async (id, user) => {
    if (!to.success) throw new NotFoundError("Status");
    await classifieds.changeClassifiedStatus(user, id, to.data);
    return to.data === "published" ? "published" : to.data === "archived" ? "archived" : formData.get("from") === "archived" ? "restored" : "unpublished";
  });
}

export async function setClassifiedSaleStateAction(formData: FormData) {
  const to = formData.get("to") === "sold" ? "sold" : "available";
  await runRowAction(row, formData, async (id, user) => {
    await classifieds.setClassifiedSaleState(user, id, to);
    return to === "sold" ? "sold" : "available";
  });
}

export async function deleteClassifiedAction(formData: FormData) {
  await runRowAction(row, formData, async (id, user) => {
    await classifieds.deleteClassified(user, id);
    return "deleted";
  });
}
