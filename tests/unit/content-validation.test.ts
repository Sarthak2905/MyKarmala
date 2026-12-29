import { describe, expect, it } from "vitest";
import { MAX_AD_DAYS, isSafeAdLink, parseAdForm, parseAdminAdQuery, parsePaymentForm } from "@/lib/validations/advertisement";
import { parseAdminNewsQuery, parseNewsForm, parsePublicNewsQuery } from "@/lib/validations/news";
import { LARGE_CHANGE_PERCENT, largestChange, parseRateForm, percentChange } from "@/lib/validations/rate";
import { MAX_RENT, parseAdminRentalQuery, parsePublicRentalQuery, parseRentalForm } from "@/lib/validations/rental";
import { parseUserForm, parseUserUpdateForm } from "@/lib/validations/user";

const form = (entries: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};

describe("parseNewsForm", () => {
  const ok = { title: "ग्रामसभा रविवारी", category: "सूचना", summary: "सर्वांनी यावे", status: "published" };
  it("accepts a normal story and trims", () => {
    const r = parseNewsForm(form({ ...ok, title: "  ग्रामसभा रविवारी  " }));
    expect(r.ok && r.data.title).toBe("ग्रामसभा रविवारी");
  });
  it("needs a headline of 3+ characters", () => {
    for (const title of ["", "  ", "ab"]) expect(parseNewsForm(form({ ...ok, title }))).toMatchObject({ ok: false, fieldErrors: { title: expect.any(String) } });
  });
  it("rejects a category that is not in the list", () => expect(parseNewsForm(form({ ...ok, category: "hacked" }))).toMatchObject({ ok: false, fieldErrors: { category: expect.any(String) } }));
  it("cannot publish an empty story, but can save it as a draft", () => {
    expect(parseNewsForm(form({ title: "Heading", category: "इतर", status: "published" }))).toMatchObject({ ok: false, fieldErrors: { body: expect.any(String) } });
    expect(parseNewsForm(form({ title: "Heading", category: "इतर", status: "draft" })).ok).toBe(true);
  });
  it("a body alone is enough to publish", () => expect(parseNewsForm(form({ title: "Heading", category: "इतर", status: "published", body: "text" })).ok).toBe(true));
  it("rejects status values that are not draft/published (no archiving through the form)", () => expect(parseNewsForm(form({ ...ok, status: "archived" })).ok).toBe(false));
  it("limits lengths", () => {
    expect(parseNewsForm(form({ ...ok, title: "x".repeat(201) })).ok).toBe(false);
    expect(parseNewsForm(form({ ...ok, summary: "x".repeat(501) })).ok).toBe(false);
    expect(parseNewsForm(form({ ...ok, body: "x".repeat(50_001) })).ok).toBe(false);
  });
  it("reads the featured checkbox", () => {
    const on = parseNewsForm(form({ ...ok, isFeatured: "on" }));
    const off = parseNewsForm(form(ok));
    expect(on.ok && on.data.isFeatured).toBe(true);
    expect(off.ok && off.data.isFeatured).toBe(false);
  });
  it("ignores unknown fields (villageId, createdBy, authorId...)", () => {
    const r = parseNewsForm(form({ ...ok, villageId: "x", createdBy: "y", authorId: "z" }));
    expect(r.ok && Object.keys(r.data)).not.toEqual(expect.arrayContaining(["villageId", "createdBy", "authorId"]));
  });
  it("a missing images field means 'leave pictures unchanged'", () => {
    const r = parseNewsForm(form(ok));
    expect(r.ok && r.data.images).toBeUndefined();
  });
  it("rejects an invalid slug and more than 10 pictures", () => {
    expect(parseNewsForm(form({ ...ok, slug: "Bad Slug!" })).ok).toBe(false);
    const many = JSON.stringify(Array.from({ length: 11 }, (_, i) => ({ key: `${"a".repeat(24)}/news/${String(i).padStart(32, "0")}`, width: 800, height: 600 })));
    expect(parseNewsForm(form({ ...ok, images: many })).ok).toBe(false);
  });
});

