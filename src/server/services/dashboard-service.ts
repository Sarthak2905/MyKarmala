import "server-only";
import type { AuthUser } from "@/lib/auth/types";
import { userCan } from "@/lib/permissions";
import { ForbiddenError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import { getDashboardStats, type DashboardStats } from "@/server/repositories/stats-repository";

/** Each section is included only if the viewer may manage that module, so a number never reaches someone who cannot open the module (advertisement money especially). */
export type VisibleStats = { [K in keyof DashboardStats]: DashboardStats[K] | null };

export async function getStatsFor(actor: AuthUser): Promise<VisibleStats> {
  if (!userCan(actor, "dashboard:view")) throw new ForbiddenError();
  const villageId = actor.villageId ?? (await getDefaultVillage()).id;
  const all = await getDashboardStats(villageId);
  return {
    businesses: userCan(actor, "businesses:manage") ? all.businesses : null,
    services: userCan(actor, "services:manage") ? all.services : null,
    news: userCan(actor, "news:manage") ? all.news : null,
    rentals: userCan(actor, "rentals:manage") ? all.rentals : null,
    classifieds: userCan(actor, "classifieds:manage") ? all.classifieds : null,
    health: userCan(actor, "health:manage") ? all.health : null,
    ads: userCan(actor, "advertisements:manage") ? all.ads : null,
  };
}
