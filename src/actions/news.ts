"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import { objectIdSchema, parseNewsForm } from "@/lib/validations/news";
import { statusTargetSchema } from "@/lib/validations/business";
import { describeError, revalidatePublic, runRowAction } from "@/server/action-helpers";
import { NotFoundError } from "@/server/errors";
import * as news from "@/server/services/news-service";
import type { BusinessFormState } from "@/actions/business";

export type NewsFormState = BusinessFormState;

const BASE = "/admin/news";
const row = { base: BASE, scope: "Story", permission: "news:manage" } as const;

export async function createNewsAction(_prev: NewsFormState, formData: FormData): Promise<NewsFormState> {
  const parsed = parseNewsForm(formData);
  try {
    const user = await authorize("news:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await news.createNews(user, parsed.data);
  } catch (error) {
    const d = describeError(error, "Story");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=created`);
}

export async function updateNewsAction(id: string, _prev: NewsFormState, formData: FormData): Promise<NewsFormState> {
  const parsed = parseNewsForm(formData);
  try {
    const user = await authorize("news:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Story");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await news.updateNews(user, id, parsed.data);
  } catch (error) {
    const d = describeError(error, "Story");
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BASE}?notice=updated`);
}

export async function changeNewsStatusAction(formData: FormData) {
  const to = statusTargetSchema.safeParse(formData.get("to"));
  await runRowAction(row, formData, async (id, user) => {
    if (!to.success) throw new NotFoundError("Status");
    await news.changeNewsStatus(user, id, to.data);
    return to.data === "published" ? "published" : to.data === "archived" ? "archived" : formData.get("from") === "archived" ? "restored" : "unpublished";
  });
}

export async function toggleNewsFeaturedAction(formData: FormData) {
  await runRowAction(row, formData, async (id, user) => {
    const on = formData.get("featured") === "on";
    await news.setNewsFeatured(user, id, on);
    return on ? "featured" : "unfeatured";
  });
}

export async function deleteNewsAction(formData: FormData) {
  await runRowAction(row, formData, async (id, user) => {
    await news.deleteNews(user, id);
    return "deleted";
  });
}
