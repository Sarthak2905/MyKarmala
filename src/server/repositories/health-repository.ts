import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { HEALTH_KINDS } from "@/lib/constants";
import { HealthListing } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdminHealthQuery, HealthInput, PublicHealthQuery } from "@/lib/validations/health";
import type { BusinessStatus, Paged } from "@/types/business";
import type { HealthDTO } from "@/types/health";
import { toImageDTOs } from "@/server/storage/image-dto";
import { HEALTH_SORT, buildAdminHealthFilter, buildPublicHealthFilter } from "./content-queries";

/** Data access for health listings. EVERY function takes a villageId and puts it in the query. */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const vid = (villageId: string) => new Types.ObjectId(villageId);
const kindLabel = (slug: string) => HEALTH_KINDS.find((k) => k.slug === slug)?.label ?? slug;

type Raw = {
  _id: Types.ObjectId;
  slug: string;
  kind: string;
  name: string;
  description?: string;
  address?: string;
  gaon?: string;
  mapsUrl?: string;
  phone?: string;
  whatsapp?: string;
  open24x7?: boolean;
  openingHours?: string;
  facilities?: string[];
  doctorName?: string;
  specialization?: string;
  schemes?: string[];
  ownerName?: string;
  tests?: string[];
  ambulanceType?: string;
  vehicleNumber?: string;
  driverName?: string;
  chargeType?: string;
  chargeNote?: string;
  images?: { key?: string; width?: number; height?: number }[];
  status: BusinessStatus;
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const toDTO = (d: Raw): HealthDTO => ({
  id: String(d._id),
  slug: d.slug,
  kind: d.kind,
  kindLabel: kindLabel(d.kind),
  name: d.name,
  description: d.description ?? "",
  address: d.address ?? "",
  gaon: d.gaon ?? "",
  mapsUrl: d.mapsUrl ?? "",
  phone: d.phone ?? "",
  whatsapp: d.whatsapp ?? "",
  open24x7: Boolean(d.open24x7),
  openingHours: d.openingHours ?? "",
  facilities: d.facilities ?? [],
  doctorName: d.doctorName ?? "",
  specialization: d.specialization ?? "",
  schemes: d.schemes ?? [],
  ownerName: d.ownerName ?? "",
  tests: d.tests ?? [],
  ambulanceType: d.ambulanceType ?? "",
  vehicleNumber: d.vehicleNumber ?? "",
  driverName: d.driverName ?? "",
  chargeType: d.chargeType ?? "",
  chargeNote: d.chargeNote ?? "",
  images: toImageDTOs(d.images),
  status: d.status,
  publishedAt: d.publishedAt ? d.publishedAt.toISOString() : null,
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

export async function listPublicHealth(villageId: string, query: Pick<PublicHealthQuery, "q" | "gaon" | "kind" | "test" | "scheme">, pg: Pagination): Promise<Paged<HealthDTO>> {
  await connectDB();
  const filter = buildPublicHealthFilter(villageId, query);
  const [docs, total] = await Promise.all([HealthListing.find(filter).sort(HEALTH_SORT).skip(pg.skip).limit(pg.limit).lean(), HealthListing.countDocuments(filter)]);
  return { items: (docs as unknown as Raw[]).map(toDTO), total };
}

export async function getPublicHealthBySlug(villageId: string, slug: string): Promise<HealthDTO | null> {
  await connectDB();
  const doc = await HealthListing.findOne({ villageId: vid(villageId), slug, status: "published" }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export async function listRelatedHealth(villageId: string, kind: string, excludeId: string, limit = 3): Promise<HealthDTO[]> {
  await connectDB();
  const xid = oid(excludeId);
  if (!xid) return [];
  const docs = await HealthListing.find({ villageId: vid(villageId), status: "published", kind, _id: { $ne: xid } }).sort(HEALTH_SORT).limit(limit).lean();
  return (docs as unknown as Raw[]).map(toDTO);
}

export async function listHealthSitemap(villageId: string, limit: number): Promise<{ slug: string; updatedAt: string }[]> {
  await connectDB();
  const docs = await HealthListing.find({ villageId: vid(villageId), status: "published" }).sort({ createdAt: -1 }).limit(limit).select("slug updatedAt").lean();
  return (docs as unknown as Raw[]).map((d) => ({ slug: d.slug, updatedAt: d.updatedAt.toISOString() }));
}

export async function listAdminHealth(villageId: string, query: AdminHealthQuery, pg: Pagination): Promise<Paged<HealthDTO>> {
  await connectDB();
  const filter = buildAdminHealthFilter(villageId, query);
  const [docs, total] = await Promise.all([HealthListing.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(pg.skip).limit(pg.limit).lean(), HealthListing.countDocuments(filter)]);
  return { items: (docs as unknown as Raw[]).map(toDTO), total };
}

export async function findHealthById(villageId: string, id: string): Promise<HealthDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await HealthListing.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export async function healthSlugExists(villageId: string, slug: string, excludeId?: string): Promise<boolean> {
  await connectDB();
  const ex = excludeId ? oid(excludeId) : null;
  return Boolean(await HealthListing.exists({ villageId: vid(villageId), slug, ...(ex ? { _id: { $ne: ex } } : {}) }));
}

export type HealthWrite = Omit<HealthInput, "slug" | "status"> & { slug: string; status: BusinessStatus; publishedAt: Date | null };

export async function insertHealth(villageId: string, data: HealthWrite, actorId: string): Promise<HealthDTO> {
  await connectDB();
  const doc = await HealthListing.create({ ...data, villageId: vid(villageId), createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as Raw);
}

export async function updateHealthById(villageId: string, id: string, data: Partial<HealthWrite>, actorId: string): Promise<HealthDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await HealthListing.findOneAndUpdate({ _id, villageId: vid(villageId) }, { $set: { ...data, updatedBy: new Types.ObjectId(actorId) } }, { returnDocument: "after", runValidators: true }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export async function deleteHealthById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return (await HealthListing.deleteOne({ _id, villageId: vid(villageId) })).deletedCount === 1;
}
