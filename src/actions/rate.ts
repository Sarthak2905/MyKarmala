"use server";

import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth/dal";
import { parseRateForm } from "@/lib/validations/rate";
import { describeError, revalidatePublic } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import { objectIdSchema, type FormValues } from "@/lib/validations/business";
import * as rates from "@/server/services/rate-service";

export type RateFormState = { error?: string; fieldErrors?: Record<string, string>; values?: FormValues; saved?: boolean } | undefined;

/** Stays on the page and says "saved" in place, so entering the rates every morning is one screen and one click. */
export async function addRateAction(_prev: RateFormState, formData: FormData): Promise<RateFormState> {
  const parsed = parseRateForm(formData);
  try {
    const user = await authorize("gold-rates:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await rates.addRate(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Rate");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  revalidatePath("/admin/gold-rates");
  return { saved: true };
}

export async function deleteRateAction(formData: FormData) {
  const { redirect } = await import("next/navigation");
  let target = "/admin/gold-rates?notice=deleted";
  try {
    const user = await authorize("gold-rates:manage");
    const id = objectIdSchema.safeParse(formData.get("id"));
    if (!id.success) throw new NotFoundError("Rate");
    await rates.deleteRate(user, id.data);
    revalidatePublic();
  } catch (error) {
    target = `/admin/gold-rates?error=${describeError(error, "Rate").code}`;
  }
  redirect(target);
}
