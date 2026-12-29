"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Sidebar } from "./sidebar";
import { Breadcrumbs } from "./breadcrumbs";
import { Notifications } from "./notifications";
import { UserMenu } from "./user-menu";
import type { NavItem } from "@/lib/admin-nav";
import type { Alert } from "@/lib/admin-alerts";

export function AdminShell({
  nav, user, alerts, children,
}: {
  nav: Omit<NavItem, "permission">[];
  user: { name: string; email: string; roleLabel: string };
  alerts?: Alert[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#f5f7f5]">
      <Sidebar items={nav} open={open} onClose={() => setOpen(false)} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-white px-4 sm:px-6">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-controls="admin-sidebar"
            className="grid h-10 w-10 place-items-center rounded-lg border border-line text-forest-800 lg:hidden">
            <Menu size={20} aria-hidden="true" />
          </button>
          <div className="hidden min-w-0 sm:block"><Breadcrumbs /></div>
          <div className="ml-auto flex items-center gap-1">
            <Notifications alerts={alerts} />
            <UserMenu {...user} />
          </div>
        </header>
        <div className="border-b border-line bg-white px-4 py-2 sm:hidden"><Breadcrumbs /></div>
        <main id="admin-main" className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
