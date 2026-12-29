import "server-only";
import { normalizeSearch } from "@/lib/search";
import {
  parsePublicBusinessQuery,
} from "@/lib/validations/business";
import { parsePublicClassifiedQuery } from "@/lib/validations/classified";
import { parsePublicNewsQuery } from "@/lib/validations/news";
import { parsePublicRentalQuery } from "@/lib/validations/rental";
import { parsePublicServiceQuery } from "@/lib/validations/service";
import { getBusinessListing } from "@/server/public-businesses";
import { getClassifiedListing } from "@/server/public-classifieds";
import { getContacts } from "@/server/public-contacts";
import { getNewsListing } from "@/server/public-news";
import { getRentalListing } from "@/server/public-rentals";
import { getServiceListing } from "@/server/public-services";
import type { BusinessDTO } from "@/types/business";
import type { ClassifiedDTO } from "@/types/classified";
import type { ContactDTO } from "@/types/contact";
import type { NewsDTO } from "@/types/news";
import type { RentalDTO } from "@/types/rental";
import type { ServiceDTO } from "@/types/service";

export const SEARCH_LIMIT = 6;

export type SearchResults = {
  q: string;
  rentals: RentalDTO[];
  market: ClassifiedDTO[];
  farm: ClassifiedDTO[];
  businesses: BusinessDTO[];
  services: ServiceDTO[];
  contacts: ContactDTO[];
  news: NewsDTO[];
  /** Sections whose lookup failed, so the page can say so instead of claiming "nothing found". */
  failed: string[];
};

/** One failing module must not blank the whole search page. */
async function safe<T>(name: string, failed: string[], run: () => Promise<T[]>): Promise<T[]> {
  try {
    return (await run()).slice(0, SEARCH_LIMIT);
  } catch (error) {
    console.error(`Search (${name}) failed:`, error instanceof Error ? error.name : "unknown");
    failed.push(name);
    return [];
  }
}

/** Search every public module for one phrase. Only published items, only the default village; the same filters as the module pages. */
export async function searchAll(raw: string | undefined, gaon?: string): Promise<SearchResults | null> {
  const q = normalizeSearch(raw);
  if (!q) return null;
  const failed: string[] = [];
  const params = { q, ...(gaon ? { gaon } : {}) };
  const needle = q.toLocaleLowerCase();
  const [rentals, market, farm, businesses, services, contacts, news] = await Promise.all([
    safe("rentals", failed, async () => (await getRentalListing(parsePublicRentalQuery(params))).items),
    safe("market", failed, async () => (await getClassifiedListing({ ...parsePublicClassifiedQuery(params), group: "market" })).items),
    safe("farm", failed, async () => (await getClassifiedListing({ ...parsePublicClassifiedQuery(params), group: "farm" })).items),
    safe("businesses", failed, async () => (await getBusinessListing(parsePublicBusinessQuery(params))).items),
    safe("services", failed, async () => (await getServiceListing(parsePublicServiceQuery(params))).items),
    safe("contacts", failed, async () => {
      const all = await getContacts({ gaon: params.gaon });
      return all.filter((c) => [c.name, c.categoryLabel, c.address].some((f) => f.toLocaleLowerCase().includes(needle)));
    }),
    safe("news", failed, async () => (await getNewsListing(parsePublicNewsQuery({ q }))).items),
  ]);
  return { q, rentals, market, farm, businesses, services, contacts, news, failed };
}
