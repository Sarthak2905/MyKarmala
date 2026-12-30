"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tabLinks } from "@/lib/site";

/** The scrolling row of sections under the header. It sticks to the top of the screen while you scroll. */
export function TabStrip() {
  const pathname = usePathname();
  // A link that carries a filter (?category=...) is never marked, so "न्यूज" and "वाचकांचा कट्टा" are not both highlighted.
  const isActive = (href: string) => !href.includes("?") && (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <nav aria-label="मुख्य विभाग" className="sticky top-0 z-40 border-y border-line bg-white/95 backdrop-blur">
      <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 sm:px-5 lg:px-7 no-scrollbar">
        {tabLinks.map((l) => (
          <li key={l.href} className="shrink-0">
            <Link href={l.href} aria-current={isActive(l.href) ? "page" : undefined}
              className={`block whitespace-nowrap border-b-[3px] px-2.5 py-3 text-[15px] font-semibold transition-colors ${isActive(l.href) ? "border-forest-500 text-forest-800" : "border-transparent text-ink hover:text-forest-700"}`}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}