describe("news queries", () => {
  it("keeps only known categories and statuses", () => {
    expect(parsePublicNewsQuery({ category: "सूचना" }).category).toBe("सूचना");
    expect(parsePublicNewsQuery({ category: "{$ne:1}" }).category).toBeUndefined();
    expect(parseAdminNewsQuery({ status: "weird" }).status).toBe("all");
    expect(parseAdminNewsQuery({ status: "draft" }).status).toBe("draft");
  });
  it("takes the first value of a repeated parameter", () => expect(parsePublicNewsQuery({ q: ["a", "b"] }).q).toBe("a"));
});

describe("parseRentalForm", () => {
  const ok = { title: "दोन खोल्यांचे घर", type: "house", amount: "5000", unit: "month", phone: "9876543210", status: "published" };
  it.each([["5000", 5000], ["5,000", 5000], ["₹ 5,000", 5000], ["5000.00", 5000], [" 12,500 ", 12500]])("reads rent %s as %i", (amount, n) => {
    const r = parseRentalForm(form({ ...ok, amount }));
    expect(r.ok && r.data.amount).toBe(n);
  });
  it.each(["0", "-5", "abc", "", "5000.50", "1e5", String(MAX_RENT + 1)])("rejects rent %s", (amount) => expect(parseRentalForm(form({ ...ok, amount }))).toMatchObject({ ok: false, fieldErrors: { amount: expect.any(String) } }));
  it("accepts the maximum rent", () => expect(parseRentalForm(form({ ...ok, amount: String(MAX_RENT) })).ok).toBe(true));
  it("rejects an unknown type or unit", () => {
    expect(parseRentalForm(form({ ...ok, type: "castle" })).ok).toBe(false);
    expect(parseRentalForm(form({ ...ok, unit: "year" })).ok).toBe(false);
  });
  it("cannot publish without a phone or WhatsApp, but WhatsApp alone is enough", () => {
    expect(parseRentalForm(form({ ...ok, phone: "" }))).toMatchObject({ ok: false, fieldErrors: { phone: expect.any(String) } });
    expect(parseRentalForm(form({ ...ok, phone: "", whatsapp: "9876543210" })).ok).toBe(true);
    expect(parseRentalForm(form({ ...ok, phone: "", status: "draft" })).ok).toBe(true);
  });
  it("normalizes phone numbers and rejects bad ones", () => {
    const r = parseRentalForm(form({ ...ok, phone: "+91 98765 43210" }));
    expect(r.ok && r.data.phone).toBe("9876543210");
    expect(parseRentalForm(form({ ...ok, phone: "12345" })).ok).toBe(false);
  });
  it("availability defaults to available and rejects junk", () => {
    const r = parseRentalForm(form(ok));
    expect(r.ok && r.data.availability).toBe("available");
    expect(parseRentalForm(form({ ...ok, availability: "maybe" })).ok).toBe(false);
  });
});

describe("rental queries", () => {
  it("defaults to available only, newest first", () => expect(parsePublicRentalQuery({})).toMatchObject({ availability: "available", sort: "newest" }));
  it("show=all shows everything", () => expect(parsePublicRentalQuery({ show: "all" }).availability).toBe("all"));
  it("ignores unknown sorts, types and shows", () => expect(parsePublicRentalQuery({ sort: "random", type: "castle", show: "yes" })).toMatchObject({ sort: "newest", type: undefined, availability: "available" }));
  it("admin query keeps valid values", () => expect(parseAdminRentalQuery({ type: "shop", status: "published" })).toMatchObject({ type: "shop", status: "published" }));
});

