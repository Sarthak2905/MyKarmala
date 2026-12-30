import "server-only";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import { userCan } from "@/lib/permissions";
import { canTransition } from "@/lib/validations/business";
import { MAX_SLIDES, type AdminSlideQuery, type SlideInput } from "@/lib/validations/home-slide";
import type { BusinessStatus } from "@/types/business";
import type { HomeSlideDTO } from "@/types/home-slide";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/home-slide-repository";
import { discardImages, prepareImagesForSave } from "@/server/services/image-service";

/** Business rules for the home page slider. Every function re-checks the permission and works only inside the actor's village. */

function guard(actor: AuthUser) {
  if (!userCan(actor, "slides:manage")) throw new ForbiddenError();
}
async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}
const audit = (actor: AuthUser, villageId: string, action: string, id: string, summary: string) =>
  logActivity({ action, actor, villageId, entityType: "HomeSlide", entityId: id, summary });

/** The slider shows five photos, so a sixth published one would never be seen. Say so instead of hiding it silently. */
async function assertRoomToPublish(villageId: string, excludeId?: string) {
  const published = await repo.countPublishedSlides(villageId);
  const alreadyCounted = excludeId ? (await repo.findSlideById(villageId, excludeId))?.status === "published" : false;
  if (published - (alreadyCounted ? 1 : 0) >= MAX_SLIDES) throw new ConflictError(`The slider shows at most ${MAX_SLIDES} photos. Unpublish another one first.`);
}

export async function listSlidesForAdmin(actor: AuthUser, query: AdminSlideQuery) {
  guard(actor);
  const villageId = await villageOf(actor);
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 30 });
  const { items, total } = await repo.listAdminSlides(villageId, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export async function getSlideForAdmin(actor: AuthUser, id: string): Promise<HomeSlideDTO> {
  guard(actor);
  const item = await repo.findSlideById(await villageOf(actor), id);
  if (!item) throw new NotFoundError("Slide");
  return item;
}

export async function createSlide(actor: AuthUser, input: SlideInput): Promise<HomeSlideDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const { images } = await prepareImagesForSave({ villageId, module: "slides", existing: [], submitted: input.images });
  if (input.status === "published") {
    if (images.length === 0) throw new ValidationError({ images: "Add a photo before publishing." });
    await assertRoomToPublish(villageId);
  }
  const created = await repo.insertSlide(villageId, { ...input, images }, actor.id);
  await audit(actor, villageId, "slide.create", created.id, `Created slide "${created.title}"`);
  return created;
}

export async function updateSlide(actor: AuthUser, id: string, input: SlideInput): Promise<HomeSlideDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findSlideById(villageId, id);
  if (!existing) throw new NotFoundError("Slide");
  if (existing.status === "archived") throw new ConflictError("Restore this slide before editing it.");
  const prepared = await prepareImagesForSave({ villageId, module: "slides", recordId: existing.id, existing: existing.images, submitted: input.images });
  if (input.status === "published") {
    if (prepared.images.length === 0) throw new ValidationError({ images: "Add a photo before publishing." });
    await assertRoomToPublish(villageId, existing.id);
  }
  const { images: submitted, ...rest } = input;
  const updated = await repo.updateSlideById(villageId, existing.id, { ...rest, ...(submitted !== undefined ? { images: prepared.images } : {}) }, actor.id);
  if (!updated) throw new NotFoundError("Slide");
  await discardImages(prepared.removed);
  await audit(actor, villageId, "slide.update", updated.id, `Updated slide "${updated.title}"`);
  return updated;
}

const STATUS_ACTION: Record<BusinessStatus, string> = { published: "slide.publish", draft: "slide.unpublish", archived: "slide.archive" };

export async function changeSlideStatus(actor: AuthUser, id: string, to: BusinessStatus): Promise<HomeSlideDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findSlideById(villageId, id);
  if (!existing) throw new NotFoundError("Slide");
  if (!canTransition(existing.status, to)) throw new ConflictError(`A ${existing.status} slide cannot become ${to}.`);
  if (to === "published") {
    if (existing.images.length === 0) throw new ConflictError("Add a photo before publishing.");
    await assertRoomToPublish(villageId, existing.id);
  }
  const updated = await repo.updateSlideById(villageId, existing.id, { status: to }, actor.id);
  if (!updated) throw new NotFoundError("Slide");
  const action = existing.status === "archived" ? "slide.restore" : STATUS_ACTION[to];
  await audit(actor, villageId, action, updated.id, `${action.split(".")[1]} slide "${updated.title}"`);
  return updated;
}

export async function deleteSlide(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findSlideById(villageId, id);
  if (!existing) throw new NotFoundError("Slide");
  if (existing.status !== "archived") throw new ConflictError("Archive the slide first, then delete it.");
  if (!(await repo.deleteSlideById(villageId, existing.id))) throw new NotFoundError("Slide");
  await discardImages(existing.images.map((i) => i.key));
  await audit(actor, villageId, "slide.delete", existing.id, `Deleted slide "${existing.title}"`);
}