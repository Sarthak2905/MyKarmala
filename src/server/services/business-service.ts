import "server-only";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { userCan } from "@/lib/permissions";
import { generateUniqueSlug } from "@/lib/slug";
import { parsePagination } from "@/lib/pagination";
import { buildPageMeta } from "@/lib/pagination";
import { canTransition, type AdminBusinessQuery, type BusinessInput, type CategoryInput } from "@/lib/validations/business";
import type { BusinessDTO, BusinessStatus, CategoryDTO } from "@/types/business";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/business-repository";
import { discardImages, prepareImagesForSave } from "@/server/services/image-service";

/**
 * Business rules for businesses and their categories.
 * Every function re-checks the permission and works only inside the actor's village, no matter what the caller passes in.
 */

function guard(actor: AuthUser) {
  if (!userCan(actor, "businesses:manage")) throw new ForbiddenError();
}

async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}

const isDuplicateKey = (e: unknown) => (e as { code?: number })?.code === 11000;

async function assertUsableCategory(villageId: string, categoryId: string) {
  const category = await repo.findCategoryById(villageId, categoryId);
  if (!category || !category.isActive) throw new ValidationError({ categoryId: "Choose a category from the list." });
}

async function assertSlugFree(villageId: string, slug: string, excludeId?: string) {
  if (await repo.slugExists(villageId, slug, excludeId)) throw new ConflictError("This web address is already used by another business.", "slug");
}

const audit = (actor: AuthUser, villageId: string, action: string, id: string, summary: string) =>
  logActivity({ action, actor, villageId, entityType: "Business", entityId: id, summary });

// ---------- reads for the admin screens ----------

export async function listBusinessesForAdmin(actor: AuthUser, query: AdminBusinessQuery) {
  guard(actor);
  const villageId = await villageOf(actor);
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 20 });
  const { items, total } = await repo.listAdminBusinesses(villageId, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export async function getBusinessForAdmin(actor: AuthUser, id: string): Promise<BusinessDTO> {
  guard(actor);
  const business = await repo.findBusinessById(await villageOf(actor), id);
  if (!business) throw new NotFoundError("Business");
  return business;
}

export async function listCategoriesForAdmin(actor: AuthUser): Promise<CategoryDTO[]> {
  guard(actor);
  return repo.listCategories(await villageOf(actor));
}

// ---------- businesses ----------

export async function createBusiness(actor: AuthUser, input: BusinessInput): Promise<BusinessDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  await assertUsableCategory(villageId, input.categoryId);

  let slug: string;
  if (input.slug) {
    await assertSlugFree(villageId, input.slug);
    slug = input.slug;
  } else {
    slug = await generateUniqueSlug(input.name, (s) => repo.slugExists(villageId, s), { fallback: "business" });
  }

  const { images } = await prepareImagesForSave({ villageId, module: "businesses", existing: [], submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const created = await repo.insertBusiness(villageId, { ...rest, images, slug, publishedAt: input.status === "published" ? new Date() : null }, actor.id);
    await audit(actor, villageId, "business.create", created.id, `Created business "${created.name}"`);
    return created;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError("This web address is already used by another business.", "slug"); // lost a race with another admin
    throw error;
  }
}

export async function updateBusiness(actor: AuthUser, id: string, input: BusinessInput): Promise<BusinessDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findBusinessById(villageId, id);
  if (!existing) throw new NotFoundError("Business");
  if (existing.status === "archived") throw new ConflictError("Restore this business before editing it.");

  if (input.categoryId !== existing.categoryId) await assertUsableCategory(villageId, input.categoryId);

  // The web address stays the same unless an admin deliberately changes it, so published links keep working.
  let slug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    await assertSlugFree(villageId, input.slug, existing.id);
    slug = input.slug;
  }

  const publishedAt = input.status === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const prepared = await prepareImagesForSave({ villageId, module: "businesses", recordId: existing.id, existing: existing.images, submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const updated = await repo.updateBusinessById(villageId, existing.id, { ...rest, ...(input.images !== undefined ? { images: prepared.images } : {}), slug, publishedAt }, actor.id);
    if (!updated) throw new NotFoundError("Business");
    await audit(actor, villageId, "business.update", updated.id, `Updated business "${updated.name}"`);
    await discardImages(prepared.removed); // only after the save worked, so a failed save never loses a picture
    return updated;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError("This web address is already used by another business.", "slug");
    throw error;
  }
}

