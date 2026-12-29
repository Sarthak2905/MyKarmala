import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { Business, BusinessCategory } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdminBusinessQuery, BusinessInput, PublicBusinessQuery } from "@/lib/validations/business";
import type { BusinessDTO, BusinessStatus, CategoryDTO, Paged } from "@/types/business";
import { toImageDTOs } from "@/server/storage/image-dto";
import { NAME_COLLATION, buildAdminFilter, buildPublicFilter, sortSpec } from "./business-queries";

/**
 * Data access for businesses and categories. EVERY function takes a villageId and puts it in the query,
 * so one village can never read or change another village's data, even if an id is guessed.
 */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);

type RawBusiness = {
  _id: Types.ObjectId;
  slug: string;
  name: string;
  categoryId: Types.ObjectId;
  description?: string;
  ownerName?: string;
  address?: string;
  area?: string;
  gaon?: string;
  phone?: string;
  whatsapp?: string;
  openingHours?: string;
  mapsUrl?: string;
  images?: { key?: string; width?: number; height?: number }[];
  status: BusinessStatus;
  isFeatured?: boolean;
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
type RawCategory = { _id: Types.ObjectId; slug: string; name: string; sortOrder?: number; isActive?: boolean };

const toCategoryDTO = (c: RawCategory): CategoryDTO => ({ id: String(c._id), slug: c.slug, name: c.name, sortOrder: c.sortOrder ?? 0, isActive: c.isActive ?? true });

/** One extra query for all categories of the page (not one per row). */
async function withCategories(villageId: string, docs: RawBusiness[]): Promise<BusinessDTO[]> {
  const ids = [...new Set(docs.map((d) => String(d.categoryId)))].map((id) => new Types.ObjectId(id));
  const cats = ids.length ? ((await BusinessCategory.find({ villageId: new Types.ObjectId(villageId), _id: { $in: ids } }).lean()) as unknown as RawCategory[]) : [];
  const byId = new Map(cats.map((c) => [String(c._id), c]));
  return docs.map((d) => {
    const cat = byId.get(String(d.categoryId));
    return {
      id: String(d._id),
      slug: d.slug,
      name: d.name,
      categoryId: String(d.categoryId),
      categoryName: cat?.name ?? "",
      categorySlug: cat?.slug ?? "",
      description: d.description ?? "",
      ownerName: d.ownerName ?? "",
      address: d.address ?? "",
      area: d.area ?? "",
      gaon: d.gaon ?? "",
      phone: d.phone ?? "",
      whatsapp: d.whatsapp ?? "",
      openingHours: d.openingHours ?? "",
      mapsUrl: d.mapsUrl ?? "",
      images: toImageDTOs(d.images),
      status: d.status,
      isFeatured: d.isFeatured ?? false,
      publishedAt: d.publishedAt ? d.publishedAt.toISOString() : null,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    };
  });
}

// ---------- public reads ----------

export async function listPublicBusinesses(villageId: string, query: PublicBusinessQuery, pg: Pagination): Promise<Paged<BusinessDTO>> {
  await connectDB();
  let categoryId: Types.ObjectId | undefined;
  if (query.category) {
    const cat = await BusinessCategory.findOne({ villageId: new Types.ObjectId(villageId), slug: query.category, isActive: true }).select("_id").lean();
    if (!cat) return { items: [], total: 0 };
    categoryId = cat._id as Types.ObjectId;
  }
  const filter = buildPublicFilter(villageId, { q: query.q, categoryId, gaon: query.gaon });
  let find = Business.find(filter).sort(sortSpec(query.sort)).skip(pg.skip).limit(pg.limit);
  if (query.sort === "name") find = find.collation(NAME_COLLATION);
  const [docs, total] = await Promise.all([find.lean(), Business.countDocuments(filter)]);
  return { items: await withCategories(villageId, docs as unknown as RawBusiness[]), total };
}

export async function getPublicBusinessBySlug(villageId: string, slug: string): Promise<BusinessDTO | null> {
  await connectDB();
  const doc = await Business.findOne({ villageId: new Types.ObjectId(villageId), slug, status: "published" }).lean();
  return doc ? (await withCategories(villageId, [doc as unknown as RawBusiness]))[0] : null;
}

export async function listRelatedPublicBusinesses(villageId: string, categoryId: string, excludeId: string, limit = 3): Promise<BusinessDTO[]> {
  await connectDB();
  const cid = oid(categoryId);
  const xid = oid(excludeId);
  if (!cid || !xid) return [];
  const docs = await Business.find({ villageId: new Types.ObjectId(villageId), status: "published", categoryId: cid, _id: { $ne: xid } })
    .sort(sortSpec("featured"))
    .limit(limit)
    .lean();
  return withCategories(villageId, docs as unknown as RawBusiness[]);
}

export async function listCategories(villageId: string, opts: { onlyActive?: boolean } = {}): Promise<CategoryDTO[]> {
  await connectDB();
  const docs = await BusinessCategory.find({ villageId: new Types.ObjectId(villageId), ...(opts.onlyActive ? { isActive: true } : {}) })
    .sort({ sortOrder: 1, name: 1 })
    .lean();
  return (docs as unknown as RawCategory[]).map(toCategoryDTO);
}

// ---------- admin reads ----------

export async function listAdminBusinesses(villageId: string, query: AdminBusinessQuery, pg: Pagination): Promise<Paged<BusinessDTO>> {
  await connectDB();
  const filter = buildAdminFilter(villageId, { q: query.q, status: query.status, categoryId: query.categoryId });
  const [docs, total] = await Promise.all([
    Business.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(pg.skip).limit(pg.limit).lean(),
    Business.countDocuments(filter),
  ]);
  return { items: await withCategories(villageId, docs as unknown as RawBusiness[]), total };
}

export async function findBusinessById(villageId: string, id: string): Promise<BusinessDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Business.findOne({ _id, villageId: new Types.ObjectId(villageId) }).lean();
  return doc ? (await withCategories(villageId, [doc as unknown as RawBusiness]))[0] : null;
}

