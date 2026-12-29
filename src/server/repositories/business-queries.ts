import { Types } from "mongoose";
import { escapeRegex } from "@/lib/search";
import type { AdminStatusFilter, BusinessSort } from "@/lib/validations/business";

/** Pure query builders (no database), so the exact filters can be unit tested. */

export type Filter = Record<string, unknown>;

const textMatch = (q: string): Filter => {
  const rx = new RegExp(escapeRegex(q), "i");
  return { $or: [{ name: rx }, { area: rx }, { description: rx }, { address: rx }] };
};

/** What visitors may see: this village, published only. */
export function buildPublicFilter(villageId: string, opts: { q?: string; categoryId?: Types.ObjectId; gaon?: string }): Filter {
  return {
    villageId: new Types.ObjectId(villageId),
    status: "published",
    ...(opts.categoryId ? { categoryId: opts.categoryId } : {}),
    ...(opts.gaon ? { gaon: opts.gaon } : {}),
    ...(opts.q ? textMatch(opts.q) : {}),
  };
}

/** What admins see: this village, any status. "all" hides archived items. */
export function buildAdminFilter(villageId: string, opts: { q?: string; status: AdminStatusFilter; categoryId?: string }): Filter {
  return {
    villageId: new Types.ObjectId(villageId),
    status: opts.status === "all" ? { $ne: "archived" } : opts.status,
    ...(opts.categoryId ? { categoryId: new Types.ObjectId(opts.categoryId) } : {}),
    ...(opts.q ? textMatch(opts.q) : {}),
  };
}

export function sortSpec(sort: BusinessSort): Record<string, 1 | -1> {
  if (sort === "newest") return { createdAt: -1, _id: -1 };
  if (sort === "name") return { name: 1, _id: 1 };
  return { isFeatured: -1, createdAt: -1, _id: -1 }; // featured first, then newest
}

/** Marathi-aware ordering for the "by name" sort. */
export const NAME_COLLATION = { locale: "mr", strength: 2 } as const;
