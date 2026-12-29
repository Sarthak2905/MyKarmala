import "server-only";
import { DeleteObjectsCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client, type S3ClientConfig } from "@aws-sdk/client-s3";
import type { HeadResult, ImageStorage, StoredObject } from "./types";

export type R2Config = { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string };

/** Anything with S3Client's `send`. Lets tests pass a small stub instead of a real client. */
export type S3Like = { send(command: unknown): Promise<unknown> };

const IMMUTABLE = "public, max-age=31536000, immutable"; // a key is never reused, so browsers and Cloudflare may cache it for a year

export function createR2Client(config: R2Config): S3Client {
  const options: S3ClientConfig = {
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    // Newer SDK versions add checksum headers that R2 does not need, so only send them when an operation requires them.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  };
  return new S3Client(options);
}

const isNotFound = (e: unknown) => {
  const err = e as { name?: string; $metadata?: { httpStatusCode?: number } };
  return err?.name === "NotFound" || err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404;
};

export function createR2Storage(config: R2Config, client: S3Like = createR2Client(config)): ImageStorage {
  const Bucket = config.bucket;
  return {
    async put(key, body, { contentType, metadata }) {
      await client.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType, CacheControl: IMMUTABLE, Metadata: metadata }));
    },

    async head(key): Promise<HeadResult | null> {
      try {
        const out = (await client.send(new HeadObjectCommand({ Bucket, Key: key }))) as { ContentLength?: number; ContentType?: string; Metadata?: Record<string, string> };
        return { size: out.ContentLength ?? 0, contentType: out.ContentType ?? null, metadata: out.Metadata ?? {} };
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },

    async deleteMany(keys) {
      for (let i = 0; i < keys.length; i += 1000) {
        const chunk = keys.slice(i, i + 1000);
        const out = (await client.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true } }))) as { Errors?: { Key?: string; Code?: string }[] };
        if (out.Errors?.length) throw new Error(`R2 could not delete ${out.Errors.length} object(s): ${out.Errors[0].Code ?? "unknown"}`);
      }
    },

    async list(prefix) {
      const found: StoredObject[] = [];
      let token: string | undefined;
      do {
        const out = (await client.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken: token }))) as {
          Contents?: { Key?: string; Size?: number; LastModified?: Date }[];
          IsTruncated?: boolean;
          NextContinuationToken?: string;
        };
        for (const o of out.Contents ?? []) if (o.Key) found.push({ key: o.Key, size: o.Size ?? 0, lastModified: o.LastModified ?? new Date(0) });
        token = out.IsTruncated ? out.NextContinuationToken : undefined;
      } while (token);
      return found;
    },
  };
}
