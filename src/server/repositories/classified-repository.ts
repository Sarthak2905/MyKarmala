import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { categoryLabel } from "@/lib/classified-display";
import { Classified } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdminClassifiedQuery, ClassifiedInput, PublicClassifiedQuery } from "@/lib/validations/classified";
import type { BusinessStatus, Paged } from "@/types/business";
import type { AgriDetails, ClassifiedDTO, LandDetails, VehicleDetails, YesNoUnknown } from "@/types/classified";
import { toImageDTOs } from "@/server/storage/image-dto";
import { buildAdminClassifiedFilter, buildPublicClassifiedFilter, classifiedSortSpec } from "./content-queries";

/** Data access for buy-and-sell listings. EVERY function takes a villageId and puts it in the query. */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const vid = (villageId: string) => new Types.ObjectId(villageId);

type RawLand = Partial<Omit<LandDetails, "areaSqft" | "length" | "width">> & { areaSqft?: number | null; length?: number | null; width?: number | null };
type RawAgri = Partial<Omit<AgriDetails, "areaValue">> & { areaValue?: number | null };
type RawVehicle = Partial<Omit<VehicleDetails, "wheels" | "makeYear" | "registrationYear">> & { wheels?: number | null; makeYear?: number | null; registrationYear?: number | null };

type RawFarm = { kind?: string; make?: string; model?: string; hp?: number | null; makeYear?: number | null; hoursUsed?: number | null; ageYears?: number | null; condition?: string; groupSize?: number | null; workKind?: string };

