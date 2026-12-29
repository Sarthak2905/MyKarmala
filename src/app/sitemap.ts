import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";
import { getDynamicSitemapEntries } from "@/server/sitemap-data";

export const revalidate = 3600;

export const STATIC_PATHS = ["/", "/news", "/businesses", "/services", "/rentals", "/market", "/agriculture", "/directory", "/health", "/gold-rates", "/about", "/contact", "/advertise"] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = await getDynamicSitemapEntries();
  return [
    ...STATIC_PATHS.map((path) => ({ url: absoluteUrl(path), changeFrequency: path === "/" || path === "/gold-rates" ? ("daily" as const) : ("weekly" as const), priority: path === "/" ? 1 : 0.7 })),
    ...entries.map((e) => ({ url: absoluteUrl(e.path), lastModified: new Date(e.updatedAt), changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
