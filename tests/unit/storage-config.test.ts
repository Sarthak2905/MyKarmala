import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { getImageStorage, mediaBaseUrl, resetImageStorageCache } from "@/server/storage";
import { toImageDTOs } from "@/server/storage/image-dto";
import { StorageNotConfiguredError } from "@/server/storage/types";

const V = "a".repeat(24);
const key = `${V}/businesses/${"b".repeat(32)}`;

beforeEach(() => {
  vi.stubEnv("MONGODB_URI", "mongodb://localhost:27017/jeur");
  vi.stubEnv("AUTH_SECRET", "x".repeat(40));
  for (const name of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_BASE_URL"]) vi.stubEnv(name, "");
  resetEnvCache();
  resetImageStorageCache();
});
afterEach(() => {
  vi.unstubAllEnvs();
  resetEnvCache();
  resetImageStorageCache();
});

const configureR2 = () => {
  vi.stubEnv("R2_ACCOUNT_ID", "acct");
  vi.stubEnv("R2_ACCESS_KEY_ID", "id");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "secret");
  vi.stubEnv("R2_BUCKET", "media");
  vi.stubEnv("R2_PUBLIC_BASE_URL", "https://media.example.com/");
  resetEnvCache();
};

describe("mediaBaseUrl", () => {
  it("is empty when not configured", () => {
    expect(mediaBaseUrl()).toBe("");
  });
  it("returns the https address without a trailing slash", () => {
    vi.stubEnv("R2_PUBLIC_BASE_URL", "https://media.example.com///");
    expect(mediaBaseUrl()).toBe("https://media.example.com");
  });
  it("refuses http, other schemes and garbage", () => {
    for (const bad of ["http://media.example.com", "javascript:alert(1)", "not a url"]) {
      vi.stubEnv("R2_PUBLIC_BASE_URL", bad);
      expect(mediaBaseUrl(), bad).toBe("");
    }
  });
});

describe("getImageStorage", () => {
  it("says storage is not configured instead of crashing the site", () => {
    expect(() => getImageStorage()).toThrow(StorageNotConfiguredError);
  });
  it("is also not configured when only some variables are set (the env check reports that)", () => {
    vi.stubEnv("R2_BUCKET", "media");
    resetEnvCache();
    expect(() => getImageStorage()).toThrow();
  });
  it("returns the storage, reused on the next call, when everything is set", () => {
    configureR2();
    const storage = getImageStorage();
    expect(typeof storage.put).toBe("function");
    expect(getImageStorage()).toBe(storage);
  });
});

describe("toImageDTOs", () => {
  it("adds large and small addresses on the media domain", () => {
    vi.stubEnv("R2_PUBLIC_BASE_URL", "https://media.example.com");
    expect(toImageDTOs([{ key, width: 800, height: 600 }])).toEqual([{ key, width: 800, height: 600, url: `https://media.example.com/${key}/lg.webp`, thumbUrl: `https://media.example.com/${key}/sm.webp` }]);
  });
  it("gives empty addresses when the media domain is not set, so pages show the sample picture", () => {
    expect(toImageDTOs([{ key, width: 800, height: 600 }])[0]).toMatchObject({ url: "", thumbUrl: "" });
  });
  it("skips old or incomplete entries instead of breaking the page", () => {
    vi.stubEnv("R2_PUBLIC_BASE_URL", "https://media.example.com");
    const legacy = { url: "https://res.cloudinary.com/x/y.jpg", publicId: "y" } as unknown as { key?: string };
    expect(toImageDTOs([legacy, { key }, { key, width: 800 }, { key: "../../etc/passwd", width: 800, height: 600 }])).toHaveLength(1); // the malformed key keeps empty addresses
    expect(toImageDTOs(undefined)).toEqual([]);
  });
});
