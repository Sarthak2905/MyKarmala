export type StoredObject = { key: string; size: number; lastModified: Date };
export type HeadResult = { size: number; contentType: string | null; metadata: Record<string, string> };

/**
 * The only thing the rest of the app knows about image storage. R2 implements it in production;
 * tests use an in-memory fake, so no test ever touches the network.
 */
export interface ImageStorage {
  put(key: string, body: Buffer, options: { contentType: string; metadata?: Record<string, string> }): Promise<void>;
  /** Null when the object does not exist. */
  head(key: string): Promise<HeadResult | null>;
  /** Deleting a key that does not exist is not an error. Throws if the storage reports a failure. */
  deleteMany(keys: string[]): Promise<void>;
  list(prefix: string): Promise<StoredObject[]>;
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super("Image storage is not configured.");
    this.name = "StorageNotConfiguredError";
  }
}
