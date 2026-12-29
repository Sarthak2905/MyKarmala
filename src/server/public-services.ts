import "server-only";
import { cache } from "react";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import type { PublicServiceQuery } from "@/lib/validations/service";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/service-repository";
import type { ServiceDTO } from "@/types/service";

/** Read-only data for the public site. Only published services, only the default village. */

export async function getServiceListing(query: PublicServiceQuery) {
  const village = await getDefaultVillage();
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 12 });
  const { items, total } = await repo.listPublicServices(village.id, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export const getServiceDetail = cache(async (slug: string): Promise<{ service: ServiceDTO; related: ServiceDTO[] } | null> => {
  const village = await getDefaultVillage();
  const service = await repo.getPublicServiceBySlug(village.id, slug);
  if (!service) return null;
  return { service, related: await repo.listRelatedPublicServices(village.id, service.category, service.id, 3) };
});

export type HomeServices = { services: ServiceDTO[]; failed: boolean };

/** For the homepage. A database problem must not take the whole homepage down, so it returns an empty result and logs. */
export const getHomeServices = cache(async (): Promise<HomeServices> => {
  try {
    const village = await getDefaultVillage();
    const { items } = await repo.listPublicServices(village.id, { sort: "newest", page: 1 }, { page: 1, pageSize: 6, skip: 0, limit: 6 });
    return { services: items, failed: false };
  } catch (error) {
    console.error("Homepage services failed:", error instanceof Error ? error.name : "unknown");
    return { services: [], failed: true };
  }
});
