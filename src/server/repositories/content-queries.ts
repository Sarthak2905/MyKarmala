import { Types } from "mongoose";
import { FARM_CATEGORY_SLUGS, MARKET_CATEGORY_SLUGS } from "@/lib/constants";
import { escapeRegex } from "@/lib/search";
import type { AdPaymentFilter, AdStatusFilter } from "@/lib/validations/advertisement";
import type { AdminStatusFilter } from "@/lib/validations/business";
import type { RentalSort } from "@/lib/validations/rental";

/** Pure query builders for news, rentals and advertisements (no database), so the exact filters can be unit tested. */

export type Filter = Record<string, unknown>;
const village = (id: string) => new Types.ObjectId(id);
const anyOf = (q: string, fields: string[]): Filter => {
  const rx = new RegExp(escapeRegex(q), "i");
  return { $or: fields.map((f) => ({ [f]: rx })) };
};

// ----- news -----
const NEWS_FIELDS = ["title", "summary", "body"];

export function buildPublicNewsFilter(villageId: string, opts: { q?: string; category?: string }): Filter {
  return { villageId: village(villageId), status: "published", ...(opts.category ? { category: opts.category } : {}), ...(opts.q ? anyOf(opts.q, NEWS_FIELDS) : {}) };
}
export function buildAdminNewsFilter(villageId: string, opts: { q?: string; status: AdminStatusFilter; category?: string }): Filter {
  return { villageId: village(villageId), status: opts.status === "all" ? { $ne: "archived" } : opts.status, ...(opts.category ? { category: opts.category } : {}), ...(opts.q ? anyOf(opts.q, NEWS_FIELDS) : {}) };
}
/** Newest first. `_id` breaks ties so pages never repeat or skip an item. */
export const NEWS_SORT = { publishedAt: -1, _id: -1 } as const;
/** Homepage order: featured stories first, then newest. */
export const HOME_NEWS_SORT = { isFeatured: -1, publishedAt: -1, _id: -1 } as const;

// ----- rentals -----
const RENTAL_FIELDS = ["title", "description", "area", "address"];

export function buildPublicRentalFilter(villageId: string, opts: { gaon?: string; q?: string; type?: string; vehicleKind?: string; availability: "available" | "all" }): Filter {
  return {
    villageId: village(villageId),
    status: "published",
    ...(opts.gaon ? { gaon: opts.gaon } : {}),
    ...(opts.availability === "available" ? { availability: "available" } : {}),
    ...(opts.type ? { type: opts.type } : {}),
    ...(opts.type === "vehicle" && opts.vehicleKind ? { "vehicleHire.vehicleKind": opts.vehicleKind } : {}),
    ...(opts.q ? anyOf(opts.q, RENTAL_FIELDS) : {}),
  };
}
export function buildAdminRentalFilter(villageId: string, opts: { q?: string; status: AdminStatusFilter; type?: string }): Filter {
  return { villageId: village(villageId), status: opts.status === "all" ? { $ne: "archived" } : opts.status, ...(opts.type ? { type: opts.type } : {}), ...(opts.q ? anyOf(opts.q, RENTAL_FIELDS) : {}) };
}
export function rentalSortSpec(sort: RentalSort): Record<string, 1 | -1> {
  if (sort === "price_low") return { amount: 1, _id: 1 };
  if (sort === "price_high") return { amount: -1, _id: -1 };
  return { createdAt: -1, _id: -1 };
}

// ----- health -----
const HEALTH_FIELDS = ["name", "doctorName", "specialization", "address", "facilities", "schemes"];