type Raw = {
  _id: Types.ObjectId;
  slug: string;
  category: string;
  title: string;
  description?: string;
  locality?: string;
  gaon?: string;
  ownerName?: string;
  phone?: string;
  whatsapp?: string;
  price?: number | null;
  negotiable?: boolean;
  mapsUrl?: string;
  land?: RawLand | null;
  agri?: RawAgri | null;
  vehicle?: RawVehicle | null;
  farm?: RawFarm | null;
  images?: { key?: string; width?: number; height?: number }[];
  saleState: "available" | "sold";
  status: BusinessStatus;
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const yn = (v: YesNoUnknown | undefined): YesNoUnknown => v ?? "unknown";
const num = (v: number | null | undefined) => (typeof v === "number" ? v : null);

const toDTO = (d: Raw): ClassifiedDTO => ({
  id: String(d._id),
  slug: d.slug,
  category: d.category,
  categoryLabel: categoryLabel(d.category),
  title: d.title,
  description: d.description ?? "",
  locality: d.locality ?? "",
  gaon: d.gaon ?? "",
  ownerName: d.ownerName ?? "",
  phone: d.phone ?? "",
  whatsapp: d.whatsapp ?? "",
  price: num(d.price),
  negotiable: Boolean(d.negotiable),
  mapsUrl: d.mapsUrl ?? "",
  land: d.land
    ? { ctsNo: d.land.ctsNo ?? "", gatNo: d.land.gatNo ?? "", gpHouseNo: d.land.gpHouseNo ?? "", naStatus: yn(d.land.naStatus), ctsStatus: yn(d.land.ctsStatus), areaName: d.land.areaName ?? "", plotType: d.land.plotType ?? "", areaSqft: num(d.land.areaSqft), length: num(d.land.length), width: num(d.land.width), ownership: d.land.ownership ?? "" }
    : null,
  agri: d.agri
    ? { ownershipClass: d.agri.ownershipClass ?? "", gatNo: d.agri.gatNo ?? "", areaValue: num(d.agri.areaValue), areaUnit: d.agri.areaUnit ?? "", sharing: d.agri.sharing ?? "", irrigation: d.agri.irrigation ?? "", waterSources: d.agri.waterSources ?? [], currentCrop: d.agri.currentCrop ?? "", hasSevenTwelve: yn(d.agri.hasSevenTwelve), hasEightA: yn(d.agri.hasEightA) }
    : null,
  vehicle: d.vehicle
    ? { vehicleKind: d.vehicle.vehicleKind ?? "", wheels: num(d.vehicle.wheels), number: d.vehicle.number ?? "", model: d.vehicle.model ?? "", makeYear: num(d.vehicle.makeYear), registrationYear: num(d.vehicle.registrationYear), fuel: d.vehicle.fuel ?? "", hasLoan: yn(d.vehicle.hasLoan), hasInsurance: yn(d.vehicle.hasInsurance), hasRcBook: yn(d.vehicle.hasRcBook) }
    : null,
  farm: d.farm
    ? { kind: d.farm.kind ?? "", make: d.farm.make ?? "", model: d.farm.model ?? "", hp: num(d.farm.hp), makeYear: num(d.farm.makeYear), hoursUsed: num(d.farm.hoursUsed), ageYears: num(d.farm.ageYears), condition: d.farm.condition ?? "", groupSize: num(d.farm.groupSize), workKind: d.farm.workKind ?? "" }
    : null,
  images: toImageDTOs(d.images),
  saleState: d.saleState,
  status: d.status,
  publishedAt: d.publishedAt ? d.publishedAt.toISOString() : null,
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

export async function listPublicClassifieds(villageId: string, query: Pick<PublicClassifiedQuery, "q" | "gaon" | "group" | "category" | "state" | "sort">, pg: Pagination): Promise<Paged<ClassifiedDTO>> {
  await connectDB();
  const filter = buildPublicClassifiedFilter(villageId, query);
  const [docs, total] = await Promise.all([Classified.find(filter).sort(classifiedSortSpec(query.sort)).skip(pg.skip).limit(pg.limit).lean(), Classified.countDocuments(filter)]);
  return { items: (docs as unknown as Raw[]).map(toDTO), total };
}

export async function getPublicClassifiedBySlug(villageId: string, slug: string): Promise<ClassifiedDTO | null> {
  await connectDB();
  const doc = await Classified.findOne({ villageId: vid(villageId), slug, status: "published" }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export async function listRelatedClassifieds(villageId: string, category: string, excludeId: string, limit = 3): Promise<ClassifiedDTO[]> {
  await connectDB();
  const xid = oid(excludeId);
  if (!xid) return [];
  const docs = await Classified.find({ villageId: vid(villageId), status: "published", saleState: "available", category, _id: { $ne: xid } }).sort(classifiedSortSpec("newest")).limit(limit).lean();
  return (docs as unknown as Raw[]).map(toDTO);
}

export async function listClassifiedSitemap(villageId: string, limit: number): Promise<{ slug: string; updatedAt: string }[]> {
  await connectDB();
  const docs = await Classified.find({ villageId: vid(villageId), status: "published" }).sort({ createdAt: -1 }).limit(limit).select("slug updatedAt").lean();
  return (docs as unknown as Raw[]).map((d) => ({ slug: d.slug, updatedAt: d.updatedAt.toISOString() }));
}

export async function listAdminClassifieds(villageId: string, query: AdminClassifiedQuery, pg: Pagination): Promise<Paged<ClassifiedDTO>> {
  await connectDB();
  const filter = buildAdminClassifiedFilter(villageId, query);
  const [docs, total] = await Promise.all([Classified.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(pg.skip).limit(pg.limit).lean(), Classified.countDocuments(filter)]);
  return { items: (docs as unknown as Raw[]).map(toDTO), total };
}

export async function findClassifiedById(villageId: string, id: string): Promise<ClassifiedDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Classified.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export async function classifiedSlugExists(villageId: string, slug: string, excludeId?: string): Promise<boolean> {
  await connectDB();
  const ex = excludeId ? oid(excludeId) : null;
  return Boolean(await Classified.exists({ villageId: vid(villageId), slug, ...(ex ? { _id: { $ne: ex } } : {}) }));
}

export type ClassifiedWrite = Omit<ClassifiedInput, "slug" | "status"> & { slug: string; status: BusinessStatus; publishedAt: Date | null };

/** Prices are kept as a number or nothing; `hasPrice` is derived here so it can never disagree with `price`. The details of the other categories are cleared (null). */
function toDocument(data: Partial<ClassifiedWrite>) {
  const { price, ...rest } = data;
  const out: Record<string, unknown> = { ...rest };
  // A full form save (it always carries the category) rewrites the price, even when it was emptied.
  if ("price" in data || data.category) {
    out.price = price ?? null;
    out.hasPrice = typeof price === "number" && price > 0;
  }
  if (data.category) {
    out.land = data.land ?? null;
    out.agri = data.agri ?? null;
    out.vehicle = data.vehicle ?? null;
    out.farm = data.farm ?? null;
  }
  return out;
}

export async function insertClassified(villageId: string, data: ClassifiedWrite, actorId: string): Promise<ClassifiedDTO> {
  await connectDB();
  const doc = await Classified.create({ ...toDocument(data), villageId: vid(villageId), createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as Raw);
}

export async function updateClassifiedById(villageId: string, id: string, data: Partial<ClassifiedWrite>, actorId: string): Promise<ClassifiedDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Classified.findOneAndUpdate({ _id, villageId: vid(villageId) }, { $set: { ...toDocument(data), updatedBy: new Types.ObjectId(actorId) } }, { returnDocument: "after", runValidators: true }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export async function deleteClassifiedById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return (await Classified.deleteOne({ _id, villageId: vid(villageId) })).deletedCount === 1;
}
