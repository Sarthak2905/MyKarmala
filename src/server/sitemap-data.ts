import "server-only";
import { SITEMAP_LIMIT } from "@/lib/seo";
import { getDefaultVillage } from "@/server/village";
import { listBusinessSitemap } from "@/server/repositories/business-repository";
import { listClassifiedSitemap } from "@/server/repositories/classified-repository";
import { listHealthSitemap } from "@/server/repositories/health-repository";
import { listNewsSitemap } from "@/server/repositories/news-repository";
import { listRentalsSitemap } from "@/server/repositories/rental-repository";
import { listServiceSitemap } from "@/server/repositories/service-repository";

export type SitemapEntry = { path: string; updatedAt: string };

/**
 * Every public detail page. If the database cannot be reached the list is empty, so the sitemap still serves the fixed pages
 * (a sitemap that returns an error tells search engines the whole site is down).
 */
export async function getDynamicSitemapEntries(): Promise<SitemapEntry[]> {
  try {
    const village = await getDefaultVillage();
    const [businesses, services, news, rentals, classifieds, health] = await Promise.all([
      listBusinessSitemap(village.id, SITEMAP_LIMIT),
      listServiceSitemap(village.id, SITEMAP_LIMIT),
      listNewsSitemap(village.id, SITEMAP_LIMIT),
      listRentalsSitemap(village.id, SITEMAP_LIMIT),
      listClassifiedSitemap(village.id, SITEMAP_LIMIT),
      listHealthSitemap(village.id, SITEMAP_LIMIT),
    ]);
    const make = (prefix: string, rows: { slug: string; updatedAt: string }[]) => rows.map((r) => ({ path: `${prefix}/${r.slug}`, updatedAt: r.updatedAt }));
    return [...make("/news", news), ...make("/businesses", businesses), ...make("/services", services), ...make("/rentals", rentals), ...make("/market", classifieds), ...make("/health", health)];
  } catch (error) {
    console.error("Sitemap data failed:", error instanceof Error ? error.name : "unknown");
    return [];
  }
}
