import Link from "next/link";
import { HeartPulse, KeyRound, MessageSquareMore, Newspaper, Phone, ShoppingCart, Store, Tractor, Wrench, type LucideProps } from "lucide-react";
import type { ComponentType } from "react";
import { SectionHeading } from "@/components/shared/section";
import { formatCount } from "@/lib/format";
import { HOME_TILES } from "@/lib/home-tiles";
import { getSectionCounts } from "@/server/public-counts";

const ICONS: Record<string, ComponentType<LucideProps>> = { ShoppingCart, KeyRound, Store, Wrench, HeartPulse, Tractor, MessageSquareMore, Phone, Newspaper };

/** "सर्व विभाग": one coloured box per section, each with the number of records in it. */
export async function HomeTiles() {
  const counts = await getSectionCounts();
  return (
    <section aria-label="सर्व विभाग">
      <SectionHeading title="सर्व विभाग" />
      <ul className="grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-9">
        {HOME_TILES.map((t) => {
          const Icon = ICONS[t.icon];
          return (
            <li key={t.key}>
              <Link href={t.href} className="group block overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-shadow hover:shadow-lift">
                <span className={`grid h-20 place-items-center bg-linear-to-br ${t.top} text-white sm:h-24`}>
                  <Icon size={38} strokeWidth={1.8} aria-hidden="true" className="transition-transform group-hover:scale-110" />
                </span>
                <span className={`block px-1.5 py-2 text-center ${t.bottom}`}>
                  <span className="block text-[15px] font-bold leading-tight text-forest-900">{t.label}</span>
                  <span className="mt-0.5 block text-xs text-ink-soft"><span className="font-semibold text-ink">{formatCount(counts[t.key])}</span> {t.unit}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}