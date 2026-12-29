import type { HeadResult, ImageStorage, StoredObject } from "@/server/storage/types";

type Stored = { body: Buffer; contentType: string; metadata: Record<string, string>; lastModified: Date };

/** In-memory ImageStorage for tests. It is NOT R2: real upload, caching and delete behaviour is covered by the manual check against a real bucket. */
export class FakeStorage implements ImageStorage {
  objects = new Map<string, Stored>();
  puts: string[] = [];
  deleted: string[] = [];
  failPutOn?: (key: string) => boolean;
  failDelete = false;
  now = () => new Date();

  async put(key: string, body: Buffer, options: { contentType: string; metadata?: Record<string, string> }) {
    if (this.failPutOn?.(key)) throw new Error("put failed");
    this.puts.push(key);
    this.objects.set(key, { body, contentType: options.contentType, metadata: options.metadata ?? {}, lastModified: this.now() });
  }
  async head(key: string): Promise<HeadResult | null> {
    const o = this.objects.get(key);
    return o ? { size: o.body.length, contentType: o.contentType, metadata: o.metadata } : null;
  }
  async deleteMany(keys: string[]) {
    if (this.failDelete) throw new Error("delete failed");
    for (const k of keys) {
      this.deleted.push(k);
      this.objects.delete(k);
    }
  }
  async list(prefix: string): Promise<StoredObject[]> {
    return [...this.objects].filter(([k]) => k.startsWith(prefix)).map(([key, o]) => ({ key, size: o.body.length, lastModified: o.lastModified }));
  }

  /** Put both files of a picture, as the upload service would. */
  seed(key: string, size = { width: 800, height: 600 }, lastModified = new Date()) {
    for (const v of ["lg", "sm"]) this.objects.set(`${key}/${v}.webp`, { body: Buffer.from("x"), contentType: "image/webp", metadata: { width: String(size.width), height: String(size.height) }, lastModified });
  }
  has(key: string) {
    return this.objects.has(`${key}/lg.webp`) || this.objects.has(`${key}/sm.webp`);
  }
  reset() {
    this.objects.clear();
    this.puts = [];
    this.deleted = [];
    this.failPutOn = undefined;
    this.failDelete = false;
  }
}
