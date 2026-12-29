import { describe, expect, it } from "vitest";
import { generateUniqueSlug, isValidSlug, slugify, MAX_SLUG_LENGTH } from "@/lib/slug";

describe("slugify", () => {
  it("lowercases and hyphenates English text", () => {
    expect(slugify("  Shree Fashion & Sons!  ")).toBe("shree-fashion-sons");
  });
  it("keeps Marathi (Devanagari) letters and combining marks intact", () => {
    const slug = slugify("आठवडी बाजार नव्या मैदानावर");
    expect(slug).toBe("आठवडी-बाजार-नव्या-मैदानावर");
    expect(isValidSlug(slug)).toBe(true);
  });
  it("strips zero-width joiners and punctuation", () => {
    expect(slugify("क\u200dष, ज्ञ!")).toBe("कष-ज्ञ");
  });
  it("collapses repeated separators and trims hyphens", () => {
    expect(slugify("--a___b   c--")).toBe("a-b-c");
  });
  it("truncates without leaving a trailing hyphen", () => {
    const out = slugify("word ".repeat(40), 20);
    expect(out.length).toBeLessThanOrEqual(20);
    expect(out.endsWith("-")).toBe(false);
  });
  it("returns an empty string when nothing usable remains", () => {
    expect(slugify("!!! ???")).toBe("");
  });
  it("neutralises path and script injection characters", () => {
    expect(slugify("../../etc/passwd")).toBe("etcpasswd");
    expect(slugify("<script>alert(1)</script>")).toBe("scriptalert1script");
  });
});

describe("isValidSlug", () => {
  it.each(["abc", "a-b-c", "आठवडी-बाजार", "shop-2"])("accepts %s", (s) => expect(isValidSlug(s)).toBe(true));
  it.each(["", "-a", "a-", "a--b", "a b", "a/b", "A_B", "x".repeat(MAX_SLUG_LENGTH + 1)])("rejects %j", (s) => expect(isValidSlug(s)).toBe(false));
});

describe("generateUniqueSlug", () => {
  it("returns the base slug when free", async () => {
    expect(await generateUniqueSlug("My Shop", async () => false)).toBe("my-shop");
  });
  it("appends -2, -3 on collisions", async () => {
    const taken = new Set(["my-shop", "my-shop-2"]);
    expect(await generateUniqueSlug("My Shop", async (s) => taken.has(s))).toBe("my-shop-3");
  });
  it("uses the fallback for titles with no usable characters", async () => {
    expect(await generateUniqueSlug("???", async () => false, { fallback: "news" })).toBe("news");
  });
  it("keeps the suffixed slug within the max length", async () => {
    const long = "a".repeat(200);
    const base = slugify(long);
    const out = await generateUniqueSlug(long, async (s) => s === base);
    expect(out.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
    expect(out.endsWith("-2")).toBe(true);
  });
  it("falls back to a random suffix after too many collisions", async () => {
    const out = await generateUniqueSlug("shop", async (s) => s === "shop" || /^shop-\d+$/.test(s), { maxAttempts: 5 });
    expect(out).toMatch(/^shop-[a-z0-9]{1,6}$/);
    expect(out).not.toMatch(/^shop-\d$/);
  });
});
