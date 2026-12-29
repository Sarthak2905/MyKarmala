import "server-only";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import { userCan } from "@/lib/permissions";
import { generateUniqueSlug } from "@/lib/slug";
import { canTransition } from "@/lib/validations/business";
import type { AdminRentalQuery, RentalInput } from "@/lib/validations/rental";
import type { BusinessStatus } from "@/types/business";
import type { RentalDTO } from "@/types/rental";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/rental-repository";
import { discardImages, prepareImagesForSave } from "@/server/services/image-service";

/** Business rules for rental listings. Every function re-checks the permission and works only inside the actor's village. */

function guard(actor: AuthUser) {
  if (!userCan(actor, "rentals:manage")) throw new ForbiddenError();
}
async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}
const isDuplicateKey = (e: unknown) => (e as { code?: number })?.code === 11000;
const SLUG_TAKEN = "This web address is already used by another listing.";

async function assertSlugFree(villageId: string, slug: string, excludeId?: string) {
  if (await repo.rentalSlugExists(villageId, slug, excludeId)) throw new ConflictError(SLUG_TAKEN, "slug");
}
const audit = (actor: AuthUser, villageId: string, action: string, id: string, summary: string) =>
  logActivity({ action, actor, villageId, entityType: "Rental", entityId: id, summary });

export async function listRentalsForAdmin(actor: AuthUser, query: AdminRentalQuery) {
  guard(actor);
  const villageId = await villageOf(actor);
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 20 });
  const { items, total } = await repo.listAdminRentals(villageId, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export async function getRentalForAdmin(actor: AuthUser, id: string): Promise<RentalDTO> {
  guard(actor);
  const rental = await repo.findRentalById(await villageOf(actor), id);
  if (!rental) throw new NotFoundError("Listing");
  return rental;
}

export async function createRental(actor: AuthUser, input: RentalInput): Promise<RentalDTO> {
  guard(actor);
  const villageId = await villageOf(actor);

  let slug: string;
  if (input.slug) {
    await assertSlugFree(villageId, input.slug);
    slug = input.slug;
  } else {
    slug = await generateUniqueSlug(input.title, (s) => repo.rentalSlugExists(villageId, s), { fallback: "rental" });
  }

  const { images } = await prepareImagesForSave({ villageId, module: "rentals", existing: [], submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const created = await repo.insertRental(villageId, { ...rest, images, slug, publishedAt: input.status === "published" ? new Date() : null }, actor.id);
    await audit(actor, villageId, "rental.create", created.id, `Created listing "${created.title}"`);
    return created;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError(SLUG_TAKEN, "slug");
    throw error;
  }
}

export async function updateRental(actor: AuthUser, id: string, input: RentalInput): Promise<RentalDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findRentalById(villageId, id);
  if (!existing) throw new NotFoundError("Listing");
  if (existing.status === "archived") throw new ConflictError("Restore this listing before editing it.");

  let slug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    await assertSlugFree(villageId, input.slug, existing.id);
    slug = input.slug;
  }

  const publishedAt = input.status === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const prepared = await prepareImagesForSave({ villageId, module: "rentals", recordId: existing.id, existing: existing.images, submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const updated = await repo.updateRentalById(villageId, existing.id, { ...rest, ...(input.images !== undefined ? { images: prepared.images } : {}), slug, publishedAt }, actor.id);
    if (!updated) throw new NotFoundError("Listing");
    await audit(actor, villageId, "rental.update", updated.id, `Updated listing "${updated.title}"`);
    await discardImages(prepared.removed);
    return updated;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError(SLUG_TAKEN, "slug");
    throw error;
  }
}

const STATUS_ACTION: Record<BusinessStatus, string> = { published: "rental.publish", draft: "rental.unpublish", archived: "rental.archive" };

export async function changeRentalStatus(actor: AuthUser, id: string, to: BusinessStatus): Promise<RentalDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findRentalById(villageId, id);
  if (!existing) throw new NotFoundError("Listing");
  if (!canTransition(existing.status, to)) throw new ConflictError(`A ${existing.status} listing cannot become ${to}.`);
  if (to === "published" && !existing.phone && !existing.whatsapp) throw new ConflictError("Add a phone or WhatsApp number before publishing.");

  const publishedAt = to === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const updated = await repo.updateRentalById(villageId, existing.id, { status: to, publishedAt }, actor.id);
  if (!updated) throw new NotFoundError("Listing");
  const action = existing.status === "archived" ? "rental.restore" : STATUS_ACTION[to];
  await audit(actor, villageId, action, updated.id, `${action.split(".")[1]} listing "${updated.title}"`);
  return updated;
}

/** Mark a listing rented or available again. Rented listings stay visible (greyed) unless the visitor filters them out. */
export async function setRentalAvailability(actor: AuthUser, id: string, availability: "available" | "rented"): Promise<RentalDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findRentalById(villageId, id);
  if (!existing) throw new NotFoundError("Listing");
  if (existing.status === "archived") throw new ConflictError("Restore this listing first.");
  const updated = await repo.updateRentalById(villageId, existing.id, { availability }, actor.id);
  if (!updated) throw new NotFoundError("Listing");
  await audit(actor, villageId, `rental.${availability}`, updated.id, `Marked listing "${updated.title}" as ${availability}`);
  return updated;
}

export async function deleteRental(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findRentalById(villageId, id);
  if (!existing) throw new NotFoundError("Listing");
  if (existing.status !== "archived") throw new ConflictError("Archive the listing first, then delete it.");
  if (!(await repo.deleteRentalById(villageId, existing.id))) throw new NotFoundError("Listing");
  await audit(actor, villageId, "rental.delete", existing.id, `Deleted listing "${existing.title}"`);
  await discardImages(existing.images.map((i) => i.key));
}
