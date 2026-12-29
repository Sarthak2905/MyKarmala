import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { News } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdminNewsQuery, NewsInput, PublicNewsQuery } from "@/lib/validations/news";
import type { BusinessStatus, Paged } from "@/types/business";
import type { NewsDTO } from "@/types/news";
import { toImageDTOs } from "@/server/storage/image-dto";
import { HOME_NEWS_SORT, NEWS_SORT, buildAdminNewsFilter, buildPublicNewsFilter } from "./content-queries";

/** Data access for news. EVERY function takes a villageId and puts it in the query. */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const vid = (villageId: string) => new Types.ObjectId(villageId);

type RawNews = {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  summary?: string;
  body?: string;
  category: string;
  authorName?: string;
  images?: { key?: string; width?: number; height?: number }[];
  status: BusinessStatus;
  isFeatured?: boolean;
  publishedAt?: Date | null;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: Date;
  updatedAt: Date;
};

const toDTO = (d: RawNews): NewsDTO => ({
  id: String(d._id),
  slug: d.slug,
  title: d.title,
  summary: d.summary ?? "",
  body: d.body ?? "",
  category: d.category,
  authorName: d.authorName ?? "",
  images: toImageDTOs(d.images),
  status: d.status,
  isFeatured: d.isFeatured ?? false,
  publishedAt: d.publishedAt ? d.publishedAt.toISOString() : null,
  seoTitle: d.seoTitle ?? "",
  seoDescription: d.seoDescription ?? "",
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

// ----- public reads -----

export async function listPublicNews(villageId: string, query: Pick<PublicNewsQuery, "q" | "category">, pg: Pagination): Promise<Paged<NewsDTO>> {
  await connectDB();
  const filter = buildPublicNewsFilter(villageId, query);
  const [docs, total] = await Promise.all([News.find(filter).sort(NEWS_SORT).skip(pg.skip).limit(pg.limit).lean(), News.countDocuments(filter)]);
  return { items: (docs as unknown as RawNews[]).map(toDTO), total };
}

/** Newest stories of any of the given categories (reading corner, farm news). */
export async function listNewsByCategories(villageId: string, categories: readonly string[], limit: number): Promise<NewsDTO[]> {
  await connectDB();
  const filter = { ...buildPublicNewsFilter(villageId, {}), category: { $in: [...categories] } };
  const docs = await News.find(filter).sort(NEWS_SORT).limit(limit).lean();
  return (docs as unknown as RawNews[]).map(toDTO);
}

/** Homepage: featured stories first, then the newest. */
export async function listHomeNews(villageId: string, limit: number): Promise<NewsDTO[]> {
  await connectDB();
  const docs = await News.find(buildPublicNewsFilter(villageId, {})).sort(HOME_NEWS_SORT).limit(limit).lean();
  return (docs as unknown as RawNews[]).map(toDTO);
}

export async function getPublicNewsBySlug(villageId: string, slug: string): Promise<NewsDTO | null> {
  await connectDB();
  const doc = await News.findOne({ villageId: vid(villageId), slug, status: "published" }).lean();
  return doc ? toDTO(doc as unknown as RawNews) : null;
}

export async function listRelatedNews(villageId: string, category: string, excludeId: string, limit = 3): Promise<NewsDTO[]> {
  await connectDB();
  const xid = oid(excludeId);
  if (!xid) return [];
  const docs = await News.find({ villageId: vid(villageId), status: "published", category, _id: { $ne: xid } }).sort(NEWS_SORT).limit(limit).lean();
  return (docs as unknown as RawNews[]).map(toDTO);
}

export async function listNewsSitemap(villageId: string, limit: number): Promise<{ slug: string; updatedAt: string }[]> {
  await connectDB();
  const docs = await News.find({ villageId: vid(villageId), status: "published" }).sort(NEWS_SORT).limit(limit).select("slug updatedAt").lean();
  return (docs as unknown as RawNews[]).map((d) => ({ slug: d.slug, updatedAt: d.updatedAt.toISOString() }));
}

// ----- admin reads -----

export async function listAdminNews(villageId: string, query: AdminNewsQuery, pg: Pagination): Promise<Paged<NewsDTO>> {
  await connectDB();
  const filter = buildAdminNewsFilter(villageId, query);
  const [docs, total] = await Promise.all([News.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(pg.skip).limit(pg.limit).lean(), News.countDocuments(filter)]);
  return { items: (docs as unknown as RawNews[]).map(toDTO), total };
}

export async function findNewsById(villageId: string, id: string): Promise<NewsDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await News.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as RawNews) : null;
}

export async function newsSlugExists(villageId: string, slug: string, excludeId?: string): Promise<boolean> {
  await connectDB();
  const ex = excludeId ? oid(excludeId) : null;
  return Boolean(await News.exists({ villageId: vid(villageId), slug, ...(ex ? { _id: { $ne: ex } } : {}) }));
}

// ----- admin writes -----

export type NewsWrite = Omit<NewsInput, "slug" | "status"> & { slug: string; status: BusinessStatus; publishedAt: Date | null };

export async function insertNews(villageId: string, data: NewsWrite, actorId: string): Promise<NewsDTO> {
  await connectDB();
  const doc = await News.create({ ...data, villageId: vid(villageId), createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as RawNews);
}

export async function updateNewsById(villageId: string, id: string, data: Partial<NewsWrite>, actorId: string): Promise<NewsDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await News.findOneAndUpdate({ _id, villageId: vid(villageId) }, { $set: { ...data, updatedBy: new Types.ObjectId(actorId) } }, { returnDocument: "after", runValidators: true }).lean();
  return doc ? toDTO(doc as unknown as RawNews) : null;
}

export async function deleteNewsById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return (await News.deleteOne({ _id, villageId: vid(villageId) })).deletedCount === 1;
}
