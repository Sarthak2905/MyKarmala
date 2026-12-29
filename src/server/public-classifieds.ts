import "server-only";
import { cache } from "react";
import { maskVehicleNumber } from "@/lib/classified-display";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import type { PublicClassifiedQuery } from "@/lib/validations/classified";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/classified-repository";
import type { ClassifiedDTO } from "@/types/classified";

/**
 * Everything that leaves this file is meant for visitors. The full vehicle registration number is replaced here, on the server,
 * so the real number is never part of a public page or of the data sent to the browser.
 */
export function toPublic(c: ClassifiedDTO): ClassifiedDTO {
  return c.vehicle ? { ...c, vehicle: { ...c.vehicle, number: maskVehicleNumber(c.vehicle.number) } } : c;
}

export async function getClassifiedListing(query: PublicClassifiedQuery) {
  const village = await getDefaultVillage();
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 12 });
  const { items, total } = await repo.listPublicClassifieds(village.id, query, pg);
  return { items: items.map(toPublic), meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export const getClassifiedDetail = cache(async (slug: string): Promise<{ item: ClassifiedDTO; related: ClassifiedDTO[] } | null> => {
  const village = await getDefaultVillage();
  const item = await repo.getPublicClassifiedBySlug(village.id, slug);
  if (!item) return null;
  return { item: toPublic(item), related: (await repo.listRelatedClassifieds(village.id, item.category, item.id, 3)).map(toPublic) };
});
