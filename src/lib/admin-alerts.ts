import { rupee } from "@/lib/format";
import type { VisibleStats } from "@/server/services/dashboard-service";

export type Alert = { id: string; text: string; href: string };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What needs attention, from numbers the viewer is already allowed to see (a null section never produces an alert). */
export function buildAlerts(stats: VisibleStats | null): Alert[] {
  if (!stats) return [];
  const alerts: Alert[] = [];
  if (stats.ads) {
    if (stats.ads.endingSoon > 0) alerts.push({ id: "ads-ending", text: `${plural(stats.ads.endingSoon, "advertisement ends", "advertisements end")} within 7 days`, href: "/admin/advertisements?status=active" });
    if (stats.ads.unpaid > 0) alerts.push({ id: "ads-unpaid", text: `${rupee(stats.ads.unpaidAmount)} still due on ${plural(stats.ads.unpaid, "advertisement", "advertisements")}`, href: "/admin/advertisements?payment=unpaid" });
  }
  const drafts: [string, number | undefined, string][] = [
    ["news", stats.news?.draft, "/admin/news?status=draft"],
    ["businesses", stats.businesses?.draft, "/admin/businesses?status=draft"],
    ["services", stats.services?.draft, "/admin/services?status=draft"],
    ["rentals", stats.rentals?.draft, "/admin/rentals?status=draft"],
    ["buy & sell", stats.classifieds?.draft, "/admin/market?status=draft"],
    ["health", stats.health?.draft, "/admin/health?status=draft"],
  ];
  for (const [name, count, href] of drafts) if (count && count > 0) alerts.push({ id: `draft-${name}`, text: `${plural(count, "draft", "drafts")} in ${name}`, href });
  return alerts;
}
