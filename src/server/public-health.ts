import "server-only";
import { cache } from "react";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import type { PublicHealthQuery } from "@/lib/validations/health";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/health-repository";
import type { HealthDTO } from "@/types/health";

export async function getHealthListing(query: PublicHealthQuery) {
  const village = await getDefaultVillage();
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 12 });
  const { items, total } = await repo.listPublicHealth(village.id, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export const getHealthDetail = cache(async (slug: string): Promise<{ item: HealthDTO; related: HealthDTO[] } | null> => {
  const village = await getDefaultVillage();
  const item = await repo.getPublicHealthBySlug(village.id, slug);
  if (!item) return null;
  return { item, related: await repo.listRelatedHealth(village.id, item.kind, item.id, 3) };
});
