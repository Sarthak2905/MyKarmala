import type { Metadata } from "next";
import { Suspense } from "react";
import { jsonLdString, absoluteUrl } from "@/lib/seo";
import { site } from "@/lib/site";
import { AdView } from "@/components/public/ad-view";
import { AdvertiseStrip } from "@/components/public/advertise-strip";
import { BusinessBlock } from "@/components/public/business-block";
import { ContactsBlock, FarmBlock, NewListingsBlock, ReadingBlock } from "@/components/public/home/blocks";
import { HeroSlider } from "@/components/public/home/hero-slider";
import { HomeTiles } from "@/components/public/home/home-tiles";
import { TodayNews } from "@/components/public/home/today-news";
import { ServiceBlock } from "@/components/public/service-block";
import { Sidebar } from "@/components/public/sidebar";
import { getAdFor } from "@/server/public-ads";
import { getHomeNews } from "@/server/public-news";
import { getHomeSlides } from "@/server/public-slides";

export const revalidate = 60;
export const metadata: Metadata = { alternates: { canonical: "/" } };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: site.name,
  alternateName: site.nameMr,
  url: absoluteUrl("/"),
  inLanguage: "mr",
  potentialAction: { "@type": "SearchAction", target: `${absoluteUrl("/search")}?q={search_term_string}`, "query-input": "required name=search_term_string" },
};

export default async function HomePage() {
  const [news, banner, slides] = await Promise.all([getHomeNews(), getAdFor("homepage_banner"), getHomeSlides()]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <HeroSlider slides={slides} />
      {/* Every block below leaves itself out completely when nothing has been added in admin. Each one streams in on its own, so a slow block never holds the page back. */}
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-gray-100" aria-hidden="true" />}><HomeTiles /></Suspense>
        {banner && <AdView ad={banner} />}
        <Suspense fallback={null}><NewListingsBlock /></Suspense>
        <TodayNews news={news} />
        <Suspense fallback={null}><BusinessBlock /></Suspense>
        <Suspense fallback={null}><ServiceBlock /></Suspense>
        <Suspense fallback={null}><FarmBlock /></Suspense>
        <Suspense fallback={null}><ReadingBlock /></Suspense>
        <Suspense fallback={null}><ContactsBlock /></Suspense>
        <Suspense fallback={null}><Sidebar /></Suspense>
        <AdvertiseStrip />
      </div>
    </>
  );
}