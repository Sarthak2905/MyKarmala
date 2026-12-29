import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/public/ad-slot";
import { MediaImage } from "@/components/shared/media-image";
import { ListingImage } from "@/components/shared/listing-image";
import { toneFor } from "@/lib/business-display";
import { formatDate } from "@/lib/format";
import { absoluteUrl, jsonLdString, metaDescription } from "@/lib/seo";
import { site } from "@/lib/site";
import { isValidSlug, decodeSlug } from "@/lib/slug";
import { getNewsDetail } from "@/server/public-news";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!isValidSlug(slug)) return null;
  return getNewsDetail(slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug).catch(() => null);
  if (!data) return { title: "बातमी सापडली नाही", robots: { index: false } };
  const { story: s } = data;
  const description = metaDescription(s.seoDescription || s.summary || s.body || s.title);
  const cover = s.images[0]?.url;
  return {
    title: s.seoTitle || s.title,
    description,
    alternates: { canonical: `/news/${s.slug}` },
    openGraph: { type: "article", title: s.seoTitle || s.title, description, url: `/news/${s.slug}`, publishedTime: s.publishedAt ?? undefined, images: cover ? [{ url: cover, width: s.images[0].width, height: s.images[0].height }] : undefined },
    twitter: { card: cover ? "summary_large_image" : "summary", title: s.seoTitle || s.title, description },
  };
}

export default async function Page({ params }: Props) {
  const slug = decodeSlug((await params).slug);
  const data = await load(slug);
  if (!data) notFound();
  const { story: s, related } = data;
  const pictures = s.images.filter((img) => img.url && img.thumbUrl);
  const paragraphs = s.body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: s.title.slice(0, 110),
    description: metaDescription(s.summary || s.body || s.title),
    datePublished: s.publishedAt ?? undefined,
    dateModified: s.updatedAt,
    image: pictures.map((p) => p.url),
    author: { "@type": s.authorName ? "Person" : "Organization", name: s.authorName || site.name },
    publisher: { "@type": "Organization", name: site.name },
    mainEntityOfPage: absoluteUrl(`/news/${s.slug}`),
    inLanguage: "mr",
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/news" className="hover:text-forest-800">बातम्या</Link> <span aria-hidden="true">/</span> <span className="text-ink">{s.category}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_320px]">
        <article className="min-w-0">
          <p className="text-sm font-semibold text-forest-600">{s.category}</p>
          <h1 className="mt-1 text-3xl font-bold leading-tight text-forest-900 sm:text-4xl">{s.title}</h1>
          <p className="mt-3 text-sm text-ink-soft">{s.authorName && <>{s.authorName} · </>}{s.publishedAt && <time dateTime={s.publishedAt}>{formatDate(s.publishedAt)}</time>}</p>

          {pictures.length > 0 && (
            <div className="relative mt-6 aspect-video w-full overflow-hidden rounded-md bg-forest-50">
              {/* The cover is the biggest thing on screen when the page opens, so it is the one picture that loads first. */}
              <MediaImage src={pictures[0].url} alt={s.title} sizes="(min-width: 1024px) 66vw, 100vw" priority />
            </div>
          )}

          {s.summary && <p className="mt-6 text-lg font-medium leading-relaxed text-ink">{s.summary}</p>}
          <div className="mt-5 grid gap-4 text-base leading-relaxed text-ink">
            {paragraphs.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
          </div>

          {pictures.length > 1 && (
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="आणखी छायाचित्रे">
              {pictures.slice(1).map((img, i) => (
                <li key={img.key}>
                  <a href={img.url} target="_blank" rel="noopener noreferrer" aria-label={`${s.title}, छायाचित्र ${i + 2} मोठे पहा`} className="relative block overflow-hidden rounded-md bg-forest-50" style={{ aspectRatio: "4 / 3" }}>
                    <MediaImage src={img.thumbUrl} alt={`${s.title} - छायाचित्र ${i + 2}`} sizes="(min-width: 640px) 30vw, 50vw" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </article>

        <aside className="grid content-start gap-8" aria-label="संबंधित">
          <AdSlot placement="news_page" shape="box" />
          {related.length > 0 && (
            <section aria-label="आणखी बातम्या">
              <h2 className="text-lg font-bold text-forest-900">आणखी बातम्या</h2>
              <ul className="mt-3 divide-y divide-line">
                {related.map((r) => (
                  <li key={r.id} className="flex gap-3 py-3 first:pt-0">
                    <ListingImage image={r.images[0]} alt={r.title} tone={toneFor(r.slug)} className="h-16 w-20 shrink-0 rounded-md" sizes="80px" />
                    <div>
                      <Link href={`/news/${r.slug}`} className="font-bold leading-snug text-forest-900 hover:underline">{r.title}</Link>
                      {r.publishedAt && <p className="mt-1 text-xs text-ink-soft">{formatDate(r.publishedAt)}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
