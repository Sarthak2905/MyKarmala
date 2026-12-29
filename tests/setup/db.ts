import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

export type TestDb = { available: boolean; reason?: string; stop: () => Promise<void> };

/**
 * Starts an isolated database for integration tests.
 * Uses MONGODB_TEST_URI if given (must be a throwaway database), otherwise an in-memory server.
 * If neither is possible (for example the binary cannot be downloaded) it reports `available: false`
 * so the suite is shown as SKIPPED instead of silently passing.
 */
export async function startTestDb(): Promise<TestDb> {
  try {
    let server: MongoMemoryServer | undefined;
    let uri = process.env.MONGODB_TEST_URI;
    if (uri) {
      if (!/test/i.test(new URL(uri.replace("mongodb+srv://", "https://").replace("mongodb://", "http://")).pathname)) {
        throw new Error("MONGODB_TEST_URI database name must contain 'test' (it gets wiped).");
      }
    } else {
      server = await MongoMemoryServer.create();
      uri = server.getUri("jeur_test");
    }
    await mongoose.connect(uri, { bufferCommands: false, serverSelectionTimeoutMS: 5000 });
    return {
      available: true,
      stop: async () => {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
        await server?.stop();
      },
    };
  } catch (error) {
    return { available: false, reason: error instanceof Error ? error.message.split("\n")[0] : String(error), stop: async () => undefined };
  }
}
