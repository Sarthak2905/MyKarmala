"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { statusTargetSchema } from "@/lib/validations/business";
import { objectIdSchema, parseServiceForm } from "@/lib/validations/service";
import { describeError, revalidatePublic } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as service from "@/server/services/service-service";
import type { BusinessFormState } from "@/actions/business";

export type ServiceFormState = BusinessFormState;

const SERVICES = "/admin/services";

export async function createServiceAction(_prev: ServiceFormState, formData: FormData): Promise<ServiceFormState> {
  const parsed = parseServiceForm(formData);
  try {
    const user = await authorize("services:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await service.createService(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Service");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${SERVICES}?notice=created`);
}

export async function updateServiceAction(id: string, _prev: ServiceFormState, formData: FormData): Promise<ServiceFormState> {
  const parsed = parseServiceForm(formData);
  try {
    const user = await authorize("services:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Service");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await service.updateService(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Service");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${SERVICES}?notice=updated`);
}

/** Runs a row action (publish, archive, delete...) and goes back to the list with a notice or error code. */
async function rowAction(formData: FormData, run: (id: string) => Promise<string>): Promise<never> {
  let target: string;
  try {
    await authorize("services:manage");
    const id = objectIdSchema.safeParse(formData.get("id"));
    if (!id.success) throw new NotFoundError("Service");
    target = `${SERVICES}?notice=${await run(id.data)}`;
    revalidatePublic();
  } catch (error) {
    target = `${SERVICES}?error=${describeError(error, "Service").code}`;
  }
  redirect(target);
}

export async function changeServiceStatusAction(formData: FormData) {
  const to = statusTargetSchema.safeParse(formData.get("to"));
  await rowAction(formData, async (id) => {
    if (!to.success) throw new NotFoundError("Status");
    const user = await authorize("services:manage");
    await service.changeServiceStatus(user, id, to.data);
    return to.data === "published" ? "published" : to.data === "archived" ? "archived" : formData.get("from") === "archived" ? "restored" : "unpublished";
  });
}

export async function deleteServiceAction(formData: FormData) {
  await rowAction(formData, async (id) => {
    const user = await authorize("services:manage");
    await service.deleteService(user, id);
    return "deleted";
  });
}
