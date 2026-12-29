import "server-only";
import { cache } from "react";
import { maskVehicleNumber } from "@/lib/classified-display";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import type { PublicRentalQuery } from "@/lib/validations/rental";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/rental-repository";
import type { RentalDTO } from "@/types/rental";

/** Visitors never receive a full vehicle registration number: the last four characters are hidden here, on the server. */
export function toPublicRental(r: RentalDTO): RentalDTO {
  return r.vehicleHire ? { ...r, vehicleHire: { ...r.vehicleHire, number: maskVehicleNumber(r.vehicleHire.number) } } : r;
}

export async function getRentalListing(query: PublicRentalQuery) {
  const village = await getDefaultVillage();
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 12 });
  const { items, total } = await repo.listPublicRentals(village.id, query, pg);
  return { items: items.map(toPublicRental), meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export const getRentalDetail = cache(async (slug: string): Promise<{ rental: RentalDTO; related: RentalDTO[] } | null> => {
  const village = await getDefaultVillage();
  const rental = await repo.getPublicRentalBySlug(village.id, slug);
  if (!rental) return null;
  return { rental: toPublicRental(rental), related: (await repo.listRelatedRentals(village.id, rental.type, rental.id, 3)).map(toPublicRental) };
});

export type HomeRentals = { rentals: RentalDTO[]; failed: boolean };

export const getHomeRentals = cache(async (): Promise<HomeRentals> => {
  try {
    const village = await getDefaultVillage();
    const { items } = await repo.listPublicRentals(village.id, { availability: "available", sort: "newest" }, { page: 1, pageSize: 3, skip: 0, limit: 3 });
    return { rentals: items.map(toPublicRental), failed: false };
  } catch (error) {
    console.error("Homepage rentals failed:", error instanceof Error ? error.name : "unknown");
    return { rentals: [], failed: true };
  }
});
