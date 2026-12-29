"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf, X } from "lucide-react";
import { NavIcon } from "./nav-icon";
import type { NavItem } from "@/lib/admin-nav";

export function Sidebar({ items, open, onClose }: { items: Omit<NavItem, "permission">[]; open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        id="admin-sidebar"
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-forest-900 text-forest-100 transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/admin/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-forest-700 text-white"><Leaf size={19} aria-hidden="true" /></span>
            <span className="font-bold text-white">Jeur Local Hub</span>
          </Link>
          <button type="button" onClick={onClose} aria-label="Close menu" className="grid h-9 w-9 place-items-center rounded-md text-forest-200 hover:bg-forest-800 lg:hidden">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="grid gap-1">
            {items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <li key={item.href}>
                  <Link href={item.href} onClick={onClose} aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active ? "bg-forest-700 text-white" : "text-forest-200 hover:bg-forest-800 hover:text-white"}`}>
                    <NavIcon name={item.icon} size={18} />{item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t border-forest-800 p-4 text-xs text-forest-300">Admin panel · Phase 2</div>
      </aside>
    </>
  );
}
