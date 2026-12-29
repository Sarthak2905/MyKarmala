import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { escapeRegex } from "@/lib/search";
import type { Pagination } from "@/lib/pagination";
import { ActivityLog } from "@/models";
import type { Paged } from "@/types/business";

export type LogDTO = { id: string; action: string; actorName: string; entityType: string; summary: string; createdAt: string };
type RawLog = { _id: Types.ObjectId; action: string; actorName?: string; entityType?: string; summary?: string; createdAt: Date };

/**
 * Activity of this village, plus village-less entries (sign-ins, account changes made before a village was known).
 * `prefix` limits to one area, for example "business." or "auth.".
 */
export async function listLogs(villageId: string, opts: { prefix?: string }, pg: Pagination): Promise<Paged<LogDTO>> {
  await connectDB();
  const filter = {
    $or: [{ villageId: new Types.ObjectId(villageId) }, { villageId: null }],
    ...(opts.prefix ? { action: new RegExp(`^${escapeRegex(opts.prefix)}`) } : {}),
  };
  const [docs, total] = await Promise.all([ActivityLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(pg.skip).limit(pg.limit).lean(), ActivityLog.countDocuments(filter)]);
  return {
    items: (docs as unknown as RawLog[]).map((d) => ({ id: String(d._id), action: d.action, actorName: d.actorName ?? "", entityType: d.entityType ?? "", summary: d.summary ?? "", createdAt: d.createdAt.toISOString() })),
    total,
  };
}
