import { describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { absoluteUrl, jsonLdString, metaDescription } from "@/lib/seo";
import { buildCsp, buildSecurityHeaders, mediaOrigin } from "@/lib/security-headers";
import { HOME_NEWS_SORT, NEWS_SORT, buildAdminAdFilter, buildAdminNewsFilter, buildAdminRentalFilter, buildLiveAdFilter, buildPublicNewsFilter, buildPublicRentalFilter, rentalSortSpec } from "@/server/repositories/content-queries";

const V = "a".repeat(24);
const NOW = new Date("2026-12-23T10:00:00Z");

describe("jsonLdString", () => {
  it("escapes < so a headline can never close the script tag", () => {
    const out = jsonLdString({ headline: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out).headline).toBe("</script><script>alert(1)</script>");
  });
  it("escapes line separators", () => {
    const out = jsonLdString({ a: "x\u2028y\u2029z" });
    expect(out).not.toMatch(/[\u2028\u2029]/);
    expect(JSON.parse(out).a).toBe("x\u2028y\u2029z");
  });
  it("keeps Marathi text readable", () => expect(jsonLdString({ a: "बातमी" })).toContain("बातमी"));
});

describe("absoluteUrl / metaDescription", () => {
  it("joins with exactly one slash", () => {
    expect(absoluteUrl("/news")).toMatch(/^https?:\/\/[^/]+\/news$/);
    expect(absoluteUrl("news")).toMatch(/\/news$/);
    expect(absoluteUrl("/")).not.toMatch(/\/\/$/);
  });
  it("collapses whitespace and cuts long text with an ellipsis within the limit", () => {
    expect(metaDescription("a   b\n\nc")).toBe("a b c");
    const long = metaDescription("शब्द ".repeat(100), 160);
    expect(long.length).toBeLessThanOrEqual(160);
    expect(long.endsWith("…")).toBe(true);
  });
  it("leaves short text alone", () => expect(metaDescription("short")).toBe("short"));
});

describe("security headers", () => {
  const media = "https://media.example.com";
  it("mediaOrigin accepts only https and returns the origin", () => {
    expect(mediaOrigin("https://media.example.com/path/")).toBe(media);
    for (const bad of ["http://media.example.com", "not a url", "", undefined, "javascript:alert(1)"]) expect(mediaOrigin(bad as string | undefined)).toBeNull();
  });
  it("production CSP locks things down and allows pictures from the media domain only", () => {
    const csp = buildCsp({ isProd: true, media });
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain(`img-src 'self' data: blob: ${media}`);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("*");
  });
  it("development CSP allows eval (hot reload) but production never does", () => {
    expect(buildCsp({ isProd: false, media: null })).toContain("'unsafe-eval'");
    expect(buildCsp({ isProd: true, media: null })).not.toContain("'unsafe-eval'");
    expect(buildCsp({ isProd: false, media: null })).not.toContain("upgrade-insecure-requests");
  });
  it("without a media domain, no extra image host is allowed", () => expect(buildCsp({ isProd: true, media: null })).toContain("img-src 'self' data: blob:;"));
  it("HSTS only in production", () => {
    const names = (prod: boolean) => buildSecurityHeaders({ isProd: prod, mediaBaseUrl: media }).map((h) => h.key);
    expect(names(true)).toContain("Strict-Transport-Security");
    expect(names(false)).not.toContain("Strict-Transport-Security");
  });
  it("always sends the basic headers", () => {
    const h = Object.fromEntries(buildSecurityHeaders({ isProd: false }).map((x) => [x.key, x.value]));
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["Permissions-Policy"]).toContain("camera=()");
    expect(h["Cross-Origin-Opener-Policy"]).toBe("same-origin");
  });
  it("next.config.ts really uses them for every path", async () => {
    const config = (await import("../../next.config")).default;
    const rules = await config.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    expect(rules[0].headers.map((h) => h.key)).toContain("Content-Security-Policy");
  });
});

