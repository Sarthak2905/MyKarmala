"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/dal";
import {
  objectIdSchema, parseBusinessForm, parseCategoryForm, statusTargetSchema, type FormValues,
} from "@/lib/validations/business";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import * as service from "@/server/services/business-service";

export type BusinessFormState = { error?: string; fieldErrors?: Record<string, string>; values?: FormValues } | undefined;

const BUSINESSES = "/admin/businesses";
const CATEGORIES = "/admin/businesses/categories";

/** Public pages are cached for a short time; this makes admin changes show up at once. */
function revalidatePublic() {
  revalidatePath("/", "layout");
}

/** Turn an error into something safe to show. Unknown errors are logged on the server, never shown. */
function describe(error: unknown): { error?: string; fieldErrors?: Record<string, string>; code: string } {
  if (error instanceof ValidationError) return { fieldErrors: error.fieldErrors, code: "invalid" };
  if (error instanceof ConflictError) return error.field ? { fieldErrors: { [error.field]: error.message }, code: "conflict" } : { error: error.message, code: "conflict" };
  if (error instanceof NotFoundError) return { error: "This item no longer exists.", code: "notfound" };
  if (error instanceof ForbiddenError || (error instanceof Error && (error.message === "Forbidden" || error.message === "Unauthorized"))) {
    return { error: "You do not have permission to do this.", code: "forbidden" };
  }
  console.error("Business action failed:", error instanceof Error ? error.name : "unknown");
  return { error: "Something went wrong. Please try again.", code: "failed" };
}

export async function createBusinessAction(_prev: BusinessFormState, formData: FormData): Promise<BusinessFormState> {
  const parsed = parseBusinessForm(formData);
  try {
    const user = await authorize("businesses:manage");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await service.createBusiness(user, parsed.data);
  } catch (error) {
    const d = describe(error);
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BUSINESSES}?notice=created`);
}

export async function updateBusinessAction(id: string, _prev: BusinessFormState, formData: FormData): Promise<BusinessFormState> {
  const parsed = parseBusinessForm(formData);
  try {
    const user = await authorize("businesses:manage");
    if (!objectIdSchema.safeParse(id).success) throw new NotFoundError("Business");
    if (!parsed.ok) return { fieldErrors: parsed.fieldErrors, values: parsed.values };
    await service.updateBusiness(user, id, parsed.data);
  } catch (error) {
    const d = describe(error);
    return { error: d.error, fieldErrors: d.fieldErrors, values: parsed.ok ? undefined : parsed.values };
  }
  revalidatePublic();
  redirect(`${BUSINESSES}?notice=updated`);
}

/** Runs a row action (publish, archive, delete...) and goes back to the list with a notice or error code. */
async function rowAction(formData: FormData, run: (id: string) => Promise<string>): Promise<never> {
  let target: string;
  try {
    await authorize("businesses:manage");
    const id = objectIdSchema.safeParse(formData.get("id"));
    if (!id.success) throw new NotFoundError("Business");
    target = `${BUSINESSES}?notice=${await run(id.data)}`;
    revalidatePublic();
  } catch (error) {
    target = `${BUSINESSES}?error=${describe(error).code}`;
  }
  redirect(target);
}

export async function changeStatusAction(formData: FormData) {
  const to = statusTargetSchema.safeParse(formData.get("to"));
  await rowAction(formData, async (id) => {
    if (!to.success) throw new NotFoundError("Status");
    const user = await authorize("businesses:manage");
    const before = to.data;
    await service.changeBusinessStatus(user, id, before);
    return before === "published" ? "published" : before === "archived" ? "archived" : formData.get("from") === "archived" ? "restored" : "unpublished";
  });
}

export async function toggleFeaturedAction(formData: FormData) {
  await rowAction(formData, async (id) => {
    const user = await authorize("businesses:manage");
    const make = formData.get("featured") === "true";
    await service.setBusinessFeatured(user, id, make);
    return make ? "featured" : "unfeatured";
  });
}

export async function deleteBusinessAction(formData: FormData) {
  await rowAction(formData, async (id) => {
    const user = await authorize("businesses:manage");
    await service.deleteBusiness(user, id);
    return "deleted";
  });
}

// ---------- categories ----------

async function categoryAction(run: () => Promise<string>): Promise<never> {
  let target: string;
  try {
    target = `${CATEGORIES}?notice=${await run()}`;
    revalidatePublic();
  } catch (error) {
    target = `${CATEGORIES}?error=${describe(error).code}`;
  }
  redirect(target);
}

export async function createCategoryAction(formData: FormData) {
  await categoryAction(async () => {
    const user = await authorize("businesses:manage");
    const parsed = parseCategoryForm(formData);
    if (!parsed.ok) throw new ValidationError(parsed.fieldErrors);
    await service.createCategory(user, parsed.data);
    return "category-created";
  });
}

export async function updateCategoryAction(formData: FormData) {
  await categoryAction(async () => {
    const user = await authorize("businesses:manage");
    const id = objectIdSchema.safeParse(formData.get("id"));
    if (!id.success) throw new NotFoundError("Category");
    const parsed = parseCategoryForm(formData);
    if (!parsed.ok) throw new ValidationError(parsed.fieldErrors);
    await service.updateCategory(user, id.data, parsed.data);
    return "category-updated";
  });
}

export async function deleteCategoryAction(formData: FormData) {
  await categoryAction(async () => {
    const user = await authorize("businesses:manage");
    const id = objectIdSchema.safeParse(formData.get("id"));
    if (!id.success) throw new NotFoundError("Category");
    await service.deleteCategory(user, id.data);
    return "category-deleted";
  });
}
