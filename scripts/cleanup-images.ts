// Usage: npm run images:cleanup            (dry run: only lists what it would delete)
//        npm run images:cleanup -- --apply (really deletes)
//        npm run images:cleanup -- --hours 48
// Deletes pictures that were uploaded but never saved on any business or service, and are older than 24 hours (or --hours).
// Needs MONGODB_URI, AUTH_SECRET and the R2_* variables in .env.local.
import { connectDB, disconnectDB } from "../src/lib/db/connect";
import { variantKey } from "../src/lib/images";
import { findOrphanImageKeys } from "../src/server/services/image-service";
import { getImageStorage } from "../src/server/storage";
import { getDefaultVillage } from "../src/server/village";

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const hoursIndex = args.indexOf("--hours");
  const hours = hoursIndex > -1 ? Number(args[hoursIndex + 1]) : 24;
  if (!Number.isFinite(hours) || hours < 1) throw new Error("--hours must be a number of at least 1.");

  await connectDB();
  const village = await getDefaultVillage();
  const orphans = await findOrphanImageKeys(village.id, { olderThanHours: hours });
  console.log(`${orphans.length} unused picture(s) older than ${hours} hour(s) in ${village.name}.`);
  for (const key of orphans) console.log(` - ${key}`);
  if (orphans.length > 0 && apply) {
    await getImageStorage().deleteMany(orphans.flatMap((k) => [variantKey(k, "lg"), variantKey(k, "sm")]));
    console.log("Deleted.");
  } else if (orphans.length > 0) {
    console.log("Dry run. Add --apply to delete them.");
  }
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err instanceof Error ? err.message : err);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
