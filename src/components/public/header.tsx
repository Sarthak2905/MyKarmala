"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { navLinks, site } from "@/lib/site";

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 bg-white shadow-[0_1px_0_var(--color-line)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:h-20 lg:px-8">
        <Link href="/" className="flex flex-col leading-tight" aria-label={`${site.nameMr} मुख्यपृष्ठ`}>
          <span className="text-2xl font-bold text-forest-800 lg:text-3xl">{site.nameMr}</span>
          <span className="text-xs text-ink-soft">{site.name} · आपले गाव, आपला समाज</span>
        </Link>

        <form action="/search" role="search" className="ml-auto hidden md:block">
          <label htmlFor="header-search" className="sr-only">शोधा</label>
          <div className="relative">
            <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input id="header-search" name="q" type="search" placeholder="घर, जागा, गाडी, दुकान शोधा"
              className="h-10 w-64 rounded-md border border-line bg-forest-50/60 pl-9 pr-3 text-sm outline-none focus:border-forest-500 focus:bg-white" />
          </div>
        </form>

        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-menu"
          aria-label={open ? "मेनू बंद करा" : "मेनू उघडा"}
          className="ml-auto grid h-10 w-10 place-items-center rounded-md border border-line text-forest-800 lg:hidden md:ml-2">
          {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      <nav aria-label="मुख्य मेनू" className="hidden border-t border-line lg:block">
        <ul className="mx-auto flex max-w-7xl gap-0 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {navLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={isActive(l.href) ? "page" : undefined}
                className={`block whitespace-nowrap border-b-[3px] px-3 py-3 text-[15px] font-medium transition-colors ${
                  isActive(l.href) ? "border-forest-800 text-forest-800" : "border-transparent text-ink hover:text-forest-700"}`}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-white lg:hidden">
          <form action="/search" role="search" className="px-4 pt-4 md:hidden">
            <label htmlFor="mobile-search" className="sr-only">शोधा</label>
            <input id="mobile-search" name="q" type="search" placeholder="घर, जागा, गाडी, दुकान शोधा"
              className="h-11 w-full rounded-md border border-line bg-forest-50/60 px-4 text-sm outline-none focus:border-forest-500" />
          </form>
          <ul className="grid p-2">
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
