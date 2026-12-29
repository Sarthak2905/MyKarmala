import Link from "next/link";
import { requirePermission } from "@/lib/auth/dal";
import { adminNav } from "@/lib/admin-nav";
import { formatStamp, rupee } from "@/lib/format";
import { userCan, roleLabels } from "@/lib/permissions";
import { listActivity } from "@/server/services/log-service";
import { getStatsFor } from "@/server/services/dashboard-service";

export const metadata = { title: "Dashboard" };

type Card = { label: string; value: string; sub?: string; href: string };

export default async function DashboardPage() {
  const user = await requirePermission("dashboard:view");
  let stats: Awaited<ReturnType<typeof getStatsFor>> | null = null;
  let failed = false;
  try {
    stats = await getStatsFor(user);
  } catch (error) {
    console.error("Dashboard stats failed:", error instanceof Error ? error.name : "unknown");
    failed = true;
  }

  const cards: Card[] = [];
  if (stats?.businesses) cards.push({ label: "Businesses", value: String(stats.businesses.published), sub: `${stats.businesses.draft} draft`, href: "/admin/businesses" });
  if (stats?.services) cards.push({ label: "Services", value: String(stats.services.published), sub: `${stats.services.draft} draft`, href: "/admin/services" });
  if (stats?.news) cards.push({ label: "News stories", value: String(stats.news.published), sub: `${stats.news.draft} draft`, href: "/admin/news" });
  if (stats?.classifieds) cards.push({ label: "Buy & Sell listings", value: String(stats.classifieds.published), sub: `${stats.classifieds.available} available · ${stats.classifieds.draft} draft`, href: "/admin/market" });
  if (stats?.health) cards.push({ label: "Health listings", value: String(stats.health.published), sub: `${stats.health.draft} draft`, href: "/admin/health" });
  if (stats?.rentals) cards.push({ label: "Rental listings", value: String(stats.rentals.published), sub: `${stats.rentals.available} available · ${stats.rentals.draft} draft`, href: "/admin/rentals" });
  if (stats?.ads) {
    cards.push({ label: "Live advertisements", value: String(stats.ads.active), sub: stats.ads.endingSoon > 0 ? `${stats.ads.endingSoon} ending within 7 days` : "None ending soon", href: "/admin/advertisements" });
    cards.push({ label: "Fully paid ads", value: String(stats.ads.paid), href: "/admin/advertisements?payment=paid" });
    cards.push({ label: "Money still due", value: rupee(stats.ads.unpaidAmount), sub: `${stats.ads.unpaid} advertisement${stats.ads.unpaid === 1 ? "" : "s"}`, href: "/admin/advertisements?payment=unpaid" });
  }

  const recent = userCan(user, "activity-logs:view") ? await listActivity(user, { page: 1 }).catch(() => null) : null;

  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-2xl font-bold text-forest-900">Welcome, {user.name}</h1>
        <p className="mt-1 text-sm text-ink-soft">Signed in as {roleLabels[user.role]}.</p>
      </div>

      <section aria-label="Statistics">
        {failed && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">The numbers could not be loaded. Check the database connection and reload.</p>}
        {!failed && cards.length === 0 && <p className="text-sm text-ink-soft">There are no statistics for your role.</p>}
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((c) => (
            <li key={c.label}>
              <Link href={c.href} className="block rounded-xl border border-line bg-white p-5 hover:border-forest-500">
                <p className="text-sm text-ink-soft">{c.label}</p>
                <p className="mt-2 text-2xl font-bold text-forest-900">{c.value}</p>
                {c.sub && <p className="mt-1 text-xs text-ink-soft">{c.sub}</p>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {recent && recent.items.length > 0 && (
        <section aria-label="Recent activity" className="rounded-xl border border-line bg-white p-6">
          <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-forest-900">Recent activity</h2><Link href="/admin/activity-logs" className="text-sm text-forest-800 hover:underline">See all</Link></div>
          <ul className="mt-3 divide-y divide-line">
            {recent.items.slice(0, 8).map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span className="text-ink">{l.summary}</span><span className="text-xs text-ink-soft">{l.actorName} · {formatStamp(l.createdAt)}</span></li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Your access" className="rounded-xl border border-line bg-white p-6">
        <h2 className="text-lg font-bold text-forest-900">Your access</h2>
        <p className="mt-1 text-sm text-ink-soft">Sections your role can open. The server enforces this, not just the menu.</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {adminNav.map((i) => (
            <li key={i.href} className={`rounded-lg px-3 py-2 text-sm ${userCan(user, i.permission) ? "bg-forest-50 text-forest-800" : "bg-gray-50 text-gray-400 line-through"}`}>{i.label}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
