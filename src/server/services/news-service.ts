import "server-only";
import { logActivity } from "@/lib/auth/audit";
import type { AuthUser } from "@/lib/auth/types";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import { userCan } from "@/lib/permissions";
import { generateUniqueSlug } from "@/lib/slug";
import { canTransition } from "@/lib/validations/business";
import type { AdminNewsQuery, NewsInput } from "@/lib/validations/news";
import type { BusinessStatus } from "@/types/business";
import type { NewsDTO } from "@/types/news";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/news-repository";
import { discardImages, prepareImagesForSave } from "@/server/services/image-service";

/** Business rules for news. Every function re-checks the permission and works only inside the actor's village. */

function guard(actor: AuthUser) {
  if (!userCan(actor, "news:manage")) throw new ForbiddenError();
}
async function villageOf(actor: AuthUser): Promise<string> {
  return actor.villageId ?? (await getDefaultVillage()).id;
}
const isDuplicateKey = (e: unknown) => (e as { code?: number })?.code === 11000;
const SLUG_TAKEN = "This web address is already used by another story.";

async function assertSlugFree(villageId: string, slug: string, excludeId?: string) {
  if (await repo.newsSlugExists(villageId, slug, excludeId)) throw new ConflictError(SLUG_TAKEN, "slug");
}
const audit = (actor: AuthUser, villageId: string, action: string, id: string, summary: string) =>
  logActivity({ action, actor, villageId, entityType: "News", entityId: id, summary });

export async function listNewsForAdmin(actor: AuthUser, query: AdminNewsQuery) {
  guard(actor);
  const villageId = await villageOf(actor);
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 20 });
  const { items, total } = await repo.listAdminNews(villageId, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export async function getNewsForAdmin(actor: AuthUser, id: string): Promise<NewsDTO> {
  guard(actor);
  const story = await repo.findNewsById(await villageOf(actor), id);
  if (!story) throw new NotFoundError("Story");
  return story;
}

export async function createNews(actor: AuthUser, input: NewsInput): Promise<NewsDTO> {
  guard(actor);
  const villageId = await villageOf(actor);

  let slug: string;
  if (input.slug) {
    await assertSlugFree(villageId, input.slug);
    slug = input.slug;
  } else {
    slug = await generateUniqueSlug(input.title, (s) => repo.newsSlugExists(villageId, s), { fallback: "news" });
  }

  const { images } = await prepareImagesForSave({ villageId, module: "news", existing: [], submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const created = await repo.insertNews(villageId, { ...rest, images, slug, publishedAt: input.status === "published" ? new Date() : null }, actor.id);
    await audit(actor, villageId, "news.create", created.id, `Created story "${created.title}"`);
    return created;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError(SLUG_TAKEN, "slug");
    throw error;
  }
}

export async function updateNews(actor: AuthUser, id: string, input: NewsInput): Promise<NewsDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findNewsById(villageId, id);
  if (!existing) throw new NotFoundError("Story");
  if (existing.status === "archived") throw new ConflictError("Restore this story before editing it.");

  // The web address stays the same unless an admin deliberately changes it, so shared links keep working.
  let slug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    await assertSlugFree(villageId, input.slug, existing.id);
    slug = input.slug;
  }

  // The publish date is when the story first went live; later edits and unpublish/republish never move it.
  const publishedAt = input.status === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const prepared = await prepareImagesForSave({ villageId, module: "news", recordId: existing.id, existing: existing.images, submitted: input.images });
  try {
    const { slug: _ignored, images: _submitted, ...rest } = input;
    const updated = await repo.updateNewsById(villageId, existing.id, { ...rest, ...(input.images !== undefined ? { images: prepared.images } : {}), slug, publishedAt }, actor.id);
    if (!updated) throw new NotFoundError("Story");
    await audit(actor, villageId, "news.update", updated.id, `Updated story "${updated.title}"`);
    await discardImages(prepared.removed);
    return updated;
  } catch (error) {
    if (isDuplicateKey(error)) throw new ConflictError(SLUG_TAKEN, "slug");
    throw error;
  }
}

const STATUS_ACTION: Record<BusinessStatus, string> = { published: "news.publish", draft: "news.unpublish", archived: "news.archive" };

export async function changeNewsStatus(actor: AuthUser, id: string, to: BusinessStatus): Promise<NewsDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findNewsById(villageId, id);
  if (!existing) throw new NotFoundError("Story");
  if (!canTransition(existing.status, to)) throw new ConflictError(`A ${existing.status} story cannot become ${to}.`);
  if (to === "published" && !existing.summary && !existing.body) throw new ConflictError("Write the story (or at least a summary) before publishing.");

  const publishedAt = to === "published" && !existing.publishedAt ? new Date() : existing.publishedAt ? new Date(existing.publishedAt) : null;
  const updated = await repo.updateNewsById(villageId, existing.id, { status: to, publishedAt }, actor.id);
  if (!updated) throw new NotFoundError("Story");
  const action = existing.status === "archived" ? "news.restore" : STATUS_ACTION[to];
  await audit(actor, villageId, action, updated.id, `${action.split(".")[1]} story "${updated.title}"`);
  return updated;
}

export async function setNewsFeatured(actor: AuthUser, id: string, featured: boolean): Promise<NewsDTO> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findNewsById(villageId, id);
  if (!existing) throw new NotFoundError("Story");
  if (existing.status === "archived") throw new ConflictError("Restore this story first.");
  const updated = await repo.updateNewsById(villageId, existing.id, { isFeatured: featured }, actor.id);
  if (!updated) throw new NotFoundError("Story");
  await audit(actor, villageId, featured ? "news.feature" : "news.unfeature", updated.id, `${featured ? "Featured" : "Unfeatured"} story "${updated.title}"`);
  return updated;
}

/** Permanent delete. Only archived stories can be deleted, so it is always a deliberate two-step. */
export async function deleteNews(actor: AuthUser, id: string): Promise<void> {
  guard(actor);
  const villageId = await villageOf(actor);
  const existing = await repo.findNewsById(villageId, id);
  if (!existing) throw new NotFoundError("Story");
  if (existing.status !== "archived") throw new ConflictError("Archive the story first, then delete it.");
  if (!(await repo.deleteNewsById(villageId, existing.id))) throw new NotFoundError("Story");
  await audit(actor, villageId, "news.delete", existing.id, `Deleted story "${existing.title}"`);
  await discardImages(existing.images.map((i) => i.key));
}
