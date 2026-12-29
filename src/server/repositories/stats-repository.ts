import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { Advertisement, Business, Classified, HealthListing, News, Rental, Service } from "@/models";

export type StatusCounts = { published: number; draft: number; archived: number; total: number };
export type AdStats = { active: number; endingSoon: number; paid: number; unpaid: number; unpaidAmount: number };
export type DashboardStats = { businesses: StatusCounts; services: StatusCounts; news: StatusCounts; rentals: StatusCounts & { available: number }; classifieds: StatusCounts & { available: number }; health: StatusCounts; ads: AdStats };

type CountModel = { aggregate(pipeline: object[]): Promise<{ _id: string; n: number }[]> };

async function countByStatus(model: CountModel, village: Types.ObjectId): Promise<StatusCounts> {
  const rows = await model.aggregate([{ $match: { villageId: village } }, { $group: { _id: "$status", n: { $sum: 1 } } }]);
  const get = (s: string) => rows.find((r) => r._id === s)?.n ?? 0;
  const published = get("published");
  const draft = get("draft");
  const archived = get("archived");
  return { published, draft, archived, total: published + draft + archived };
}

const DAY = 24 * 60 * 60 * 1000;

/** Live counts for the dashboard. One small query per number, all run together. */
export async function getDashboardStats(villageId: string, now = new Date()): Promise<DashboardStats> {
  await connectDB();
  const village = new Types.ObjectId(villageId);
  const soon = new Date(now.getTime() + 7 * DAY);
  const [businesses, services, news, rentals, availableRentals, classifieds, availableClassifieds, health, active, endingSoon, paid, owing] = await Promise.all([
    countByStatus(Business as unknown as CountModel, village),
    countByStatus(Service as unknown as CountModel, village),
    countByStatus(News as unknown as CountModel, village),
    countByStatus(Rental as unknown as CountModel, village),
    Rental.countDocuments({ villageId: village, status: "published", availability: "available" }),
    countByStatus(Classified as unknown as CountModel, village),
    Classified.countDocuments({ villageId: village, status: "published", saleState: "available" }),
    countByStatus(HealthListing as unknown as CountModel, village),
    Advertisement.countDocuments({ villageId: village, status: "active", startDate: { $lte: now }, endDate: { $gte: now } }),
    Advertisement.countDocuments({ villageId: village, status: "active", endDate: { $gte: now, $lte: soon } }),
    Advertisement.countDocuments({ villageId: village, paymentStatus: "paid" }),
    // Money still owed: amount minus recorded payments, over ads that are not fully paid.
    Advertisement.aggregate([
      { $match: { villageId: village, paymentStatus: { $in: ["unpaid", "partial"] } } },
      { $group: { _id: null, count: { $sum: 1 }, owed: { $sum: { $subtract: ["$amount", { $sum: "$payments.amount" }] } } } },
    ]),
  ]);
  const owedRow = (owing as { count: number; owed: number }[])[0];
  return {
    businesses,
    services,
    news,
    rentals: { ...rentals, available: availableRentals },
    classifieds: { ...classifieds, available: availableClassifieds },
    health,
    ads: { active, endingSoon, paid, unpaid: owedRow?.count ?? 0, unpaidAmount: Math.max(0, owedRow?.owed ?? 0) },
  };
}
