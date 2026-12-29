import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { SERVICE_CATEGORIES } from "@/lib/constants";
import { Service } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdminServiceQuery, PublicServiceQuery, ServiceInput } from "@/lib/validations/service";
import type { BusinessStatus, Paged } from "@/types/business";
import type { ServiceDTO } from "@/types/service";
import { toImageDTOs } from "@/server/storage/image-dto";
import { SERVICE_NAME_COLLATION, buildAdminServiceFilter, buildPublicServiceFilter, serviceSortSpec } from "./service-queries";

/**
 * Data access for service providers. EVERY function takes a villageId and puts it in the query,
 * so one village can never read or change another village's data, even if an id is guessed.
 */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const labelOf = (slug: string) => SERVICE_CATEGORIES.find((c) => c.slug === slug)?.label ?? slug;

type RawService = {
  _id: Types.ObjectId;
  slug: string;
  providerName: string;
  category: string;
  description?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  gaon?: string;
  serviceAreas?: string[];
  images?: { key?: string; width?: number; height?: number }[];
  status: BusinessStatus;
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const toDTO = (d: RawService): ServiceDTO => ({
  id: String(d._id),
  slug: d.slug,
  providerName: d.providerName,
  category: d.category,
  categoryLabel: labelOf(d.category),
  description: d.description ?? "",
  phone: d.phone ?? "",
  whatsapp: d.whatsapp ?? "",
  address: d.address ?? "",
  gaon: d.gaon ?? "",
  serviceAreas: d.serviceAreas ?? [],
  images: toImageDTOs(d.images),
  status: d.status,
  publishedAt: d.publishedAt ? d.publishedAt.toISOString() : null,
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

const vid = (villageId: string) => new Types.ObjectId(villageId);

// ---------- public reads ----------

export async function listPublicServices(villageId: string, query: PublicServiceQuery, pg: Pagination): Promise<Paged<ServiceDTO>> {
  await connectDB();
  const filter = buildPublicServiceFilter(villageId, { q: query.q, category: query.category, gaon: query.gaon });
  let find = Service.find(filter).sort(serviceSortSpec(query.sort)).skip(pg.skip).limit(pg.limit);
  if (query.sort === "name") find = find.collation(SERVICE_NAME_COLLATION);
  const [docs, total] = await Promise.all([find.lean(), Service.countDocuments(filter)]);
  return { items: (docs as unknown as RawService[]).map(toDTO), total };
}

export async function getPublicServiceBySlug(villageId: string, slug: string): Promise<ServiceDTO | null> {
  await connectDB();
  const doc = await Service.findOne({ villageId: vid(villageId), slug, status: "published" }).lean();
  return doc ? toDTO(doc as unknown as RawService) : null;
}

export async function listRelatedPublicServices(villageId: string, category: string, excludeId: string, limit = 3): Promise<ServiceDTO[]> {
  await connectDB();
  const xid = oid(excludeId);
  if (!xid) return [];
  const docs = await Service.find({ villageId: vid(villageId), status: "published", category, _id: { $ne: xid } }).sort(serviceSortSpec("newest")).limit(limit).lean();
  return (docs as unknown as RawService[]).map(toDTO);
}

// ---------- admin reads ----------

export async function listAdminServices(villageId: string, query: AdminServiceQuery, pg: Pagination): Promise<Paged<ServiceDTO>> {
  await connectDB();
  const filter = buildAdminServiceFilter(villageId, { q: query.q, status: query.status, category: query.category });
  const [docs, total] = await Promise.all([
    Service.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(pg.skip).limit(pg.limit).lean(),
    Service.countDocuments(filter),
  ]);
  return { items: (docs as unknown as RawService[]).map(toDTO), total };
}

export async function findServiceById(villageId: string, id: string): Promise<ServiceDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Service.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as RawService) : null;
}

export async function serviceSlugExists(villageId: string, slug: string, excludeId?: string): Promise<boolean> {
  await connectDB();
  const ex = excludeId ? oid(excludeId) : null;
  return Boolean(await Service.exists({ villageId: vid(villageId), slug, ...(ex ? { _id: { $ne: ex } } : {}) }));
}

// ---------- admin writes ----------

export type ServiceWrite = Omit<ServiceInput, "slug" | "status"> & { slug: string; status: BusinessStatus; publishedAt: Date | null };

export async function insertService(villageId: string, data: ServiceWrite, actorId: string): Promise<ServiceDTO> {
  await connectDB();
  const doc = await Service.create({ ...data, villageId: vid(villageId), createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as RawService);
}

export async function updateServiceById(villageId: string, id: string, data: Partial<ServiceWrite>, actorId: string): Promise<ServiceDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Service.findOneAndUpdate(
    { _id, villageId: vid(villageId) },
    { $set: { ...data, updatedBy: new Types.ObjectId(actorId) } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  return doc ? toDTO(doc as unknown as RawService) : null;
}

export async function deleteServiceById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  const res = await Service.deleteOne({ _id, villageId: vid(villageId) });
  return res.deletedCount === 1;
}

/** Slugs of published services for the sitemap. Newest change first, capped. */
export async function listServiceSitemap(villageId: string, limit: number): Promise<{ slug: string; updatedAt: string }[]> {
  await connectDB();
  const docs = await Service.find({ villageId: new Types.ObjectId(villageId), status: "published" }).sort({ updatedAt: -1, _id: -1 }).limit(limit).select("slug updatedAt").lean();
  return (docs as unknown as { slug: string; updatedAt: Date }[]).map((d) => ({ slug: d.slug, updatedAt: d.updatedAt.toISOString() }));
}