const STATUS_ACTION: Record<BusinessStatus, string> = { published: "business.publish", draft: "business.unpublish", archived: "business.archive" };

/** Publish, unpublish (back to draft), archive, or restore (archived back to draft). */
export async function changeBusinessStatus(actor: AuthUser, id: string, to: BusinessStatus): Promise<BusinessDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findBusinessById(villageId, id);
  if (!existing) throw new NotFoundError("Business");
  if (!canTransition(existing.status, to)) throw new ConflictError(`A ${existing.status} business cannot become ${to}.`);

  const publishedAt = to === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const updated = await repo.updateBusinessById(villageId, existing.id, { status: to, publishedAt }, actor.id);
  if (!updated) throw new NotFoundError("Business");
  const action = existing.status === "archived" ? "business.restore" : STATUS_ACTION[to];
  await audit(actor, villageId, action, updated.id, `${action.split(".")[1]} business "${updated.name}"`);
  return updated;
}

export async function setBusinessFeatured(actor: AuthUser, id: string, featured: boolean): Promise<BusinessDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findBusinessById(villageId, id);
  if (!existing) throw new NotFoundError("Business");
  const updated = await repo.updateBusinessById(villageId, existing.id, { isFeatured: featured }, actor.id);
  if (!updated) throw new NotFoundError("Business");
  await audit(actor, villageId, featured ? "business.feature" : "business.unfeature", updated.id, `${featured ? "Featured" : "Unfeatured"} business "${updated.name}"`);
  return updated;
}

/** Permanent delete. Only archived businesses can be deleted, so it is always a deliberate two-step. */
export async function deleteBusiness(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findBusinessById(villageId, id);
  if (!existing) throw new NotFoundError("Business");
  if (existing.status !== "archived") throw new ConflictError("Archive the business first, then delete it.");
  if (!(await repo.deleteBusinessById(villageId, existing.id))) throw new NotFoundError("Business");
  await audit(actor, villageId, "business.delete", existing.id, `Deleted business "${existing.name}"`);
  await discardImages(existing.images.map((i) => i.key));
}

// ---------- categories ----------

export async function createCategory(actor: AuthUser, input: CategoryInput): Promise<CategoryDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const slug = await generateUniqueSlug(input.name, (s) => repo.categorySlugExists(villageId, s), { fallback: "category" });
  try {
    const created = await repo.insertCategory(villageId, { name: input.name, slug, sortOrder: input.sortOrder, isActive: input.isActive });
    await logActivity({ action: "category.create", actor, villageId, entityType: "BusinessCategory", entityId: created.id, summary: `Created category "${created.name}"` });
    return created;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError("A category with this name already exists.", "name");
    throw error;
  }
}

export async function updateCategory(actor: AuthUser, id: string, input: CategoryInput): Promise<CategoryDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const updated = await repo.updateCategoryById(villageId, id, { name: input.name, sortOrder: input.sortOrder, isActive: input.isActive });
  if (!updated) throw new NotFoundError("Category");
  await logActivity({ action: "category.update", actor, villageId, entityType: "BusinessCategory", entityId: updated.id, summary: `Updated category "${updated.name}"` });
  return updated;
}

export async function deleteCategory(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findCategoryById(villageId, id);
  if (!existing) throw new NotFoundError("Category");
  if (await repo.categoryInUse(villageId, existing.id)) throw new ConflictError("This category still has businesses. Move or delete them first, or just hide the category.");
  if (!(await repo.deleteCategoryById(villageId, existing.id))) throw new NotFoundError("Category");
  await logActivity({ action: "category.delete", actor, villageId, entityType: "BusinessCategory", entityId: existing.id, summary: `Deleted category "${existing.name}"` });
}
