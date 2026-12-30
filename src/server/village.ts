import "server-only";
import { cache } from "react";
import { connectDB } from "@/lib/db/connect";
import { getEnv } from "@/lib/env";
import { Village } from "@/models";
import { VillageNotFoundError } from "@/server/errors";

export type VillageInfo = { id: string; slug: string; name: string };

/** In production the village is remembered for a few minutes, so a page view does not spend a database round trip just to find out which village this is. */
const REMEMBER_MS = 5 * 60 * 1000;
let remembered: { value: VillageInfo; at: number } | null = null;

/** Forget the remembered village (used by tests and after the village is edited). */
export function forgetVillage() {
  remembered = null;
}

/**
 * The village this site shows. Today there is one (DEFAULT_VILLAGE_SLUG, "jeur").
 * Everything downstream takes a villageId argument, so serving another village later means changing only this function.
 */
export const getDefaultVillage = cache(async (): Promise<VillageInfo> => {
  const useMemory = process.env.NODE_ENV === "production";
  if (useMemory && remembered && Date.now() - remembered.at < REMEMBER_MS) return remembered.value;
  await connectDB();
  const village = await Village.findOne({ slug: getEnv().DEFAULT_VILLAGE_SLUG, isActive: true });
  if (!village) throw new VillageNotFoundError();
  const value = { id: String(village._id), slug: village.slug, name: village.name };
  if (useMemory) remembered = { value, at: Date.now() };
  return value;
});