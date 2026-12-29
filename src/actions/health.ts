"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { statusTargetSchema } from "@/lib/validations/business";
import { objectIdSchema, parseHealthForm } from "@/lib/validations/health";
import { describeError, revalidatePublic, runRowAction } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as health from "@/server/services/health-service";
import type { BusinessFormState } from "@/actions/business";

export type HealthFormState = BusinessFormState;

const BASE = "/admin/health";
const row = { base: BASE, scope: "Listing", permission: "health:manage" } as const;

export async function createHealthAction(_prev: HealthFormState, formData: FormData): Promise<HealthFormState> {
  const parsed = parseHealthForm(formData);
  try {
    const user = await authorize("health:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await health.createHealth(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Listing");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=created`);
}

export async function updateHealthAction(id: string, _prev: HealthFormState, formData: FormData): Promise<HealthFormState> {
  const parsed = parseHealthForm(formData);
  try {
    const user = await authorize("health:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Listing");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await health.updateHealth(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Listing");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=updated`);
}

export async function changeHealthStatusAction(formData: FormData) {
  const to = statusTargetSchema.safeParse(formData.get("to"));
  await runRowAction(row, formData, async (id, user) => {
    if (!to.success) throw new NotFoundError("Status");
    await health.changeHealthStatus(user, id, to.data);
    return to.data === "published" ? "published" : to.data === "archived" ? "archived" : formData.get("from") === "archived" ? "restored" : "unpublished";
  });
}

export async function deleteHealthAction(formData: FormData) {
  await runRowAction(row, formData, async (id, user) => {
    await health.deleteHealth(user, id);
    return "deleted";
  });
}
