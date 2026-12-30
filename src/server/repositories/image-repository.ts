import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import type { ImageModule } from "@/lib/images";
import { Advertisement, Business, Classified, HealthListing, HomeSlide, News, Rental, Service } from "@/models";

/**
 * Which picture keys are in use. Every model that stores pictures must be counted here, and its module
 * must be listed in IMAGE_MODULES (src/lib/images.ts), otherwise the orphan cleaner could delete real pictures.
 * The Record type below makes the compiler complain when a module is added to IMAGE_MODULES but not counted here.
 */
const MODELS = {
  businesses: Business,
  services: Service,
  news: News,
  rentals: Rental,
  advertisements: Advertisement,
  health: HealthListing,
  classifieds: Classified,
  slides: HomeSlide,
} satisfies Record<ImageModule, { exists: unknown; find: unknown }>;

const oid = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? new Types.ObjectId(id) : null);

/** True if any record in this village already uses the key, other than the one being edited. */
export async function isImageKeyInUse(villageId: string, key: string, exclude?: { module: ImageModule; id: string }): Promise<boolean> {
  await connectDB();
  const village = new Types.ObjectId(villageId);
  const checks = (Object.keys(MODELS) as ImageModule[]).map((module) => {
    const skip = exclude && exclude.module === module ? oid(exclude.id) : null;
    // exists() is on every model; the cast keeps one code path for differently shaped schemas.
    const model = MODELS[module] as unknown as { exists(filter: object): Promise<unknown> };
    return model.exists({ villageId: village, "images.key": key, ...(skip ? { _id: { $ne: skip } } : {}) });
  });
  return (await Promise.all(checks)).some(Boolean);
}

export async function listReferencedImageKeys(villageId: string): Promise<Set<string>> {
  await connectDB();
  const village = new Types.ObjectId(villageId);
  const lists = await Promise.all(
    Object.values(MODELS).map((m) =>
      (m as unknown as { find(f: object): { select(s: string): { lean(): Promise<{ images?: { key?: string }[] }[]> } } })
        .find({ villageId: village, "images.0": { $exists: true } })
        .select("images.key")
        .lean(),
    ),
  );
  const keys = new Set<string>();
  for (const docs of lists) for (const doc of docs) for (const i of doc.images ?? []) if (i.key) keys.add(i.key);
  return keys;
}