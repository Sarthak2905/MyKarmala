"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { navLinks, site } from "@/lib/site";

/** Logo, search and the menu button. The strip of sections below it is a separate component so it can stay at the top while you scroll. */
export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 pb-2 pt-3 sm:px-6 lg:px-8">
        <Link href="/" aria-label={`${site.nameMr} मुख्यपृष्ठ`} className="shrink-0"><Logo /></Link>

        <form action="/search" role="search" className="ml-auto hidden max-w-xl flex-1 md:block">
          <label htmlFor="header-search" className="sr-only">शोधा</label>
          <div className="flex h-11 items-center rounded-xl bg-gray-100 pl-3 pr-1">
            <Search size={18} aria-hidden="true" className="shrink-0 text-ink-soft" />
            <input id="header-search" name="q" type="search" maxLength={50} placeholder="जाहिरात शोधा... उदा. ट्रॅक्टर, घर, नोकरी" className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm outline-none" />
            <button type="submit" className="h-9 rounded-lg bg-forest-500 px-4 text-sm font-semibold text-white hover:bg-forest-600">शोधा</button>
          </div>
        </form>

        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "मेनू बंद करा" : "मेनू उघडा"}
          className="ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-forest-900 md:ml-2 lg:hidden">
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </div>

      <form action="/search" role="search" className="px-4 pb-3 sm:px-6 md:hidden">
        <label htmlFor="mobile-search" className="sr-only">शोधा</label>
        <div className="flex h-11 items-center rounded-xl bg-gray-100 pl-3 pr-1">
          <Search size={18} aria-hidden="true" className="shrink-0 text-ink-soft" />
          <input id="mobile-search" name="q" type="search" maxLength={50} placeholder="जाहिरात शोधा... उदा. ट्रॅक्टर, घर" className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm outline-none" />
          <button type="submit" className="h-9 rounded-lg bg-forest-500 px-4 text-sm font-semibold text-white hover:bg-forest-600">शोधा</button>
        </div>
      </form>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-white lg:hidden">
          <ul className="grid p-2 sm:grid-cols-2">
            {navLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} aria-current={isActive(l.href) ? "page" : undefined}
                  className={`block rounded-md px-3 py-3 text-base font-medium ${isActive(l.href) ? "bg-forest-50 text-forest-800" : "text-ink hover:bg-forest-50"}`}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}