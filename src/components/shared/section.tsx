import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Section title with a short orange bar in front, and a "see all" link on the right. */
export function SectionHeading({ title, href, hrefLabel = "सर्व पहा" }: { title: string; href?: string; hrefLabel?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="flex items-center gap-2.5 text-xl font-bold text-forest-900 sm:text-2xl">
        <span className="h-6 w-1.5 shrink-0 rounded-full bg-forest-500" aria-hidden="true" />
        {title}
      </h2>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold text-leaf-600 hover:text-leaf-800 hover:underline">
          {hrefLabel}<ChevronRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}