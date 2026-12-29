import { Types } from "mongoose";
import { escapeRegex } from "@/lib/search";
import type { AdminStatusFilter } from "@/lib/validations/business";
import type { ServiceSort } from "@/lib/validations/service";

/** Pure query builders (no database), so the exact filters can be unit tested. */

export type Filter = Record<string, unknown>;

const textMatch = (q: string): Filter => {
  const rx = new RegExp(escapeRegex(q), "i");
  return { $or: [{ providerName: rx }, { description: rx }, { address: rx }, { serviceAreas: rx }] };
};

/** What visitors may see: this village, published only. */
export function buildPublicServiceFilter(villageId: string, opts: { q?: string; category?: string; gaon?: string }): Filter {
  return {
    villageId: new Types.ObjectId(villageId),
    status: "published",
    ...(opts.category ? { category: opts.category } : {}),
    ...(opts.gaon ? { gaon: opts.gaon } : {}),
    ...(opts.q ? textMatch(opts.q) : {}),
  };
}

/** What admins see: this village, any status. "all" hides archived items. */
export function buildAdminServiceFilter(villageId: string, opts: { q?: string; status: AdminStatusFilter; category?: string }): Filter {
  return {
    villageId: new Types.ObjectId(villageId),
    status: opts.status === "all" ? { $ne: "archived" } : opts.status,
    ...(opts.category ? { category: opts.category } : {}),
    ...(opts.q ? textMatch(opts.q) : {}),
  };
}

export function serviceSortSpec(sort: ServiceSort): Record<string, 1 | -1> {
  return sort === "name" ? { providerName: 1, _id: 1 } : { createdAt: -1, _id: -1 };
}

/** Marathi-aware ordering for the "by name" sort. */
export const SERVICE_NAME_COLLATION = { locale: "mr", strength: 2 } as const;
