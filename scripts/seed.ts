// Usage: npm run db:seed
// Needs MONGODB_URI and AUTH_SECRET in .env.local, plus SEED_VILLAGE_DISTRICT.
import { connectDB, disconnectDB } from "../src/lib/db/connect";
import { seedVillage, syncAllIndexes } from "../src/lib/db/seed";
import { getEnv } from "../src/lib/env";

async function main() {
  const env = getEnv();
  const district = process.env.SEED_VILLAGE_DISTRICT?.trim();
  if (!district) {
    throw new Error("Set SEED_VILLAGE_DISTRICT in .env.local (the village's district, for example in Marathi). It is not guessed.");
  }
  await connectDB();
  await syncAllIndexes();
  const village = await seedVillage({
    slug: env.DEFAULT_VILLAGE_SLUG,
    name: process.env.SEED_VILLAGE_NAME?.trim() || "जेऊर",
    nameEn: process.env.SEED_VILLAGE_NAME_EN?.trim() || "Jeur",
    district,
    state: process.env.SEED_VILLAGE_STATE?.trim() || "महाराष्ट्र",
  });
  console.log(`Village ready: ${village.name} (${village.slug}), id ${village._id}`);
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err instanceof Error ? err.message : err);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
