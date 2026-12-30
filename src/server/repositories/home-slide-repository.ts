import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { searchRegex } from "@/lib/search";
import { HomeSlide } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdminSlideQuery, SlideInput } from "@/lib/validations/home-slide";
import type { BusinessStatus, Paged } from "@/types/business";
import type { HomeSlideDTO } from "@/types/home-slide";
import type { ImageRef } from "@/types/image";
import { toImageDTOs } from "@/server/storage/image-dto";

/** Data access for the home page slider. EVERY function takes a villageId and puts it in the query. */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const vid = (villageId: string) => new Types.ObjectId(villageId);

type Raw = {
  _id: Types.ObjectId;
  title: string;
  images?: { key?: string; width?: number; height?: number }[];
  sortOrder?: number;
  status: BusinessStatus;
  createdAt: Date;
  updatedAt: Date;
};

const toDTO = (d: Raw): HomeSlideDTO => ({
  id: String(d._id),
  title: d.title,
  images: toImageDTOs(d.images),
  sortOrder: d.sortOrder ?? 100,
  status: d.status,
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

/** Published slides in the owner's order. */
export async function listPublicSlides(villageId: string, limit: number): Promise<HomeSlideDTO[]> {
  await connectDB();
  const docs = await HomeSlide.find({ villageId: vid(villageId), status: "published" }).sort({ sortOrder: 1, _id: 1 }).limit(limit).lean();
  return (docs as unknown as Raw[]).map(toDTO);
}

export async function listAdminSlides(villageId: string, query: AdminSlideQuery, pg: Pagination): Promise<Paged<HomeSlideDTO>> {
  await connectDB();
  const rx = query.q ? searchRegex(query.q) : null;
  const filter: Record<string, unknown> = {
    villageId: vid(villageId),
    status: query.status === "all" ? { $ne: "archived" } : query.status,
    ...(rx ? { title: rx } : {}),
  };
  const [docs, total] = await Promise.all([HomeSlide.find(filter).sort({ sortOrder: 1, _id: 1 }).skip(pg.skip).limit(pg.limit).lean(), HomeSlide.countDocuments(filter)]);
  return { items: (docs as unknown as Raw[]).map(toDTO), total };
}

export async function countPublishedSlides(villageId: string): Promise<number> {
  await connectDB();
  return HomeSlide.countDocuments({ villageId: vid(villageId), status: "published" });
}

export async function findSlideById(villageId: string, id: string): Promise<HomeSlideDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await HomeSlide.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export type SlideWrite = Omit<SlideInput, "status" | "images"> & { status: BusinessStatus; images?: ImageRef[] };

export async function insertSlide(villageId: string, data: SlideWrite, actorId: string): Promise<HomeSlideDTO> {
  await connectDB();
  const doc = await HomeSlide.create({ ...data, villageId: vid(villageId), createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as Raw);
}

export async function updateSlideById(villageId: string, id: string, data: Partial<SlideWrite>, actorId: string): Promise<HomeSlideDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await HomeSlide.findOneAndUpdate({ _id, villageId: vid(villageId) }, { $set: { ...data, updatedBy: new Types.ObjectId(actorId) } }, { new: true, runValidators: true }).lean();
  return doc ? toDTO(doc as unknown as Raw) : null;
}

export async function deleteSlideById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return (await HomeSlide.deleteOne({ _id, villageId: vid(villageId) })).deletedCount === 1;
}