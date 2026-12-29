import "server-only";
import { cache } from "react";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/rate-repository";
import type { GoldRateDTO } from "@/types/rate";

export type RatesView = { current: GoldRateDTO | null; history: GoldRateDTO[]; failed: boolean };

/** Latest rate plus recent history for the rates page. */
export const getRatesView = cache(async (historyLimit = 15): Promise<RatesView> => {
  try {
    const village = await getDefaultVillage();
    const history = await repo.listRates(village.id, historyLimit);
    return { current: history[0] ?? null, history, failed: false };
  } catch (error) {
    console.error("Rates failed:", error instanceof Error ? error.name : "unknown");
    return { current: null, history: [], failed: true };
  }
});

/** For the homepage sidebar. Same data, a single row. */
export const getCurrentRateForHome = cache(async (): Promise<{ current: GoldRateDTO | null; failed: boolean }> => {
  const { current, failed } = await getRatesView(1);
  return { current, failed };
});