describe("news filters", () => {
  it("public: only published, scoped to the village", () => {
    const f = buildPublicNewsFilter(V, {});
    expect(f.status).toBe("published");
    expect(String(f.villageId)).toBe(V);
    expect(f.villageId).toBeInstanceOf(Types.ObjectId);
  });
  it("search text is regex-escaped (no injection, no crash on special characters)", () => {
    const f = buildPublicNewsFilter(V, { q: "(a+b" });
    const rx = (f.$or as { title: RegExp }[])[0].title;
    expect(rx.test("x (a+b y")).toBe(true);
    expect(() => new RegExp(rx)).not.toThrow();
  });
  it("admin hides archived by default and can ask for one status", () => {
    expect(buildAdminNewsFilter(V, { status: "all" }).status).toEqual({ $ne: "archived" });
    expect(buildAdminNewsFilter(V, { status: "archived" }).status).toBe("archived");
  });
  it("category is added only when given", () => {
    expect(buildPublicNewsFilter(V, {})).not.toHaveProperty("category");
    expect(buildPublicNewsFilter(V, { category: "शेती" }).category).toBe("शेती");
  });
  it("sorts newest first with a tie-breaker; the homepage puts featured stories first", () => {
    expect(Object.keys(NEWS_SORT)).toEqual(["publishedAt", "_id"]);
    expect(Object.keys(HOME_NEWS_SORT)[0]).toBe("isFeatured");
  });
});

describe("rental filters", () => {
  it("default public view shows only available listings", () => expect(buildPublicRentalFilter(V, { availability: "available" }).availability).toBe("available"));
  it("'all' includes rented ones", () => expect(buildPublicRentalFilter(V, { availability: "all" })).not.toHaveProperty("availability"));
  it("always published only", () => expect(buildPublicRentalFilter(V, { availability: "all" }).status).toBe("published"));
  it("admin filter by type and status", () => {
    const f = buildAdminRentalFilter(V, { status: "draft", type: "shop" });
    expect(f).toMatchObject({ status: "draft", type: "shop" });
  });
  it("price sorts have a tie-breaker so pages are stable", () => {
    expect(rentalSortSpec("price_low")).toEqual({ amount: 1, _id: 1 });
    expect(rentalSortSpec("price_high")).toEqual({ amount: -1, _id: -1 });
    expect(rentalSortSpec("newest")).toEqual({ createdAt: -1, _id: -1 });
  });
});

describe("advertisement filters", () => {
  it("a live ad is active, in its window, in the right place, and has a banner", () => {
    const f = buildLiveAdFilter(V, "homepage_banner", NOW);
    expect(f).toMatchObject({ status: "active", placement: "homepage_banner", startDate: { $lte: NOW }, endDate: { $gte: NOW }, "images.0": { $exists: true } });
  });
  it("admin 'expired' is date-based, never trusting the stored value alone", () => {
    const f = buildAdminAdFilter(V, { status: "expired", payment: "all" }, NOW);
    expect(f.endDate).toEqual({ $lt: NOW });
    expect(f.status).toEqual({ $in: ["active", "paused", "expired"] });
  });
  it("admin 'active' and 'paused' exclude ads that have already ended", () => {
    expect(buildAdminAdFilter(V, { status: "active", payment: "all" }, NOW)).toMatchObject({ status: "active", endDate: { $gte: NOW } });
    expect(buildAdminAdFilter(V, { status: "paused", payment: "all" }, NOW)).toMatchObject({ status: "paused", endDate: { $gte: NOW } });
  });
  it("draft has no date condition", () => expect(buildAdminAdFilter(V, { status: "draft", payment: "all" }, NOW)).not.toHaveProperty("endDate"));
  it("payment filter and search combine", () => {
    const f = buildAdminAdFilter(V, { status: "all", payment: "unpaid", q: "राम" }, NOW);
    expect(f.paymentStatus).toBe("unpaid");
    expect(f.$or).toBeTruthy();
  });
  it("everything is scoped to the village", () => expect(String(buildAdminAdFilter(V, { status: "all", payment: "all" }, NOW).villageId)).toBe(V));
});
