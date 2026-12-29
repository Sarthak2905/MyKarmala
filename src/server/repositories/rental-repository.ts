import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { RENTAL_TYPES } from "@/lib/constants";
import { Rental } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdminRentalQuery, PublicRentalQuery, RentalInput } from "@/lib/validations/rental";
import type { BusinessStatus, Paged } from "@/types/business";
import type { RentalDTO } from "@/types/rental";
import { toImageDTOs } from "@/server/storage/image-dto";
import { buildAdminRentalFilter, buildPublicRentalFilter, rentalSortSpec } from "./content-queries";

/** Data access for rentals. EVERY function takes a villageId and puts it in the query. */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const vid = (villageId: string) => new Types.ObjectId(villageId);
const typeLabel = (slug: string) => RENTAL_TYPES.find((t) => t.slug === slug)?.label ?? slug;

type RawRental = {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  type: string;
  description?: string;
  amount: number;
  unit: "month" | "day" | "trip";
  layout?: string;
  areaSqft?: number | null;
  roadFacing?: boolean;
  vehicleHire?: { vehicleKind?: string; number?: string; model?: string; seats?: number | null; capacityKg?: number | null; ac?: string; fuel?: string; driverExperienceYears?: number | null } | null;
  address?: string;
  area?: string;
  gaon?: string;
  contactName?: string;
  phone?: string;
  whatsapp?: string;
  images?: { key?: string; width?: number; height?: number }[];
  availability: "available" | "rented";
  status: BusinessStatus;
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const toDTO = (d: RawRental): RentalDTO => ({
  id: String(d._id),
  slug: d.slug,
  title: d.title,
  type: d.type,
  typeLabel: typeLabel(d.type),
  description: d.description ?? "",
  amount: d.amount,
  unit: d.unit,
  layout: d.layout ?? "",
  areaSqft: typeof d.areaSqft === "number" ? d.areaSqft : null,
  roadFacing: Boolean(d.roadFacing),
  vehicleHire: d.vehicleHire
    ? {
        vehicleKind: d.vehicleHire.vehicleKind ?? "",
        number: d.vehicleHire.number ?? "",
        model: d.vehicleHire.model ?? "",
        seats: typeof d.vehicleHire.seats === "number" ? d.vehicleHire.seats : null,
        capacityKg: typeof d.vehicleHire.capacityKg === "number" ? d.vehicleHire.capacityKg : null,
        ac: d.vehicleHire.ac ?? "",
        fuel: d.vehicleHire.fuel ?? "",
        driverExperienceYears: typeof d.vehicleHire.driverExperienceYears === "number" ? d.vehicleHire.driverExperienceYears : null,
      }
    : null,
  address: d.address ?? "",
  area: d.area ?? "",
  gaon: d.gaon ?? "",
  contactName: d.contactName ?? "",
  phone: d.phone ?? "",
  whatsapp: d.whatsapp ?? "",
  images: toImageDTOs(d.images),
  availability: d.availability,
  status: d.status,
  publishedAt: d.publishedAt ? d.publishedAt.toISOString() : null,
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

export async function listPublicRentals(villageId: string, query: Pick<PublicRentalQuery, "q" | "gaon" | "type" | "vehicleKind" | "availability" | "sort">, pg: Pagination): Promise<Paged<RentalDTO>> {
  await connectDB();
  const filter = buildPublicRentalFilter(villageId, query);
  const [docs, total] = await Promise.all([Rental.find(filter).sort(rentalSortSpec(query.sort)).skip(pg.skip).limit(pg.limit).lean(), Rental.countDocuments(filter)]);
  return { items: (docs as unknown as RawRental[]).map(toDTO), total };
}

export async function getPublicRentalBySlug(villageId: string, slug: string): Promise<RentalDTO | null> {
  await connectDB();
  const doc = await Rental.findOne({ villageId: vid(villageId), slug, status: "published" }).lean();
  return doc ? toDTO(doc as unknown as RawRental) : null;
}

export async function listRelatedRentals(villageId: string, type: string, excludeId: string, limit = 3): Promise<RentalDTO[]> {
  await connectDB();
  const xid = oid(excludeId);
  if (!xid) return [];
  const docs = await Rental.find({ villageId: vid(villageId), status: "published", availability: "available", type, _id: { $ne: xid } }).sort(rentalSortSpec("newest")).limit(limit).lean();
  return (docs as unknown as RawRental[]).map(toDTO);
}

export async function listRentalsSitemap(villageId: string, limit: number): Promise<{ slug: string; updatedAt: string }[]> {
  await connectDB();
  const docs = await Rental.find({ villageId: vid(villageId), status: "published" }).sort({ createdAt: -1 }).limit(limit).select("slug updatedAt").lean();
  return (docs as unknown as RawRental[]).map((d) => ({ slug: d.slug, updatedAt: d.updatedAt.toISOString() }));
}

export async function listAdminRentals(villageId: string, query: AdminRentalQuery, pg: Pagination): Promise<Paged<RentalDTO>> {
  await connectDB();
  const filter = buildAdminRentalFilter(villageId, query);
  const [docs, total] = await Promise.all([Rental.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(pg.skip).limit(pg.limit).lean(), Rental.countDocuments(filter)]);
  return { items: (docs as unknown as RawRental[]).map(toDTO), total };
}

export async function findRentalById(villageId: string, id: string): Promise<RentalDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Rental.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as RawRental) : null;
}

export async function rentalSlugExists(villageId: string, slug: string, excludeId?: string): Promise<boolean> {
  await connectDB();
  const ex = excludeId ? oid(excludeId) : null;
  return Boolean(await Rental.exists({ villageId: vid(villageId), slug, ...(ex ? { _id: { $ne: ex } } : {}) }));
}

export type RentalWrite = Omit<RentalInput, "slug" | "status"> & { slug: string; status: BusinessStatus; publishedAt: Date | null };

/** A full form save always carries the type, so the details of the other types are cleared (null) instead of left behind. */
function toDocument(data: Partial<RentalWrite>) {
  const out: Record<string, unknown> = { ...data };
  if (data.type) {
    out.vehicleHire = data.vehicleHire ?? null;
    out.areaSqft = data.areaSqft ?? null;
  }
  return out;
}

export async function insertRental(villageId: string, data: RentalWrite, actorId: string): Promise<RentalDTO> {
  await connectDB();
  const doc = await Rental.create({ ...toDocument(data), villageId: vid(villageId), createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as RawRental);
}

export async function updateRentalById(villageId: string, id: string, data: Partial<RentalWrite>, actorId: string): Promise<RentalDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Rental.findOneAndUpdate({ _id, villageId: vid(villageId) }, { $set: { ...toDocument(data), updatedBy: new Types.ObjectId(actorId) } }, { returnDocument: "after", runValidators: true }).lean();
  return doc ? toDTO(doc as unknown as RawRental) : null;
}

export async function deleteRentalById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return (await Rental.deleteOne({ _id, villageId: vid(villageId) })).deletedCount === 1;
}
