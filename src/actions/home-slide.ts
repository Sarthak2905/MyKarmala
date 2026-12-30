"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { statusTargetSchema } from "@/lib/validations/business";
import { objectIdSchema, parseSlideForm } from "@/lib/validations/home-slide";
import { describeError, revalidatePublic, runRowAction } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as slide from "@/server/services/home-slide-service";
import type { BusinessFormState } from "@/actions/business";

export type SlideFormState = BusinessFormState;

const BASE = "/admin/slides";
const row = { base: BASE, scope: "Slide", permission: "slides:manage" } as const;

export async function createSlideAction(_prev: SlideFormState, formData: FormData): Promise<SlideFormState> {
  const parsed = parseSlideForm(formData);
  try {
    const user = await authorize("slides:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await slide.createSlide(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Slide");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=created`);
}

export async function updateSlideAction(id: string, _prev: SlideFormState, formData: FormData): Promise<SlideFormState> {
  const parsed = parseSlideForm(formData);
  try {
    const user = await authorize("slides:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Slide");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await slide.updateSlide(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Slide");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=updated`);
}

export async function changeSlideStatusAction(formData: FormData) {
  const to = statusTargetSchema.safeParse(formData.get("to"));
  await runRowAction(row, formData, async (id, user) => {
    if (!to.success) throw new NotFoundError("Status");
    await slide.changeSlideStatus(user, id, to.data);
    return to.data === "published" ? "published" : to.data === "archived" ? "archived" : formData.get("from") === "archived" ? "restored" : "unpublished";
  });
}

export async function deleteSlideAction(formData: FormData) {
  await runRowAction(row, formData, async (id, user) => {
    await slide.deleteSlide(user, id);
    return "deleted";
  });
}