/** What the database stores for one picture. `key` is the folder of its two files in the bucket (see src/lib/images.ts). */
export type ImageRef = { key: string; width: number; height: number };

/** What pages and forms receive: the stored reference plus ready-to-use public URLs. Empty strings mean "storage is not configured". */
export type ImageDTO = ImageRef & { url: string; thumbUrl: string };
