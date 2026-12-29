import Link from "next/link";

/** Section title with a green rule, news-portal style. */
export function SectionHeading({ title, href, hrefLabel = "सर्व पहा" }: { title: string; href?: string; hrefLabel?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 border-b-2 border-forest-800">
      <h2 className="-mb-0.5 border-b-4 border-forest-800 pb-2 text-xl font-bold text-forest-900 sm:text-2xl">{title}</h2>
      {href && <Link href={href} className="pb-2 text-sm font-medium text-forest-700 hover:text-forest-900 hover:underline">{hrefLabel}</Link>}
    </div>
  );
}
