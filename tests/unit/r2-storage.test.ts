import { describe, expect, it } from "vitest";
import { createR2Client, createR2Storage, type S3Like } from "@/server/storage/r2";

type Sent = { name: string; input: Record<string, unknown> };

function stub(handler: (sent: Sent) => unknown = () => ({})) {
  const calls: Sent[] = [];
  const client: S3Like = {
    async send(command) {
      const c = command as { constructor: { name: string }; input: Record<string, unknown> };
      const sent = { name: c.constructor.name, input: c.input };
      calls.push(sent);
      const out = handler(sent);
      if (out instanceof Error) throw out;
      return out;
    },
  };
  return { client, calls };
}
const cfg = { accountId: "acct", accessKeyId: "id", secretAccessKey: "secret", bucket: "media" };

describe("R2 storage", () => {
  it("put stores the bytes with a long-lived cache header, the content type and metadata", async () => {
    const { client, calls } = stub();
    await createR2Storage(cfg, client).put("v/m/k/lg.webp", Buffer.from("x"), { contentType: "image/webp", metadata: { width: "800" } });
    expect(calls[0].name).toBe("PutObjectCommand");
    expect(calls[0].input).toMatchObject({ Bucket: "media", Key: "v/m/k/lg.webp", ContentType: "image/webp", Metadata: { width: "800" } });
    expect(String(calls[0].input.CacheControl)).toMatch(/immutable/);
    expect(String(calls[0].input.CacheControl)).toMatch(/max-age=31536000/);
  });

  it("head returns size and metadata, or null when the object is missing", async () => {
    const found = createR2Storage(cfg, stub(() => ({ ContentLength: 12, ContentType: "image/webp", Metadata: { width: "800", height: "600" } })).client);
    expect(await found.head("k")).toEqual({ size: 12, contentType: "image/webp", metadata: { width: "800", height: "600" } });
    const missing = createR2Storage(cfg, stub(() => Object.assign(new Error("nope"), { name: "NotFound" })).client);
    expect(await missing.head("k")).toBeNull();
    const missing404 = createR2Storage(cfg, stub(() => Object.assign(new Error("nope"), { $metadata: { httpStatusCode: 404 } })).client);
    expect(await missing404.head("k")).toBeNull();
  });

  it("head passes real failures on instead of pretending the object is missing", async () => {
    const broken = createR2Storage(cfg, stub(() => Object.assign(new Error("denied"), { name: "AccessDenied", $metadata: { httpStatusCode: 403 } })).client);
    await expect(broken.head("k")).rejects.toThrow(/denied/);
  });

  it("deleteMany deletes in batches of 1000 and reports failures", async () => {
    const { client, calls } = stub();
    const keys = Array.from({ length: 2500 }, (_, i) => `k${i}`);
    await createR2Storage(cfg, client).deleteMany(keys);
    expect(calls.map((c) => (c.input.Delete as { Objects: unknown[] }).Objects.length)).toEqual([1000, 1000, 500]);
    const calls2 = stub().calls;
    await createR2Storage(cfg, stub().client).deleteMany([]);
    expect(calls2).toHaveLength(0);
    const failing = createR2Storage(cfg, stub(() => ({ Errors: [{ Key: "k", Code: "AccessDenied" }] })).client);
    await expect(failing.deleteMany(["k"])).rejects.toThrow(/AccessDenied/);
  });

  it("list follows continuation tokens until the end", async () => {
    let page = 0;
    const { client, calls } = stub(() => {
      page += 1;
      return page === 1
        ? { Contents: [{ Key: "a", Size: 1, LastModified: new Date("2026-01-01") }], IsTruncated: true, NextContinuationToken: "t1" }
        : { Contents: [{ Key: "b", Size: 2, LastModified: new Date("2026-01-02") }], IsTruncated: false };
    });
    const items = await createR2Storage(cfg, client).list("v/");
    expect(items.map((i) => i.key)).toEqual(["a", "b"]);
    expect(calls[0].input).toMatchObject({ Prefix: "v/" });
    expect(calls[1].input).toMatchObject({ ContinuationToken: "t1" });
  });

  it("list copes with an empty bucket", async () => {
    expect(await createR2Storage(cfg, stub(() => ({})).client).list("v/")).toEqual([]);
  });

  it("builds a client for the account's R2 endpoint without sending anything", async () => {
    const client = createR2Client(cfg);
    expect(String(await client.config.endpoint?.().then((e) => e.hostname))).toBe("acct.r2.cloudflarestorage.com");
    expect(await client.config.region()).toBe("auto");
  });
});
