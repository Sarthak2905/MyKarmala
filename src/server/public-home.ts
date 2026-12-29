import "server-only";
import { cache } from "react";
import { listingPrice } from "@/lib/classified-display";
import { CONTACT_CATEGORIES, READING_CATEGORIES, placeText } from "@/lib/constants";
import { rupee } from "@/lib/format";
import { parsePublicClassifiedQuery } from "@/lib/validations/classified";
import { getClassifiedListing } from "@/server/public-classifieds";
import { getContacts } from "@/server/public-contacts";
import { getNewsByCategories } from "@/server/public-news";
import { getHomeRentals } from "@/server/public-rentals";
import type { ClassifiedDTO } from "@/types/classified";
import type { ContactDTO } from "@/types/contact";
import type { ImageDTO } from "@/types/image";
import type { NewsDTO } from "@/types/news";

export type NewListing = { id: string; href: string; title: string; tag: string; price: string; place: string; whatsapp: string; image: ImageDTO | undefined; slug: string; when: string };

const RENTAL_UNIT: Record<string, string> = { month: "महिना", day: "दिवस" };

const fromClassified = (c: ClassifiedDTO): NewListing => ({
  id: c.id, href: `/market/${c.slug}`, slug: c.slug, title: c.title, tag: c.categoryLabel, price: listingPrice(c, false),
  place: placeText(c.gaon, c.locality), whatsapp: c.whatsapp, image: c.images[0], when: c.publishedAt ?? c.createdAt,
});

/** Newest rentals and for-sale listings together, newest first. Each source fails on its own. */
export const getNewListings = cache(async (limit = 6): Promise<NewListing[]> => {
  const [rentals, market] = await Promise.all([
    getHomeRentals().then((r) => r.rentals).catch(() => []),
    getClassifiedListing({ ...parsePublicClassifiedQuery({}), group: "market" }).then((l) => l.items.slice(0, limit)).catch((error: unknown) => {
      console.error("Homepage listings failed:", error instanceof Error ? error.name : "unknown");
      return [] as ClassifiedDTO[];
    }),
  ]);
  const all: NewListing[] = [
    ...rentals.map((r): NewListing => ({
      id: r.id, href: `/rentals/${r.slug}`, slug: r.slug, title: r.title, tag: r.typeLabel,
      price: `${rupee(r.amount)} / ${RENTAL_UNIT[r.unit] ?? r.unit}`, place: placeText(r.gaon, r.area), whatsapp: r.whatsapp, image: r.images[0], when: r.publishedAt ?? r.createdAt,
    })),
    ...market.map(fromClassified),
  ];
  return all.sort((a, b) => b.when.localeCompare(a.when)).slice(0, limit);
});

export const getFarmListings = cache(async (limit = 4): Promise<NewListing[]> => {
  try {
    const l = await getClassifiedListing({ ...parsePublicClassifiedQuery({}), group: "farm" });
    return l.items.slice(0, limit).map(fromClassified);
  } catch (error) {
    console.error("Homepage farm failed:", error instanceof Error ? error.name : "unknown");
    return [];
  }
});

/** One contact per kind (tehsil, police, hospital, electricity, bus depot, railway), in that order. */
export const getHomeContacts = cache(async (): Promise<ContactDTO[]> => {
  try {
    const all = await getContacts({});
    const picked: ContactDTO[] = [];
    for (const cat of CONTACT_CATEGORIES) {
      if (cat.slug === "panchayat" || cat.slug === "other") continue;
      const hit = all.find((c) => c.category === cat.slug);
      if (hit) picked.push(hit);
    }
    return picked;
  } catch (error) {
    console.error("Homepage contacts failed:", error instanceof Error ? error.name : "unknown");
    return [];
  }
});

export const getReading = cache(async (): Promise<NewsDTO[]> => getNewsByCategories(READING_CATEGORIES, 4));
