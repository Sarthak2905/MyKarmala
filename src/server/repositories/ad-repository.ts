import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import type { AdPlacement } from "@/lib/constants";
import { derivePaymentStatus } from "@/lib/ad-rules";
import { Advertisement } from "@/models";
import type { Pagination } from "@/lib/pagination";
import type { AdWrite, AdminAdQuery, PaymentInput } from "@/lib/validations/advertisement";
import type { Paged } from "@/types/business";
import type { AdStatus, AdvertisementDTO, PublicAdDTO } from "@/types/advertisement";
import { toImageDTOs } from "@/server/storage/image-dto";
import { buildAdminAdFilter, buildLiveAdFilter } from "./content-queries";

/** Data access for advertisements. EVERY function takes a villageId and puts it in the query. */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const vid = (villageId: string) => new Types.ObjectId(villageId);

type RawAd = {
  _id: Types.ObjectId;
  advertiserName: string;
  businessName?: string;
  images?: { key?: string; width?: number; height?: number }[];
  linkUrl?: string;
  placement: AdPlacement;
  startDate: Date;
  endDate: Date;
  amount: number;
  paymentStatus: "paid" | "unpaid" | "partial";
  payments?: { _id: Types.ObjectId; amount: number; paidAt: Date; method?: string; note?: string }[];
  status: AdStatus;
  contactNumber?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
};

const paidTotal = (d: RawAd) => (d.payments ?? []).reduce((sum, p) => sum + p.amount, 0);

const toDTO = (d: RawAd): AdvertisementDTO => {
  const paid = paidTotal(d);
  return {
    id: String(d._id),
    advertiserName: d.advertiserName,
    businessName: d.businessName ?? "",
    images: toImageDTOs(d.images),
    linkUrl: d.linkUrl ?? "",
    placement: d.placement,
    startDate: d.startDate.toISOString(),
    endDate: d.endDate.toISOString(),
    amount: d.amount,
    paidAmount: paid,
    // Derived from the actual payments, so the badge can never disagree with the money recorded.
    paymentStatus: derivePaymentStatus(d.amount, paid),
    payments: (d.payments ?? []).map((p) => ({ id: String(p._id), amount: p.amount, paidAt: p.paidAt.toISOString(), method: p.method ?? "cash", note: p.note ?? "" })),
    status: d.status,
    contactNumber: d.contactNumber ?? "",
    notes: d.notes ?? "",
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
};

export async function listAdminAds(villageId: string, query: AdminAdQuery, pg: Pagination, now = new Date()): Promise<Paged<AdvertisementDTO>> {
  await connectDB();
  const filter = buildAdminAdFilter(villageId, query, now);
  const [docs, total] = await Promise.all([Advertisement.find(filter).sort({ endDate: -1, _id: -1 }).skip(pg.skip).limit(pg.limit).lean(), Advertisement.countDocuments(filter)]);
  return { items: (docs as unknown as RawAd[]).map(toDTO), total };
}

export async function findAdById(villageId: string, id: string): Promise<AdvertisementDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Advertisement.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as RawAd) : null;
}

export type AdInsert = Omit<AdWrite, "images"> & { images: { key: string; width: number; height: number }[]; paymentStatus: "paid" | "unpaid" | "partial" };

export async function insertAd(villageId: string, data: AdInsert, actorId: string): Promise<AdvertisementDTO> {
  await connectDB();
  const doc = await Advertisement.create({ ...data, villageId: vid(villageId), status: "draft", createdBy: new Types.ObjectId(actorId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as RawAd);
}

export async function updateAdById(villageId: string, id: string, data: Record<string, unknown>, actorId: string): Promise<AdvertisementDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Advertisement.findOneAndUpdate({ _id, villageId: vid(villageId) }, { $set: { ...data, updatedBy: new Types.ObjectId(actorId) } }, { returnDocument: "after", runValidators: true }).lean();
  return doc ? toDTO(doc as unknown as RawAd) : null;
}

/**
 * Add a payment only if nobody changed the advertisement since it was read (`expectedUpdatedAt`).
 * Two people recording a payment at the same moment would otherwise both pass the "not more than the balance" check.
 */
export async function pushPaymentIfUnchanged(villageId: string, id: string, expectedUpdatedAt: string, payment: PaymentInput, paymentStatus: "paid" | "unpaid" | "partial", actorId: string): Promise<AdvertisementDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await Advertisement.findOneAndUpdate(
    { _id, villageId: vid(villageId), updatedAt: new Date(expectedUpdatedAt) },
    { $push: { payments: { ...payment, paidAt: new Date(), recordedBy: new Types.ObjectId(actorId) } }, $set: { paymentStatus, updatedBy: new Types.ObjectId(actorId) } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  return doc ? toDTO(doc as unknown as RawAd) : null;
}

export async function pullPaymentIfUnchanged(villageId: string, id: string, paymentId: string, expectedUpdatedAt: string, paymentStatus: "paid" | "unpaid" | "partial", actorId: string): Promise<AdvertisementDTO | null> {
  const _id = oid(id);
  const pid = oid(paymentId);
  if (!_id || !pid) return null;
  await connectDB();
  const doc = await Advertisement.findOneAndUpdate(
    { _id, villageId: vid(villageId), updatedAt: new Date(expectedUpdatedAt) },
    { $pull: { payments: { _id: pid } }, $set: { paymentStatus, updatedBy: new Types.ObjectId(actorId) } },
    { returnDocument: "after" },
  ).lean();
  return doc ? toDTO(doc as unknown as RawAd) : null;
}

export async function deleteAdById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return (await Advertisement.deleteOne({ _id, villageId: vid(villageId) })).deletedCount === 1;
}

/** The ad to show for a placement right now (or null). Only public fields leave this function. */
export async function getLiveAd(villageId: string, placement: AdPlacement, now = new Date()): Promise<PublicAdDTO | null> {
  await connectDB();
  const doc = await Advertisement.findOne(buildLiveAdFilter(villageId, placement, now)).sort({ startDate: -1, _id: -1 }).lean();
  if (!doc) return null;
  const dto = toDTO(doc as unknown as RawAd);
  const image = dto.images.find((i) => i.url && i.thumbUrl);
  if (!image) return null;
  return { id: dto.id, placement: dto.placement, businessName: dto.businessName, advertiserName: dto.advertiserName, linkUrl: dto.linkUrl, image };
}
