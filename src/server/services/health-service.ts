import "server-only";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import { userCan } from "@/lib/permissions";
import { generateUniqueSlug } from "@/lib/slug";
import { canTransition } from "@/lib/validations/business";
import type { AdminHealthQuery, HealthInput } from "@/lib/validations/health";
import type { BusinessStatus } from "@/types/business";
import type { HealthDTO } from "@/types/health";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/health-repository";
import { discardImages, prepareImagesForSave } from "@/server/services/image-service";

/** Business rules for health listings. Every function re-checks the permission and works only inside the actor's village. */

function guard(actor: AuthUser) {
  if (!userCan(actor, "health:manage")) throw new ForbiddenError();
}
async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}
const isDuplicateKey = (e: unknown) => (e as { code?: number })?.code === 11000;
const SLUG_TAKEN = "This web address is already used by another listing.";

async function assertSlugFree(villageId: string, slug: string, excludeId?: string) {
  if (await repo.healthSlugExists(villageId, slug, excludeId)) throw new ConflictError(SLUG_TAKEN, "slug");
}
const audit = (actor: AuthUser, villageId: string, action: string, id: string, summary: string) =>
  logActivity({ action, actor, villageId, entityType: "HealthListing", entityId: id, summary });

export async function listHealthForAdmin(actor: AuthUser, query: AdminHealthQuery) {
  guard(actor);
  const villageId = await villageOf(actor);
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 20 });
  const { items, total } = await repo.listAdminHealth(villageId, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export async function getHealthForAdmin(actor: AuthUser, id: string): Promise<HealthDTO> {
  guard(actor);
  const item = await repo.findHealthById(await villageOf(actor), id);
  if (!item) throw new NotFoundError("Listing");
  return item;
}

export async function createHealth(actor: AuthUser, input: HealthInput): Promise<HealthDTO> {
  guard(actor);
  const villageId = await villageOf(actor);

  let slug: string;
  if (input.slug) {
    await assertSlugFree(villageId, input.slug);
    slug = input.slug;
  } else {
    slug = await generateUniqueSlug(input.name, (s) => repo.healthSlugExists(villageId, s), { fallback: "health" });
  }

  const { images } = await prepareImagesForSave({ villageId, module: "health", existing: [], submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const created = await repo.insertHealth(villageId, { ...rest, images, slug, publishedAt: input.status === "published" ? new Date() : null }, actor.id);
    await audit(actor, villageId, "health.create", created.id, `Created health listing "${created.name}"`);
    return created;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError(SLUG_TAKEN, "slug");
    throw error;
  }
}

export async function updateHealth(actor: AuthUser, id: string, input: HealthInput): Promise<HealthDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findHealthById(villageId, id);
  if (!existing) throw new NotFoundError("Listing");
  if (existing.status === "archived") throw new ConflictError("Restore this listing before editing it.");

  let slug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    await assertSlugFree(villageId, input.slug, existing.id);
    slug = input.slug;
  }

  const publishedAt = input.status === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const prepared = await prepareImagesForSave({ villageId, module: "health", recordId: existing.id, existing: existing.images, submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const updated = await repo.updateHealthById(villageId, existing.id, { ...rest, ...(input.images !== undefined ? { images: prepared.images } : {}), slug, publishedAt }, actor.id);
    if (!updated) throw new NotFoundError("Listing");
    await audit(actor, villageId, "health.update", updated.id, `Updated health listing "${updated.name}"`);
    await discardImages(prepared.removed);
    return updated;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError(SLUG_TAKEN, "slug");
    throw error;
  }
}

const STATUS_ACTION: Record<BusinessStatus, string> = { published: "health.publish", draft: "health.unpublish", archived: "health.archive" };

export async function changeHealthStatus(actor: AuthUser, id: string, to: BusinessStatus): Promise<HealthDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findHealthById(villageId, id);
  if (!existing) throw new NotFoundError("Listing");
  if (!canTransition(existing.status, to)) throw new ConflictError(`A ${existing.status} listing cannot become ${to}.`);
  if (to === "published" && !existing.phone) throw new ConflictError("Add a phone number before publishing.");

  const publishedAt = to === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const updated = await repo.updateHealthById(villageId, existing.id, { status: to, publishedAt }, actor.id);
  if (!updated) throw new NotFoundError("Listing");
  const action = existing.status === "archived" ? "health.restore" : STATUS_ACTION[to];
  await audit(actor, villageId, action, updated.id, `${action.split(".")[1]} health listing "${updated.name}"`);
  return updated;
}

export async function deleteHealth(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findHealthById(villageId, id);
  if (!existing) throw new NotFoundError("Listing");
  if (existing.status !== "archived") throw new ConflictError("Archive the listing first, then delete it.");
  if (!(await repo.deleteHealthById(villageId, existing.id))) throw new NotFoundError("Listing");
  await audit(actor, villageId, "health.delete", existing.id, `Deleted health listing "${existing.name}"`);
  await discardImages(existing.images.map((i) => i.key));
}
