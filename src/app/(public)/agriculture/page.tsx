import type { Metadata } from "next";
import Link from "next/link";
import { ClassifiedBrowser } from "@/components/public/classified-browser";
import { ListingImage } from "@/components/shared/listing-image";
import { toneFor } from "@/lib/business-display";
import { FARM_CATEGORIES, FARM_NEWS_CATEGORIES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { getNewsByCategories } from "@/server/public-news";

export const metadata: Metadata = { title: "शेती विभाग", description: "ट्रॅक्टर, औजारे, जनावरे विक्री आणि शेतमजूर - शेतीसाठी सर्व काही एका जागी.", alternates: { canonical: "/agriculture" } };
export const revalidate = 60;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, news] = await Promise.all([searchParams, getNewsByCategories(FARM_NEWS_CATEGORIES, 3)]);
  return (
    <>
      <ClassifiedBrowser group="farm" basePath="/agriculture" title="शेती विभाग" categories={FARM_CATEGORIES} emptyText="सध्या शेती विभागात कोणतीही नोंद उपलब्ध नाही." searchParams={params} />
      {news.length > 0 && (
        <section aria-label="शेतीच्या बातम्या" className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-forest-900">शेतीच्या बातम्या आणि सल्ला</h2>
          <ul className="mt-4 grid gap-6 sm:grid-cols-3">
            {news.map((n) => (
              <li key={n.id} className="group">
                <ListingImage image={n.images[0]} alt={n.title} tone={toneFor(n.slug)} className="aspect-[16/10] w-full rounded-md" sizes="(min-width: 640px) 33vw, 100vw" />
                <p className="mt-3 text-xs font-semibold text-forest-600">{n.category}</p>
                <h3 className="text-lg font-bold text-forest-900 group-hover:underline"><Link href={`/news/${n.slug}`}>{n.title}</Link></h3>
                {n.publishedAt && <p className="mt-1 text-xs text-ink-soft">{formatDate(n.publishedAt)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
