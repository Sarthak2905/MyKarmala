import { AREAS } from "@/lib/constants";
import { FilterChips } from "@/components/shared/filter-chips";

/** "Which gaon?" row for the public list pages. `hrefFor(undefined)` must give the address without a gaon. */
export function GaonFilter({ current, hrefFor, className = "mt-3" }: { current?: string; hrefFor: (gaon: string | undefined) => string; className?: string }) {
  return (
    <FilterChips
      label="गाव"
      className={className}
      preview={5}
      all={{ key: "all", label: "सर्व गावे", href: hrefFor(undefined), active: !current }}
      items={AREAS.map((a) => ({ key: a.slug, label: a.label, href: hrefFor(a.slug), active: current === a.slug }))}
    />
  );
}
