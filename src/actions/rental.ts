"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { statusTargetSchema } from "@/lib/validations/business";
import { objectIdSchema, parseRentalForm } from "@/lib/validations/rental";
import { describeError, revalidatePublic, runRowAction } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as rentals from "@/server/services/rental-service";
import type { BusinessFormState } from "@/actions/business";

export type RentalFormState = BusinessFormState;

const BASE = "/admin/rentals";
const row = { base: BASE, scope: "Listing", permission: "rentals:manage" } as const;

export async function createRentalAction(_prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const parsed = parseRentalForm(formData);
  try {
    const user = await authorize("rentals:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await rentals.createRental(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Listing");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=created`);
}

export async function updateRentalAction(id: string, _prev: RentalFormState, formData: FormData): Promise<RentalFormState> {
  const parsed = parseRentalForm(formData);
  try {
    const user = await authorize("rentals:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Listing");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await rentals.updateRental(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Listing");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=updated`);
}

export async function changeRentalStatusAction(formData: FormData) {
  const to = statusTargetSchema.safeParse(formData.get("to"));
  await runRowAction(row, formData, async (id, user) => {
    if (!to.success) throw new NotFoundError("Status");
    await rentals.changeRentalStatus(user, id, to.data);
    return to.data === "published" ? "published" : to.data === "archived" ? "archived" : formData.get("from") === "archived" ? "restored" : "unpublished";
  });
}

export async function setRentalAvailabilityAction(formData: FormData) {
  const to = formData.get("to") === "rented" ? "rented" : "available";
  await runRowAction(row, formData, async (id, user) => {
    await rentals.setRentalAvailability(user, id, to);
    return to === "rented" ? "rented" : "available";
  });
}

export async function deleteRentalAction(formData: FormData) {
  await runRowAction(row, formData, async (id, user) => {
    await rentals.deleteRental(user, id);
    return "deleted";
  });
}
