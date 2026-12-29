import type { Metadata } from "next";
import { ClassifiedBrowser } from "@/components/public/classified-browser";
import { MARKET_CATEGORIES } from "@/lib/constants";

export const metadata: Metadata = { title: "खरेदी-विक्री", description: "गावातील जागा, घर आणि वाहनांची खरेदी-विक्री.", alternates: { canonical: "/market" } };
export const revalidate = 60;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ClassifiedBrowser group="market" basePath="/market" title="खरेदी-विक्री" categories={MARKET_CATEGORIES} emptyText="सध्या खरेदी-विक्रीसाठी कोणतीही नोंद उपलब्ध नाही." searchParams={await searchParams} />;
}
