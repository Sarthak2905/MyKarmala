"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

const labels: Record<string, string> = {
  admin: "Admin", dashboard: "Dashboard", businesses: "Businesses", services: "Services", news: "News",
  rentals: "Rentals", market: "Buy & Sell", health: "Health", contacts: "Important Contacts", slides: "Home Slider", advertisements: "Advertisements", "gold-rates": "Gold Rates", users: "Users",
  settings: "Settings", "activity-logs": "Activity Logs", forbidden: "Access denied", categories: "Categories", new: "Add", edit: "Edit",
};

export function Breadcrumbs() {
  const segments = usePathname().split("/").filter(Boolean);
  const crumbs = segments.map((seg, i) => ({ href: "/" + segments.slice(0, i + 1).join("/"), label: labels[seg] ?? seg }));
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-1.5 text-sm text-ink-soft">
        {crumbs.map((c, i) => (
          <li key={c.href} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={14} aria-hidden="true" />}
            {i === crumbs.length - 1 || c.href === "/admin"
              ? <span className={i === crumbs.length - 1 ? "font-medium text-forest-900" : ""} aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</span>
              : <Link href={c.href} className="hover:text-forest-800">{c.label}</Link>}
          </li>
        ))}
      </ol>
    </nav>
  );
}