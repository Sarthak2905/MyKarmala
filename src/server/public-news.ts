import "server-only";
import { cache } from "react";
import { buildPageMeta, parsePagination } from "@/lib/pagination";
import type { PublicNewsQuery } from "@/lib/validations/news";
import { getDefaultVillage } from "@/server/village";
import * as repo from "@/server/repositories/news-repository";
import type { NewsDTO } from "@/types/news";

/** Read-only data for the public site. Only published stories, only the default village. */

export async function getNewsListing(query: PublicNewsQuery) {
  const village = await getDefaultVillage();
  const pg = parsePagination({ page: query.page }, { defaultPageSize: 12 });
  const { items, total } = await repo.listPublicNews(village.id, query, pg);
  return { items, meta: buildPageMeta(total, pg.page, pg.pageSize) };
}

export const getNewsDetail = cache(async (slug: string): Promise<{ story: NewsDTO; related: NewsDTO[] } | null> => {
  const village = await getDefaultVillage();
  const story = await repo.getPublicNewsBySlug(village.id, slug);
  if (!story) return null;
  return { story, related: await repo.listRelatedNews(village.id, story.category, story.id, 3) };
});

export type HomeNews = { lead: NewsDTO | null; side: NewsDTO[]; more: NewsDTO[]; failed: boolean };

/** Homepage: 1 lead + 3 side + 6 more, from one query. A database problem must not take the homepage down. */
export const getHomeNews = cache(async (): Promise<HomeNews> => {
  try {
    const village = await getDefaultVillage();
    const items = await repo.listHomeNews(village.id, 10);
    return { lead: items[0] ?? null, side: items.slice(1, 4), more: items.slice(4), failed: false };
  } catch (error) {
    console.error("Homepage news failed:", error instanceof Error ? error.name : "unknown");
    return { lead: null, side: [], more: [], failed: true };
  }
});

/** A short list for a themed block (reading corner, farm news). A database problem gives an empty list, never an error page. */
export async function getNewsByCategories(categories: readonly string[], limit: number): Promise<NewsDTO[]> {
  try {
    const village = await getDefaultVillage();
    return await repo.listNewsByCategories(village.id, categories, limit);
  } catch (error) {
    console.error("Themed news failed:", error instanceof Error ? error.name : "unknown");
    return [];
  }
}
