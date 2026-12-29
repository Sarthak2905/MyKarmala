import Link from "next/link";
import { NEWS_SECTIONS, sectionHref } from "@/lib/sections";

export function SectionsGrid() {
  return (
    <section aria-label="विभाग">
      <h2 className="text-2xl font-bold text-forest-900">विभाग</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {NEWS_SECTIONS.map((s) => (
          <li key={s.label} className="rounded-md border border-line p-4">
            <Link href={sectionHref(s.categories[0])} className="text-base font-bold text-forest-900 hover:underline">{s.label}</Link>
            {s.categories.length > 1 && (
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                {s.categories.map((c) => <Link key={c} href={sectionHref(c)} className="text-forest-700 hover:underline">{c}</Link>)}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
