"use client";

import { useRef, useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { useDismiss } from "./use-dismiss";

export function UserMenu({ name, email, roleLabel }: { name: string; email: string; roleLabel: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu"
        className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-forest-50">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-forest-800 text-sm font-bold text-white">{initials || "A"}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium text-ink">{name}</span>
          <span className="block text-xs text-ink-soft">{roleLabel}</span>
        </span>
        <ChevronDown size={16} aria-hidden="true" className="text-ink-soft" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-line bg-white p-2 shadow-lift">
          <div className="border-b border-line px-3 pb-3 pt-2">
            <p className="font-medium text-ink">{name}</p>
            <p className="truncate text-sm text-ink-soft">{email}</p>
            <p className="mt-1 text-xs font-medium text-forest-700">{roleLabel}</p>
          </div>
          <form action={logoutAction} className="pt-2">
            <button type="submit" role="menuitem" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-forest-50">
              <LogOut size={16} aria-hidden="true" /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
