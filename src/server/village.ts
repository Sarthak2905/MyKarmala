import "server-only";
import { cache } from "react";
import { connectDB } from "@/lib/db/connect";
import { getEnv } from "@/lib/env";
import { Village } from "@/models";
import { VillageNotFoundError } from "@/server/errors";

export type VillageInfo = { id: string; slug: string; name: string };

/**
 * The village this site shows. Today there is one (DEFAULT_VILLAGE_SLUG, "jeur").
 * Everything downstream takes a villageId argument, so serving another village later means changing only this function.
 */
export const getDefaultVillage = cache(async (): Promise<VillageInfo> => {
  await connectDB();
  const village = await Village.findOne({ slug: getEnv().DEFAULT_VILLAGE_SLUG, isActive: true });
  if (!village) throw new VillageNotFoundError();
  return { id: String(village._id), slug: village.slug, name: village.name };
});
