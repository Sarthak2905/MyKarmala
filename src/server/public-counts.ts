import "server-only";
import { cache } from "react";
import { getDefaultVillage } from "@/server/village";
import { countSections, type SectionCounts } from "@/server/repositories/count-repository";

const ZERO: SectionCounts = { market: 0, rentals: 0, businesses: 0, services: 0, health: 0, farm: 0, reading: 0, contacts: 0, news: 0 };

/** Counts for the home page boxes. If the database is down the boxes still show, with 0, instead of breaking the page. */
export const getSectionCounts = cache(async (): Promise<SectionCounts> => {
  try {
    const village = await getDefaultVillage();
    return await countSections(village.id);
  } catch (error) {
    console.error("Section counts failed:", error instanceof Error ? error.name : "unknown");
    return ZERO;
  }
});