"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessageSquareMore, Newspaper, Plus, ShoppingBag } from "lucide-react";

const left = [
  { href: "/", label: "मुखपृष्ठ", Icon: Home },
  { href: "/market", label: "विक्री साठी", Icon: ShoppingBag },
] as const;
const right = [
  { href: "/news?category=वाचकांचा कट्टा", label: "कट्टा", Icon: MessageSquareMore },
  { href: "/news", label: "न्यूज", Icon: Newspaper },
] as const;

/** The thumb-reach bar on phones: home, buy-sell, "post an ad" exactly in the middle, reading corner, news. Five equal columns keep the middle button centred. */
export function BottomNav() {
  const pathname = usePathname();
  // Links with a filter are not marked, so only one of "कट्टा" and "न्यूज" is highlighted.
  const isActive = (href: string) => !href.includes("?") && (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const tab = (href: string) => `flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-center text-[11px] font-semibold whitespace-nowrap ${isActive(href) ? "bg-forest-50 text-forest-800" : "text-black"}`;

  return (
    <nav aria-label="खालचा मेनू" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_12px_rgb(0_0_0/0.10)] lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end gap-1 px-2 py-1.5">
        {left.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={tab(href)} aria-current={isActive(href) ? "page" : undefined}><Icon size={22} aria-hidden="true" />{label}</Link>
        ))}
        <Link href="/advertise" aria-current={isActive("/advertise") ? "page" : undefined} className="flex flex-col items-center gap-0.5 whitespace-nowrap pb-1.5 text-center text-[11px] font-bold text-black">
          <span className="-mt-7 grid h-14 w-14 place-items-center rounded-full border-4 border-white bg-forest-500 text-white shadow-lg ring-1 ring-line"><Plus size={28} aria-hidden="true" /></span>
          जाहिरात टाका
        </Link>
        {right.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={tab(href)} aria-current={isActive(href) ? "page" : undefined}><Icon size={22} aria-hidden="true" />{label}</Link>
        ))}
      </div>
    </nav>
  );
}