describe("parseRateForm", () => {
  const ok = { gold24: "125000", gold22: "114500", silverPerKg: "230000" };
  it("accepts normal rates", () => expect(parseRateForm(form(ok)).ok).toBe(true));
  it("accepts commas, ₹ and decimals", () => {
    const r = parseRateForm(form({ gold24: "₹1,25,000", gold22: "114,500.50", silverPerKg: "2,30,000" }));
    expect(r.ok && [r.data.gold24, r.data.gold22, r.data.silverPerKg]).toEqual([125000, 114500.5, 230000]);
  });
  it.each(["0", "-1", "abc", "", "1.234", "99999999999"])("rejects gold24 %s", (gold24) => expect(parseRateForm(form({ ...ok, gold24 })).ok).toBe(false));
  it("22 carat can never cost more than 24 carat", () => expect(parseRateForm(form({ ...ok, gold22: "130000" }))).toMatchObject({ ok: false, fieldErrors: { gold22: expect.any(String) } }));
  it("22 carat equal to 24 carat is allowed", () => expect(parseRateForm(form({ ...ok, gold22: "125000" })).ok).toBe(true));
  it("no time means 'now'", () => {
    const r = parseRateForm(form(ok));
    expect(r.ok && r.data.effectiveAt).toBeNull();
  });
  it("reads a time as IST", () => {
    const r = parseRateForm(form({ ...ok, effectiveAt: "2026-12-20T09:30" }));
    expect(r.ok && r.data.effectiveAt?.toISOString()).toBe("2026-12-20T04:00:00.000Z");
  });
  it("rejects the future, nonsense and ancient dates", () => {
    expect(parseRateForm(form({ ...ok, effectiveAt: "2099-01-01T10:00" })).ok).toBe(false);
    expect(parseRateForm(form({ ...ok, effectiveAt: "yesterday" })).ok).toBe(false);
    expect(parseRateForm(form({ ...ok, effectiveAt: "2015-01-01T10:00" })).ok).toBe(false);
  });
  it("reads the confirmation checkbox", () => {
    const r = parseRateForm(form({ ...ok, confirmLargeChange: "on" }));
    expect(r.ok && r.data.confirmLargeChange).toBe(true);
  });
  it("limits the note", () => expect(parseRateForm(form({ ...ok, note: "x".repeat(301) })).ok).toBe(false));
});

describe("percentChange / largestChange", () => {
  it("computes percentages to one decimal", () => {
    expect(percentChange(100, 110)).toBe(10);
    expect(percentChange(100, 90)).toBe(-10);
    expect(percentChange(3, 4)).toBe(33.3);
  });
  it("is zero when there is no earlier value", () => expect(percentChange(0, 500)).toBe(0));
  it("an extra zero is a huge change", () => expect(largestChange({ gold24: 125000, gold22: 114000, silverPerKg: 230000 }, { gold24: 1250000, gold22: 114000, silverPerKg: 230000 })).toBeGreaterThan(LARGE_CHANGE_PERCENT));
  it("a normal daily move is below the threshold", () => expect(largestChange({ gold24: 125000, gold22: 114000, silverPerKg: 230000 }, { gold24: 126500, gold22: 115000, silverPerKg: 228000 })).toBeLessThan(LARGE_CHANGE_PERCENT));
  it("uses the largest of the three, in either direction", () => expect(largestChange({ gold24: 100, gold22: 100, silverPerKg: 100 }, { gold24: 101, gold22: 100, silverPerKg: 50 })).toBe(50));
});

describe("isSafeAdLink", () => {
  it.each(["https://example.com", "https://shop.example.in/offer?x=1"])("accepts %s", (u) => expect(isSafeAdLink(u)).toBe(true));
  it.each(["http://example.com", "javascript:alert(1)", "data:text/html,<script>", "//evil.com", "ftp://x.com", "https://user:pw@example.com", "example.com", "", "https://"])("rejects %s", (u) => expect(isSafeAdLink(u)).toBe(false));
});

