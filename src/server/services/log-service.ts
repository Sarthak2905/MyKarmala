import "server-only";
import type { AuthUser } from "@/lib/auth/types";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import { userCan } from "@/lib/permissions";
import { ForbiddenError } from "@/server/errors";
import { getDefaultVillage } from "@/server/village";
import { listLogs } from "@/server/repositories/log-repository";

export const LOG_AREAS = [
  { prefix: "", label: "Everything" },
  { prefix: "auth.", label: "Sign-ins and passwords" },
  { prefix: "business.", label: "Businesses" },
  { prefix: "service.", label: "Services" },
  { prefix: "news.", label: "News" },
  { prefix: "rental.", label: "Rentals" },
  { prefix: "health.", label: "Health" },
  { prefix: "classified.", label: "Buy & Sell" },
  { prefix: "contact.", label: "Important contacts" },
  { prefix: "slide.", label: "Home slider" },
  { prefix: "rate.", label: "Gold rates" },
  { prefix: "ad.", label: "Advertisements" },
  { prefix: "user.", label: "Users" },
  { prefix: "image.", label: "Picture uploads" },
] as const;

/** Only the fixed prefixes above are accepted, so the filter can never be used to search the log with free text. */
export function parseLogArea(value: unknown): string {
  return typeof value === "string" && LOG_AREAS.some((a) => a.prefix === value) ? value : "";
}

export async function listActivity(actor: AuthUser, opts: { area?: unknown; page?: unknown }) {
  if (!userCan(actor, "activity-logs:view")) throw new ForbiddenError();
  const villageId = actor.villageId ?? (await getDefaultVillage()).id;
  const pg = parsePagination({ page: opts.page }, { defaultPageSize: 30 });
  const prefix = parseLogArea(opts.area);
  const { items, total } = await listLogs(villageId, { prefix: prefix || undefined }, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize), prefix };
}