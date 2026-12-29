import { describe, expect, it } from "vitest";
import { EnvError, parseEnv } from "@/lib/env";

const valid = { MONGODB_URI: "mongodb://localhost:27017/jeur", AUTH_SECRET: "x".repeat(32) };

describe("parseEnv", () => {
  it("accepts a minimal valid development config and applies defaults", () => {
    const env = parseEnv(valid);
    expect(env.NODE_ENV).toBe("development");
    expect(env.DEFAULT_VILLAGE_SLUG).toBe("jeur");
  });
  it("accepts mongodb+srv URIs", () => {
    expect(parseEnv({ ...valid, MONGODB_URI: "mongodb+srv://u:p@cluster.example.mongodb.net/jeur" }).MONGODB_URI).toContain("+srv");
  });
  it("rejects a missing or malformed MONGODB_URI", () => {
    expect(() => parseEnv({ AUTH_SECRET: valid.AUTH_SECRET })).toThrow(EnvError);
    expect(() => parseEnv({ ...valid, MONGODB_URI: "http://example.com" })).toThrow(/MONGODB_URI/);
  });
  it("rejects a short AUTH_SECRET", () => {
    expect(() => parseEnv({ ...valid, AUTH_SECRET: "short" })).toThrow(/AUTH_SECRET/);
  });
  it("treats empty strings as unset", () => {
    expect(() => parseEnv({ ...valid, MONGODB_URI: "" })).toThrow(/MONGODB_URI/);
    expect(parseEnv({ ...valid, R2_BUCKET: "" }).R2_BUCKET).toBeUndefined();
  });
  describe("Cloudflare R2", () => {
    const r2 = { R2_ACCOUNT_ID: "acct", R2_ACCESS_KEY_ID: "key", R2_SECRET_ACCESS_KEY: "secret", R2_BUCKET: "media", R2_PUBLIC_BASE_URL: "https://media.example.com" };
    it("is optional: the site works without it", () => {
      expect(parseEnv(valid).R2_BUCKET).toBeUndefined();
    });
    it("accepts all five variables", () => {
      expect(parseEnv({ ...valid, ...r2 }).R2_BUCKET).toBe("media");
    });
    it("requires all five or none", () => {
      expect(() => parseEnv({ ...valid, R2_BUCKET: "media" })).toThrow(/R2_/);
      const { R2_PUBLIC_BASE_URL: _omit, ...four } = r2;
      expect(() => parseEnv({ ...valid, ...four })).toThrow(/R2_/);
    });
    it("only accepts an https media address", () => {
      expect(() => parseEnv({ ...valid, ...r2, R2_PUBLIC_BASE_URL: "http://media.example.com" })).toThrow(/https/);
      expect(() => parseEnv({ ...valid, ...r2, R2_PUBLIC_BASE_URL: "not a url" })).toThrow(/R2_PUBLIC_BASE_URL/);
    });
    it("never echoes the secret key in an error", () => {
      try {
        parseEnv({ ...valid, R2_SECRET_ACCESS_KEY: "super-secret-r2-key" });
      } catch (e) {
        expect(String((e as Error).message)).not.toContain("super-secret-r2-key");
      }
    });
  });
  describe("production", () => {
    const prod = { ...valid, NODE_ENV: "production" };
    it("requires a site URL", () => expect(() => parseEnv(prod)).toThrow(/NEXT_PUBLIC_SITE_URL/));
    it("rejects http and localhost site URLs", () => {
      expect(() => parseEnv({ ...prod, NEXT_PUBLIC_SITE_URL: "http://example.com" })).toThrow(/https/);
      expect(() => parseEnv({ ...prod, NEXT_PUBLIC_SITE_URL: "https://localhost" })).toThrow(/https/);
    });
    it("reports an unparseable site URL as an env error, not a crash", () => {
      expect(() => parseEnv({ ...prod, NEXT_PUBLIC_SITE_URL: "not a url" })).toThrow(EnvError);
    });
    it("accepts a public https URL", () => {
      expect(parseEnv({ ...prod, NEXT_PUBLIC_SITE_URL: "https://mykarmala.example" }).NODE_ENV).toBe("production");
    });
  });
  it("never echoes secret values in the error message", () => {
    try {
      parseEnv({ ...valid, AUTH_SECRET: "super-secret-short" });
    } catch (e) {
      expect(String((e as Error).message)).not.toContain("super-secret-short");
    }
  });
});
