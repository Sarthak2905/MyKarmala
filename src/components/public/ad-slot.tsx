import type { ReactNode } from "react";
import { AdView } from "@/components/public/ad-view";
import type { AdPlacement } from "@/lib/constants";
import { getAdFor } from "@/server/public-ads";

/** Shows the live advertisement for a place, or `fallback` (usually nothing, or the "advertise here" box). */
export async function AdSlot({ placement, shape = "wide", priority = false, fallback = null }: { placement: AdPlacement; shape?: "wide" | "box"; priority?: boolean; fallback?: ReactNode }) {
  const ad = await getAdFor(placement);
  if (!ad) return <>{fallback}</>;
  return <AdView ad={ad} shape={shape} priority={priority} />;
}
