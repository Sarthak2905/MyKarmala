import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { ActivityLog } from "@/models";

export type ActivityInput = {
  action: string;
  actor?: { id: string; name: string } | null;
  villageId?: string | null;
  entityType?: string;
  entityId?: string;
  summary?: string;
  ip?: string;
};

/** Write an audit entry. It must never break the request it describes, so errors are only logged. */
export async function logActivity(input: ActivityInput): Promise<void> {
  try {
    await connectDB();
    await ActivityLog.create({
      action: input.action,
      actorId: input.actor ? new Types.ObjectId(input.actor.id) : undefined,
      actorName: input.actor?.name ?? "",
      villageId: input.villageId ? new Types.ObjectId(input.villageId) : null,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary?.slice(0, 300) ?? "",
      ip: input.ip,
    });
  } catch (error) {
    console.error("Audit log write failed:", error instanceof Error ? error.message : "unknown");
  }
}
