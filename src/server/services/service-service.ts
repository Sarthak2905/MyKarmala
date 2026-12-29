import "server-only";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import { userCan } from "@/lib/permissions";
import { generateUniqueSlug } from "@/lib/slug";
import { canTransition } from "@/lib/validations/business";
import type { AdminServiceQuery, ServiceInput } from "@/lib/validations/service";
import type { BusinessStatus } from "@/types/business";
import type { ServiceDTO } from "@/types/service";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/service-repository";
import { discardImages, prepareImagesForSave } from "@/server/services/image-service";

/**
 * Business rules for service providers.
 * Every function re-checks the permission and works only inside the actor's village, no matter what the caller passes in.
 */

function guard(actor: AuthUser) {
  if (!userCan(actor, "services:manage")) throw new ForbiddenError();
}

async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}

const isDuplicateKey = (e: unknown) => (e as { code?: number })?.code === 11000;
const SLUG_TAKEN = "This web address is already used by another service.";

async function assertSlugFree(villageId: string, slug: string, excludeId?: string) {
  if (await repo.serviceSlugExists(villageId, slug, excludeId)) throw new ConflictError(SLUG_TAKEN, "slug");
}

const audit = (actor: AuthUser, villageId: string, action: string, id: string, summary: string) =>
  logActivity({ action, actor, villageId, entityType: "Service", entityId: id, summary });

export async function listServicesForAdmin(actor: AuthUser, query: AdminServiceQuery) {
  guard(actor);
  const villageId = await villageOf(actor);
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 20 });
  const { items, total } = await repo.listAdminServices(villageId, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export async function getServiceForAdmin(actor: AuthUser, id: string): Promise<ServiceDTO> {
  guard(actor);
  const service = await repo.findServiceById(await villageOf(actor), id);
  if (!service) throw new NotFoundError("Service");
  return service;
}

export async function createService(actor: AuthUser, input: ServiceInput): Promise<ServiceDTO> {
  guard(actor);
  const villageId = await villageOf(actor);

  let slug: string;
  if (input.slug) {
    await assertSlugFree(villageId, input.slug);
    slug = input.slug;
  } else {
    slug = await generateUniqueSlug(input.providerName, (s) => repo.serviceSlugExists(villageId, s), { fallback: "service" });
  }

  const { images } = await prepareImagesForSave({ villageId, module: "services", existing: [], submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const created = await repo.insertService(villageId, { ...rest, images, slug, publishedAt: input.status === "published" ? new Date() : null }, actor.id);
    await audit(actor, villageId, "service.create", created.id, `Created service "${created.providerName}"`);
    return created;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError(SLUG_TAKEN, "slug"); // lost a race with another admin
    throw error;
  }
}

export async function updateService(actor: AuthUser, id: string, input: ServiceInput): Promise<ServiceDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findServiceById(villageId, id);
  if (!existing) throw new NotFoundError("Service");
  if (existing.status === "archived") throw new ConflictError("Restore this service before editing it.");

  // The web address stays the same unless an admin deliberately changes it, so published links keep working.
  let slug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    await assertSlugFree(villageId, input.slug, existing.id);
    slug = input.slug;
  }

  const publishedAt = input.status === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const prepared = await prepareImagesForSave({ villageId, module: "services", recordId: existing.id, existing: existing.images, submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const updated = await repo.updateServiceById(villageId, existing.id, { ...rest, ...(input.images !== undefined ? { images: prepared.images } : {}), slug, publishedAt }, actor.id);
    if (!updated) throw new NotFoundError("Service");
    await audit(actor, villageId, "service.update", updated.id, `Updated service "${updated.providerName}"`);
    await discardImages(prepared.removed); // only after the save worked, so a failed save never loses a picture
    return updated;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError(SLUG_TAKEN, "slug");
    throw error;
  }
}

const STATUS_ACTION: Record<BusinessStatus, string> = { published: "service.publish", draft: "service.unpublish", archived: "service.archive" };

/** Publish, unpublish (back to draft), archive, or restore (archived back to draft). */
export async function changeServiceStatus(actor: AuthUser, id: string, to: BusinessStatus): Promise<ServiceDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findServiceById(villageId, id);
  if (!existing) throw new NotFoundError("Service");
  if (!canTransition(existing.status, to)) throw new ConflictError(`A ${existing.status} service cannot become ${to}.`);
  if (to === "published" && !existing.phone && !existing.whatsapp) throw new ConflictError("Add a phone or WhatsApp number before publishing.");

  const publishedAt = to === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const updated = await repo.updateServiceById(villageId, existing.id, { status: to, publishedAt }, actor.id);
  if (!updated) throw new NotFoundError("Service");
  const action = existing.status === "archived" ? "service.restore" : STATUS_ACTION[to];
  await audit(actor, villageId, action, updated.id, `${action.split(".")[1]} service "${updated.providerName}"`);
  return updated;
}

/** Permanent delete. Only archived services can be deleted, so it is always a deliberate two-step. */
export async function deleteService(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findServiceById(villageId, id);
  if (!existing) throw new NotFoundError("Service");
  if (existing.status !== "archived") throw new ConflictError("Archive the service first, then delete it.");
  if (!(await repo.deleteServiceById(villageId, existing.id))) throw new NotFoundError("Service");
  await audit(actor, villageId, "service.delete", existing.id, `Deleted service "${existing.providerName}"`);
  await discardImages(existing.images.map((i) => i.key));
}
