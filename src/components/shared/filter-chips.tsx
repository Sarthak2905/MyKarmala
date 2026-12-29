import Link from "next/link";
import { ChevronDown } from "lucide-react";

export type FilterChip = { key: string; label: string; href: string; active: boolean };

const base = "inline-block whitespace-nowrap rounded-full border px-3 py-1 text-sm";
const chipClass = (active: boolean) => `${base} ${active ? "border-forest-800 bg-forest-800 text-white" : "border-line text-ink hover:border-forest-500 hover:text-forest-800"}`;

function Chip({ chip }: { chip: FilterChip }) {
  return (
    <li className="shrink-0">
      <Link href={chip.href} className={chipClass(chip.active)} aria-current={chip.active ? "true" : undefined}>{chip.label}</Link>
    </li>
  );
}

/**
 * One filter row used on every public list page.
 * - Wide screens (sm and up): every option, wrapped over as many lines as needed.
 * - Phones: one swipeable line with the "all" chip, the first few options and the chosen one, and an "N more" button that opens the full list.
 * It is plain links and a native <details>, so it needs no JavaScript and the chosen filter stays in the address.
 */
export function FilterChips({ label, all, items, preview = 4, className = "mt-6" }: { label: string; all?: FilterChip; items: FilterChip[]; preview?: number; className?: string }) {
  const compact = items.filter((c, i) => i < preview || c.active);
  const more = items.length - compact.length;
  return (
    <nav aria-label={label} className={className}>
      <ul className="hidden flex-wrap gap-2 sm:flex">
        {all && <Chip chip={all} />}
        {items.map((c) => <Chip key={c.key} chip={c} />)}
      </ul>

      <div className="sm:hidden">
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {all && <Chip chip={all} />}
          {compact.map((c) => <Chip key={c.key} chip={c} />)}
        </ul>
        {more > 0 && (
          <details className="group mt-2">
            <summary className={`${base} inline-flex cursor-pointer list-none items-center gap-1 border-forest-300 text-forest-800 [&::-webkit-details-marker]:hidden`}>
              आणखी {more} प्रकार
              <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="mt-3 flex flex-wrap gap-2 rounded-md border border-line p-3">
              {items.map((c) => <Chip key={c.key} chip={c} />)}
            </ul>
          </details>
        )}
      </div>
    </nav>
  );
}
