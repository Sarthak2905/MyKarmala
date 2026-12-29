import "server-only";
import { cache } from "react";
import type { AdPlacement } from "@/lib/constants";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/ad-repository";
import type { PublicAdDTO } from "@/types/advertisement";

/**
 * The advertisement to show in a place, or null. Only public fields are returned (no amounts, notes or contact).
 * An advertising problem must never break the page it sits on, so every failure just means "no ad".
 */
export const getAdFor = cache(async (placement: AdPlacement): Promise<PublicAdDTO | null> => {
  try {
    const village = await getDefaultVillage();
    return await repo.getLiveAd(village.id, placement);
  } catch (error) {
    console.error("Advertisement lookup failed:", error instanceof Error ? error.name : "unknown");
    return null;
  }
});
