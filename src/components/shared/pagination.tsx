import Link from "next/link";
import type { PageMeta } from "@/lib/pagination";

function hrefFor(basePath: string, params: Record<string, string | undefined>, page: number) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  if (page > 1) sp.set("page", String(page));
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Previous / next with a "page X of Y" label. Keeps the other filters in the links. */
export function Pagination({ meta, basePath, params, labels = { prev: "मागील", next: "पुढील", page: (p: number, t: number) => `पान ${p} / ${t}` } }: {
  meta: PageMeta;
  basePath: string;
  params: Record<string, string | undefined>;
  labels?: { prev: string; next: string; page: (p: number, t: number) => string };
}) {
  if (meta.totalPages <= 1) return null;
  const cls = "rounded-md border border-line px-4 py-2 text-sm text-ink hover:border-forest-500 hover:text-forest-800";
  const off = "rounded-md border border-line px-4 py-2 text-sm text-ink-soft opacity-50";
  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-between gap-4">
      {meta.hasPrev ? <Link href={hrefFor(basePath, params, meta.page - 1)} rel="prev" className={cls}>{labels.prev}</Link> : <span className={off} aria-disabled="true">{labels.prev}</span>}
      <p className="text-sm text-ink-soft" aria-current="page">{labels.page(meta.page, meta.totalPages)}</p>
      {meta.hasNext ? <Link href={hrefFor(basePath, params, meta.page + 1)} rel="next" className={cls}>{labels.next}</Link> : <span className={off} aria-disabled="true">{labels.next}</span>}
    </nav>
  );
}
