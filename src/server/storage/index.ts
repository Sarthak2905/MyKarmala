import "server-only";
import { getEnv } from "@/lib/env";
import { createR2Storage } from "./r2";
import { StorageNotConfiguredError, type ImageStorage } from "./types";

let cached: ImageStorage | undefined;

/** The configured image storage. Throws StorageNotConfiguredError when the R2_* variables are not set, so the rest of the site keeps working. */
export function getImageStorage(): ImageStorage {
  if (cached) return cached;
  const env = getEnv();
  if (!env.R2_ACCOUNT_ID || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_BUCKET) throw new StorageNotConfiguredError();
  cached = createR2Storage({ accountId: env.R2_ACCOUNT_ID, accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, bucket: env.R2_BUCKET });
  return cached;
}

/** Test helper. */
export function resetImageStorageCache() {
  cached = undefined;
}

/**
 * Public address of the media domain, without a trailing slash. Read straight from the environment (not through getEnv) so pages still
 * render when something unrelated in the environment is wrong. Empty when not configured or not https.
 */
export function mediaBaseUrl(): string {
  const raw = process.env.R2_PUBLIC_BASE_URL?.trim() ?? "";
  try {
    return new URL(raw).protocol === "https:" ? raw.replace(/\/+$/, "") : "";
  } catch {
    return "";
  }
}
