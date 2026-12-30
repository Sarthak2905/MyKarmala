import type { Permission } from "./permissions";

export type NavItem = { href: string; label: string; icon: string; permission: Permission };

export const adminNav: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "LayoutDashboard", permission: "dashboard:view" },
  { href: "/admin/businesses", label: "Businesses", icon: "Store", permission: "businesses:manage" },
  { href: "/admin/services", label: "Services", icon: "Wrench", permission: "services:manage" },
  { href: "/admin/news", label: "News", icon: "Newspaper", permission: "news:manage" },
  { href: "/admin/rentals", label: "Rentals", icon: "House", permission: "rentals:manage" },
  { href: "/admin/market", label: "Buy & Sell", icon: "Tag", permission: "classifieds:manage" },
  { href: "/admin/health", label: "Health", icon: "HeartPulse", permission: "health:manage" },
  { href: "/admin/contacts", label: "Important Contacts", icon: "Phone", permission: "contacts:manage" },
  { href: "/admin/slides", label: "Home Slider", icon: "Images", permission: "slides:manage" },
  { href: "/admin/advertisements", label: "Advertisements", icon: "Megaphone", permission: "advertisements:manage" },
  { href: "/admin/gold-rates", label: "Gold Rates", icon: "Coins", permission: "gold-rates:manage" },
  { href: "/admin/users", label: "Users", icon: "Users", permission: "users:manage" },
  { href: "/admin/settings", label: "Settings", icon: "Settings", permission: "settings:manage" },
  { href: "/admin/activity-logs", label: "Activity Logs", icon: "ScrollText", permission: "activity-logs:view" },
];