describe("parseAdForm", () => {
  const ok = { advertiserName: "राम स्टोअर्स", placement: "homepage_banner", startDate: "2026-12-24", endDate: "2027-01-23", amount: "2500" };
  it("accepts a normal advertisement", () => expect(parseAdForm(form(ok)).ok).toBe(true));
  it("rejects an end before the start", () => expect(parseAdForm(form({ ...ok, endDate: "2026-12-01" }))).toMatchObject({ ok: false, fieldErrors: { endDate: expect.any(String) } }));
  it("a one-day advertisement (start = end) is fine", () => expect(parseAdForm(form({ ...ok, endDate: "2026-12-24" })).ok).toBe(true));
  it("rejects an impossible date", () => expect(parseAdForm(form({ ...ok, startDate: "2026-02-30" }))).toMatchObject({ ok: false, fieldErrors: { startDate: expect.any(String) } }));
  it("limits how long an advertisement can run", () => {
    expect(parseAdForm(form({ ...ok, startDate: "2026-01-01", endDate: "2027-02-05" })).ok).toBe(false);
    expect(parseAdForm(form({ ...ok, startDate: "2026-01-01", endDate: "2026-01-10" })).ok).toBe(true);
    expect(MAX_AD_DAYS).toBe(400);
  });
  it("a free advertisement (amount 0) is allowed; negative or text is not", () => {
    expect(parseAdForm(form({ ...ok, amount: "0" })).ok).toBe(true);
    for (const amount of ["-1", "abc", "", "12.5"]) expect(parseAdForm(form({ ...ok, amount })).ok).toBe(false);
  });
  it("rejects an unknown placement", () => expect(parseAdForm(form({ ...ok, placement: "everywhere" })).ok).toBe(false));
  it("rejects unsafe links", () => {
    for (const linkUrl of ["javascript:alert(1)", "http://example.com"]) expect(parseAdForm(form({ ...ok, linkUrl })).ok).toBe(false);
    expect(parseAdForm(form({ ...ok, linkUrl: "https://example.com/offer" })).ok).toBe(true);
  });
  it("allows only one banner picture", () => {
    const pics = JSON.stringify([1, 2].map((i) => ({ key: `${"a".repeat(24)}/advertisements/${String(i).padStart(32, "0")}`, width: 800, height: 300 })));
    expect(parseAdForm(form({ ...ok, images: pics })).ok).toBe(false);
  });
});

describe("parsePaymentForm", () => {
  it("accepts a payment", () => expect(parsePaymentForm(form({ amount: "1,000", method: "upi" })).ok).toBe(true));
  it.each(["0", "-5", "abc", "", "10.5"])("rejects amount %s", (amount) => expect(parsePaymentForm(form({ amount, method: "cash" })).ok).toBe(false));
  it("rejects an unknown method", () => expect(parsePaymentForm(form({ amount: "100", method: "bitcoin" })).ok).toBe(false));
});

describe("parseAdminAdQuery", () => {
  it("falls back to all for unknown values", () => expect(parseAdminAdQuery({ status: "x", payment: "y" })).toMatchObject({ status: "all", payment: "all" }));
  it("keeps valid values", () => expect(parseAdminAdQuery({ status: "expired", payment: "partial" })).toMatchObject({ status: "expired", payment: "partial" }));
});

describe("user forms", () => {
  const ok = { name: "रवी पाटील", email: " Ravi@Example.COM ", role: "editor" };
  it("lowercases and trims the email", () => {
    const r = parseUserForm(form(ok));
    expect(r.ok && r.data.email).toBe("ravi@example.com");
  });
  it("rejects bad emails, bad roles and short names", () => {
    expect(parseUserForm(form({ ...ok, email: "nope" })).ok).toBe(false);
    expect(parseUserForm(form({ ...ok, role: "root" })).ok).toBe(false);
    expect(parseUserForm(form({ ...ok, name: "a" })).ok).toBe(false);
  });
  it("keeps only grantable extra permissions (never users/settings/logs)", () => {
    const r = parseUserForm(form({ ...ok, extraPermissions: ["news:manage", "users:manage", "settings:manage", "activity-logs:view", "bogus"] }));
    expect(r.ok && r.data.extraPermissions).toEqual(["news:manage"]);
  });
  it("update form has no email field and still checks the role", () => {
    expect(parseUserUpdateForm(form({ name: "रवी पाटील", role: "admin" })).ok).toBe(true);
    expect(parseUserUpdateForm(form({ name: "रवी पाटील", role: "god" })).ok).toBe(false);
  });
});
