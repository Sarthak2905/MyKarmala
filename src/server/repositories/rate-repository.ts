import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { GoldRate } from "@/models";
import type { GoldRateDTO } from "@/types/rate";

/** Data access for gold and silver rates. One document per manual update; the newest `effectiveAt` is the current rate. */

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);
const vid = (villageId: string) => new Types.ObjectId(villageId);

type RawRate = { _id: Types.ObjectId; gold24: number; gold22: number; silverPerKg: number; effectiveAt: Date; note?: string; createdAt: Date };

const toDTO = (d: RawRate): GoldRateDTO => ({
  id: String(d._id),
  gold24: d.gold24,
  gold22: d.gold22,
  silverPerKg: d.silverPerKg,
  effectiveAt: d.effectiveAt.toISOString(),
  note: d.note ?? "",
  createdAt: d.createdAt.toISOString(),
});

const NEWEST = { effectiveAt: -1, _id: -1 } as const;

/** The current rate: the newest entry whose time has come. */
export async function getCurrentRate(villageId: string, now = new Date()): Promise<GoldRateDTO | null> {
  await connectDB();
  const doc = await GoldRate.findOne({ villageId: vid(villageId), effectiveAt: { $lte: now } }).sort(NEWEST).lean();
  return doc ? toDTO(doc as unknown as RawRate) : null;
}

export async function listRates(villageId: string, limit: number, now = new Date()): Promise<GoldRateDTO[]> {
  await connectDB();
  const docs = await GoldRate.find({ villageId: vid(villageId), effectiveAt: { $lte: now } }).sort(NEWEST).limit(limit).lean();
  return (docs as unknown as RawRate[]).map(toDTO);
}

export async function findRateById(villageId: string, id: string): Promise<GoldRateDTO | null> {
  const _id = oid(id);
  if (!_id) return null;
  await connectDB();
  const doc = await GoldRate.findOne({ _id, villageId: vid(villageId) }).lean();
  return doc ? toDTO(doc as unknown as RawRate) : null;
}

export async function insertRate(villageId: string, data: { gold24: number; gold22: number; silverPerKg: number; effectiveAt: Date; note: string }, actorId: string): Promise<GoldRateDTO> {
  await connectDB();
  const doc = await GoldRate.create({ ...data, villageId: vid(villageId), updatedBy: new Types.ObjectId(actorId) });
  return toDTO(doc.toObject() as unknown as RawRate);
}

export async function deleteRateById(villageId: string, id: string): Promise<boolean> {
  const _id = oid(id);
  if (!_id) return false;
  await connectDB();
  return (await GoldRate.deleteOne({ _id, villageId: vid(villageId) })).deletedCount === 1;
}
