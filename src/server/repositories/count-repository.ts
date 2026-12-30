import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { FARM_CATEGORY_SLUGS, MARKET_CATEGORY_SLUGS, READING_CATEGORIES } from "@/lib/constants";
import { Business, Classified, HealthListing, ImportantContact, News, Rental, Service } from "@/models";

export type SectionCounts = { market: number; rentals: number; businesses: number; services: number; health: number; farm: number; reading: number; contacts: number; news: number };

/** How many published records each section has (for the numbers on the home page boxes). Every query is limited to the village. */
export async function countSections(villageId: string): Promise<SectionCounts> {
  await connectDB();
  const villageId_ = new Types.ObjectId(villageId);
  const published = { villageId: villageId_, status: "published" as const };
  const [market, rentals, businesses, services, health, farm, reading, contacts, news] = await Promise.all([
    Classified.countDocuments({ ...published, category: { $in: MARKET_CATEGORY_SLUGS } }),
    Rental.countDocuments(published),
    Business.countDocuments(published),
    Service.countDocuments(published),
    HealthListing.countDocuments(published),
    Classified.countDocuments({ ...published, category: { $in: FARM_CATEGORY_SLUGS } }),
    News.countDocuments({ ...published, category: { $in: [...READING_CATEGORIES] } }),
    ImportantContact.countDocuments(published),
    News.countDocuments(published),
  ]);
  return { market, rentals, businesses, services, health, farm, reading, contacts, news };
}