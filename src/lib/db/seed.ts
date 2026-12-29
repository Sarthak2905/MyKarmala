import { DEFAULT_BUSINESS_CATEGORIES } from "@/lib/constants";
import { Village, BusinessCategory } from "@/models";
import * as models from "@/models";

export type VillageSeed = { slug: string; name: string; nameEn?: string; district: string; state: string };

/**
 * Idempotent: running it twice changes nothing. Existing documents are never overwritten
 * ($setOnInsert), so admin edits to the village or categories survive a re-seed.
 */
export async function seedVillage(input: VillageSeed) {
  const village = await Village.findOneAndUpdate(
    { slug: input.slug },
    { $setOnInsert: { ...input, isActive: true } },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
  if (!village) throw new Error("Village seed failed");

  await Promise.all(
    DEFAULT_BUSINESS_CATEGORIES.map((c, i) =>
      BusinessCategory.updateOne(
        { villageId: village._id, slug: c.slug },
        { $setOnInsert: { villageId: village._id, slug: c.slug, name: c.name, sortOrder: i, isActive: true } },
        { upsert: true, runValidators: true },
      ),
    ),
  );
  return village;
}

/** Make the database match the indexes declared in the schemas (production runs with autoIndex off). */
export async function syncAllIndexes() {
  for (const model of Object.values(models)) await model.syncIndexes();
}