export function buildPublicHealthFilter(villageId: string, opts: { gaon?: string; q?: string; kind?: string; test?: string; scheme?: boolean }): Filter {
  return {
    villageId: village(villageId),
    status: "published",
    ...(opts.gaon ? { gaon: opts.gaon } : {}),
    ...(opts.kind ? { kind: opts.kind } : {}),
    ...(opts.test ? { tests: opts.test } : {}),
    // "Hospitals where a government scheme is accepted": only clinics with at least one scheme listed.
    ...(opts.scheme ? { kind: "clinic", "schemes.0": { $exists: true } } : {}),
    ...(opts.q ? anyOf(opts.q, HEALTH_FIELDS) : {}),
  };
}
export function buildAdminHealthFilter(villageId: string, opts: { q?: string; status: AdminStatusFilter; kind?: string }): Filter {
  return { villageId: village(villageId), status: opts.status === "all" ? { $ne: "archived" } : opts.status, ...(opts.kind ? { kind: opts.kind } : {}), ...(opts.q ? anyOf(opts.q, HEALTH_FIELDS) : {}) };
}
/** Round-the-clock services first (they matter most in an emergency), then newest. */
export const HEALTH_SORT = { open24x7: -1, createdAt: -1, _id: -1 } as const;

// ----- classifieds (buy and sell) -----
const CLASSIFIED_FIELDS = ["title", "description", "locality", "vehicle.model", "farm.kind", "farm.make", "farm.model", "farm.workKind"];

export function buildPublicClassifiedFilter(villageId: string, opts: { gaon?: string; q?: string; category?: string; group?: "market" | "farm"; state: "available" | "all" }): Filter {
  return {
    villageId: village(villageId),
    status: "published",
    ...(opts.gaon ? { gaon: opts.gaon } : {}),
    ...(opts.state === "available" ? { saleState: "available" } : {}),
    // One list page shows one group of categories; a chosen category must belong to it.
    ...(opts.category ? { category: opts.category } : opts.group ? { category: { $in: opts.group === "farm" ? [...FARM_CATEGORY_SLUGS] : [...MARKET_CATEGORY_SLUGS] } } : {}),
    ...(opts.q ? anyOf(opts.q, CLASSIFIED_FIELDS) : {}),
  };
}
export function buildAdminClassifiedFilter(villageId: string, opts: { q?: string; status: AdminStatusFilter; category?: string }): Filter {
  return { villageId: village(villageId), status: opts.status === "all" ? { $ne: "archived" } : opts.status, ...(opts.category ? { category: opts.category } : {}), ...(opts.q ? anyOf(opts.q, CLASSIFIED_FIELDS) : {}) };
}
/** Listings without a price ("call for price") sort last when sorting by price, in both directions. */
export function classifiedSortSpec(sort: "newest" | "price_low" | "price_high"): Record<string, 1 | -1> {
  if (sort === "price_low") return { hasPrice: -1, price: 1, _id: 1 };
  if (sort === "price_high") return { hasPrice: -1, price: -1, _id: -1 };
  return { createdAt: -1, _id: -1 };
}

// ----- advertisements -----
/** Ads visitors may see right now: published ("active") and inside their date window. */
export function buildLiveAdFilter(villageId: string, placement: string, now: Date): Filter {
  // An ad without a banner picture has nothing to show, so it is never "live".
  return { villageId: village(villageId), status: "active", placement, startDate: { $lte: now }, endDate: { $gte: now }, "images.0": { $exists: true } };
}

/**
 * Admin list filter. "expired" is not stored: it means "was active (or paused) and the end date has passed",
 * so the status filter turns it into a date condition instead of trusting a stored value.
 */
export function buildAdminAdFilter(villageId: string, opts: { q?: string; status: AdStatusFilter; payment: AdPaymentFilter }, now: Date): Filter {
  const filter: Filter = { villageId: village(villageId) };
  if (opts.status === "expired") {
    filter.status = { $in: ["active", "paused", "expired"] };
    filter.endDate = { $lt: now };
  } else if (opts.status === "active") {
    filter.status = "active";
    filter.endDate = { $gte: now };
  } else if (opts.status === "paused") {
    // A paused ad whose end date has passed is shown as expired, so it belongs under "expired", not here.
    filter.status = "paused";
    filter.endDate = { $gte: now };
  } else if (opts.status !== "all") {
    filter.status = opts.status;
  }
  if (opts.payment !== "all") filter.paymentStatus = opts.payment;
  if (opts.q) Object.assign(filter, anyOf(opts.q, ["advertiserName", "businessName"]));
  return filter;
}
