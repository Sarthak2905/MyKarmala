import "server-only";
import mongoose from "mongoose";
import { getEnv } from "@/lib/env";

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const globalCache = globalThis as typeof globalThis & { __mongooseCache?: Cache };

export class DatabaseError extends Error {
  constructor(message = "Database connection failed") {
    super(message);
    this.name = "DatabaseError";
  }
}

/**
 * Reusable MongoDB connection. The promise is cached on globalThis so dev hot-reloads and
 * warm serverless invocations reuse one connection pool instead of opening a new one per request.
 */
export async function connectDB(): Promise<typeof mongoose> {
  const cache = (globalCache.__mongooseCache ??= { conn: null, promise: null });
  if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;

  const env = getEnv();
  cache.promise ??= mongoose.connect(env.MONGODB_URI, {
    bufferCommands: false,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    // Index builds on every cold start are wasteful in production. Run `npm run db:seed` (syncs indexes) when schemas change.
    autoIndex: env.NODE_ENV !== "production",
  });

  try {
    cache.conn = await cache.promise;
    return cache.conn;
  } catch (error) {
    cache.promise = null;
    cache.conn = null;
    // Log the cause on the server, but never put the connection string in a message that could reach a user.
    console.error("MongoDB connection error:", error instanceof Error ? error.name : "unknown");
    throw new DatabaseError();
  }
}

export async function disconnectDB() {
  const cache = globalCache.__mongooseCache;
  if (cache?.conn) await cache.conn.disconnect();
  globalCache.__mongooseCache = { conn: null, promise: null };
}