export async function slugExists(villageId: string, slug: string, excludeId?: string): Promise<boolean> {
  await connectDB();
  const ex = excludeId ? oid(excludeId) : null;
  const found = await Business.exists({ villageId: new Types.ObjectId(villageId), slug, ...(ex ? { _id: { $ne: ex } } : {}) });
  return Boolean(found);
}

// ---------- admin writes ----------

export type BusinessWrite = Omit<BusinessInput, "slug" | "status" | "isFeatured"> & { slug: string; status: BusinessStatus; isFeatured: boolean; publishedAt: Date | null };

export async function insertBusiness(villageId: string, data: BusinessWrite, actorId: string): Promise<BusinessDTO> {
  await connectDB();
  const doc = await Business.create({
    ...data,
    villageId: new Types.ObjectId(villageId),
    categoryId: new Types.ObjectId(data.categoryId),
    createdBy: new Types.ObjectId(actorId),
    updatedBy: new Types.ObjectId(actorId),
  });
  return (await withCategories(villageId, [doc.toObject() as unknown as RawBusiness]))[0];
}

export async function updateBusinessById(villageId: string, id: string, data: Partial<BusinessWrite>, actorId: string): Promise<BusinessDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const { categoryId, ...rest } = data;
  const doc = await Business.findOneAndUpdate(
    { _id, villageId: new Types.ObjectId(villageId) },
    { $set: { ...rest, ...(categoryId ? { categoryId: new Types.ObjectId(categoryId) } : {}), updatedBy: new Types.ObjectId(actorId) } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  return doc ? (await withCategories(villageId, [doc as unknown as RawBusiness]))[0] : null;
}

export async function deleteBusinessById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  const res = await Business.deleteOne({ _id, villageId: new Types.ObjectId(villageId) });
  return res.deletedCount === 1;
}

// ---------- categories ----------

export async function findCategoryById(villageId: string, id: string): Promise<CategoryDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await BusinessCategory.findOne({ _id, villageId: new Types.ObjectId(villageId) }).lean();
  return doc ? toCategoryDTO(doc as unknown as RawCategory) : null;
}

export async function categorySlugExists(villageId: string, slug: string): Promise<boolean> {
  await connectDB();
  return Boolean(await BusinessCategory.exists({ villageId: new Types.ObjectId(villageId), slug }));
}

export async function insertCategory(villageId: string, data: { name: string; slug: string; sortOrder: number; isActive: boolean }): Promise<CategoryDTO> {
  await connectDB();
  const doc = await BusinessCategory.create({ ...data, villageId: new Types.ObjectId(villageId) });
  return toCategoryDTO(doc.toObject() as unknown as RawCategory);
}

export async function updateCategoryById(villageId: string, id: string, data: { name: string; sortOrder: number; isActive: boolean }): Promise<CategoryDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await BusinessCategory.findOneAndUpdate({ _id, villageId: new Types.ObjectId(villageId) }, { $set: data }, { returnDocument: "after", runValidators: true }).lean();
  return doc ? toCategoryDTO(doc as unknown as RawCategory) : null;
}

export async function categoryInUse(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return Boolean(await Business.exists({ villageId: new Types.ObjectId(villageId), categoryId: _id }));
}

export async function deleteCategoryById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  const res = await BusinessCategory.deleteOne({ _id, villageId: new Types.ObjectId(villageId) });
  return res.deletedCount === 1;
}

/** Slugs of published businesses for the sitemap. Newest change first, capped. */
export async function listBusinessSitemap(villageId: string, limit: number): Promise<{ slug: string; updatedAt: string }[]> {
  await connectDB();
  const docs = await Business.find({ villageId: new Types.ObjectId(villageId), status: "published" }).sort({ updatedAt: -1, _id: -1 }).limit(limit).select("slug updatedAt").lean();
  return (docs as unknown as { slug: string; updatedAt: Date }[]).map((d) => ({ slug: d.slug, updatedAt: d.updatedAt.toISOString() }));
}
