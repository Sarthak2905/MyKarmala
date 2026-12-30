import "server-only";
import { cache } from "react";
import { MAX_SLIDES } from "@/lib/validations/home-slide";
import type { PublicSlide } from "@/types/home-slide";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/home-slide-repository";

/** The published slider photos, in the owner's order. A problem here must never break the home page, so any failure just means "no slider". */
export const getHomeSlides = cache(async (): Promise<PublicSlide[]> => {
  try {
    const village = await getDefaultVillage();
    const slides = await repo.listPublicSlides(village.id, MAX_SLIDES);
    return slides.flatMap((s) => (s.images[0]?.url ? [{ id: s.id, title: s.title, image: s.images[0] }] : []));
  } catch (error) {
    console.error("Home slider failed:", error instanceof Error ? error.name : "unknown");
    return [];
  }
});