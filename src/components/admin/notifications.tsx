"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Bell } from "lucide-react";
import type { Alert } from "@/lib/admin-alerts";
import { useDismiss } from "./use-dismiss";

/** The bell. Shows what needs attention (ads ending, money due, drafts waiting) for the signed-in person. */
export function Notifications({ alerts = [] }: { alerts?: Alert[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={alerts.length > 0 ? `Notifications, ${alerts.length} need attention` : "Notifications"}
        className="relative grid h-10 w-10 place-items-center rounded-lg text-ink-soft hover:bg-forest-50 hover:text-forest-800">
        <Bell size={20} aria-hidden="true" />
        {alerts.length > 0 && <span aria-hidden="true" className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">{alerts.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[90vw] rounded-xl border border-line bg-white p-4 shadow-lift">
          <p className="font-medium text-ink">Notifications</p>
          {alerts.length === 0 ? (
            <p className="mt-2 text-sm text-ink-soft">You are all caught up.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {alerts.map((a) => (
                <li key={a.id}><Link href={a.href} onClick={() => setOpen(false)} className="block py-2 text-sm text-ink hover:text-forest-800">{a.text}</Link></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
