import type { Metadata } from "next";
import { jsonLdString, absoluteUrl } from "@/lib/seo";
import { site } from "@/lib/site";
import { AdView } from "@/components/public/ad-view";
import { LeadStory } from "@/components/public/lead-story";
import { NewsList } from "@/components/public/news-list";
import { Sidebar } from "@/components/public/sidebar";
import { BusinessBlock } from "@/components/public/business-block";
import { ServiceBlock } from "@/components/public/service-block";
import { Hero } from "@/components/public/home/hero";
import { ContactsBlock, FarmBlock, NewListingsBlock, ReadingBlock } from "@/components/public/home/blocks";
import { AdvertiseStrip } from "@/components/public/advertise-strip";
import { getAdFor } from "@/server/public-ads";
import { getHomeNews } from "@/server/public-news";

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
  const [news, banner] = await Promise.all([getHomeNews(), getAdFor("homepage_banner")]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <Hero />
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {/* A banner is the first big picture below the tiles, so it takes the "load first" slot from the lead story. */}
        {banner && <AdView ad={banner} priority />}
        <NewListingsBlock />
        <BusinessBlock />
        <ContactsBlock />
        <ReadingBlock />
        <FarmBlock />
        <LeadStory news={news} priority={!banner} />
        {/* Hidden completely when none of its parts has anything to show; the side column only takes space when it exists. */}
        <div className="hidden gap-12 has-[section]:grid lg:has-[aside]:grid-cols-[1fr_320px]">
          <div className="grid content-start gap-14 empty:hidden">
            <NewsList items={news.more} />
            <ServiceBlock />
          </div>
          <Sidebar />
        </div>
        <AdvertiseStrip />
      </div>
    </>
  );
}