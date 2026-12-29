import "server-only";
import { cache } from "react";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import type { PublicBusinessQuery } from "@/lib/validations/business";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/business-repository";
import type { BusinessDTO, CategoryDTO } from "@/types/business";

/** Read-only data for the public site. Only published businesses, only the default village. */

export async function getBusinessListing(query: PublicBusinessQuery) {
  const village = await getDefaultVillage();
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 12 });
  const [{ items, total }, categories] = await Promise.all([repo.listPublicBusinesses(village.id, query, pg), repo.listCategories(village.id, { onlyActive: true })]);
  return { items, categories, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export const getBusinessDetail = cache(async (slug: string): Promise<{ business: BusinessDTO; related: BusinessDTO[] } | null> => {
  const village = await getDefaultVillage();
  const business = await repo.getPublicBusinessBySlug(village.id, slug);
  if (!business) return null;
  return { business, related: await repo.listRelatedPublicBusinesses(village.id, business.categoryId, business.id, 3) };
});

export type HomeBusinesses = { categories: CategoryDTO[]; businesses: BusinessDTO[]; featured: BusinessDTO[]; failed: boolean };

/** For the homepage. A database problem must not take the whole homepage down, so it returns an empty result and logs. */
export const getHomeBusinesses = cache(async (): Promise<HomeBusinesses> => {
  try {
    const village = await getDefaultVillage();
    const [categories, list] = await Promise.all([
      repo.listCategories(village.id, { onlyActive: true }),
      repo.listPublicBusinesses(village.id, { sort: "featured", page: 1 }, { page: 1, pageSize: 4, skip: 0, limit: 4 }),
    ]);
    return { categories, businesses: list.items, featured: list.items.slice(0, 3), failed: false };
  } catch (error) {
    console.error("Homepage businesses failed:", error instanceof Error ? error.name : "unknown");
    return { categories: [], businesses: [], featured: [], failed: true };
  }
});
