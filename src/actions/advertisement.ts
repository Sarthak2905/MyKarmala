"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth/dal";
import { adStatusTargetSchema, objectIdSchema, parseAdForm, parsePaymentForm } from "@/lib/validations/advertisement";
import { describeError, revalidatePublic, runRowAction } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as ads from "@/server/services/ad-service";
import type { BusinessFormState } from "@/actions/business";

export type AdFormState = BusinessFormState;
export type PaymentFormState = (NonNullable<BusinessFormState> & { saved?: boolean }) | undefined;

const BASE = "/admin/advertisements";
const row = { base: BASE, scope: "Advertisement", permission: "advertisements:manage" } as const;

export async function createAdAction(_prev: AdFormState, formData: FormData): Promise<AdFormState> {
  const parsed = parseAdForm(formData);
  try {
    const user = await authorize("advertisements:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await ads.createAd(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Advertisement");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=created`);
}

export async function updateAdAction(id: string, _prev: AdFormState, formData: FormData): Promise<AdFormState> {
  const parsed = parseAdForm(formData);
  try {
    const user = await authorize("advertisements:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Advertisement");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await ads.updateAd(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Advertisement");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=updated`);
}

export async function changeAdStatusAction(formData: FormData) {
  const to = adStatusTargetSchema.safeParse(formData.get("to"));
  await runRowAction(row, formData, async (id, user) => {
    if (!to.success) throw new NotFoundError("Status");
    await ads.changeAdStatus(user, id, to.data);
    return to.data === "active" ? "activated" : to.data === "paused" ? "paused" : "drafted";
  });
}

export async function deleteAdAction(formData: FormData) {
  await runRowAction(row, formData, async (id, user) => {
    await ads.deleteAd(user, id);
    return "deleted";
  });
}

/** Payments stay on the edit page so several can be recorded in a row. */
export async function addPaymentAction(id: string, _prev: PaymentFormState, formData: FormData): Promise<PaymentFormState> {
  const parsed = parsePaymentForm(formData);
  try {
    const user = await authorize("advertisements:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Advertisement");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await ads.recordPayment(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Advertisement");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePath(`${BASE}/${id}/edit`);
  revalidatePath(BASE);
  return { saved: true };
}

export async function removePaymentAction(formData: FormData) {
  const adId = objectIdSchema.safeParse(formData.get("id"));
  const paymentId = objectIdSchema.safeParse(formData.get("paymentId"));
  let target = adId.success ? `${BASE}/${adId.data}/edit?notice=payment_removed` : `${BASE}?error=notfound`;
  try {
    const user = await authorize("advertisements:manage");
    if (!adId.success || !paymentId.success) throw new NotFoundError("Payment");
    await ads.removePayment(user, adId.data, paymentId.data);
  } catch (error) {
    target = `${adId.success ? `${BASE}/${adId.data}/edit` : BASE}?error=${describeError(error, "Advertisement").code}`;
  }
  redirect(target);
}
