"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Home, KeyRound, LayoutGrid, Phone, Plus, X } from "lucide-react";
import { navLinks } from "@/lib/site";

const items = [
  { href: "/", label: "होम", Icon: Home },
  { href: "/rentals", label: "भाड्याने", Icon: KeyRound },
  { href: "/directory", label: "संपर्क", Icon: Phone },
] as const;

/** The thumb-reach bar on phones: home, rentals, "post an ad" in the middle, contacts, and a sheet with every page. */
export function BottomNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const tab = (active: boolean) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${active ? "text-forest-800" : "text-ink-soft"}`;
  const [home, rentals, contacts] = items;

  return (
    <>
      {open && (
        <div id="all-pages" role="dialog" aria-label="सर्व विभाग" className="fixed inset-x-0 bottom-0 z-50 max-h-[75vh] overflow-y-auto rounded-t-2xl border-t border-line bg-white p-4 pb-24 shadow-lift lg:hidden">
          <div className="flex items-center justify-between">
            <p className="text-lg font-bold text-forest-900">सर्व विभाग</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="बंद करा" className="grid h-10 w-10 place-items-center rounded-full border border-line"><X size={18} aria-hidden="true" /></button>
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {navLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} aria-current={isActive(l.href) ? "page" : undefined}
                  className={`block rounded-lg border px-3 py-3 text-sm font-medium ${isActive(l.href) ? "border-forest-800 bg-forest-50 text-forest-800" : "border-line text-ink"}`}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <nav aria-label="खालचा मेनू" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-lg items-end px-2">
          <Link href={home.href} className={tab(isActive(home.href))} aria-current={isActive(home.href) ? "page" : undefined}><home.Icon size={22} aria-hidden="true" />{home.label}</Link>
          <Link href={rentals.href} className={tab(isActive(rentals.href))} aria-current={isActive(rentals.href) ? "page" : undefined}><rentals.Icon size={22} aria-hidden="true" />{rentals.label}</Link>
          <Link href="/advertise" className="flex flex-1 flex-col items-center gap-0.5 pb-2 text-xs font-medium text-forest-800" aria-current={isActive("/advertise") ? "page" : undefined}>
            <span className="-mt-6 grid h-14 w-14 place-items-center rounded-full border-4 border-white bg-forest-800 text-white shadow-lift"><Plus size={26} aria-hidden="true" /></span>
            जाहिरात द्या
          </Link>
          <Link href={contacts.href} className={tab(isActive(contacts.href))} aria-current={isActive(contacts.href) ? "page" : undefined}><contacts.Icon size={22} aria-hidden="true" />{contacts.label}</Link>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="all-pages" className={tab(open)}><LayoutGrid size={22} aria-hidden="true" />आणखी</button>
        </div>
      </nav>
    </>
  );
}
