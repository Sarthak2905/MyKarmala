import { describe, expect, it } from "vitest";
import { Types } from "mongoose";
import {
  canTransition, normalizePhone, parseAdminBusinessQuery, parseBusinessForm, parseCategoryForm, parsePublicBusinessQuery,
} from "@/lib/validations/business";
import { escapeRegex, normalizeSearch } from "@/lib/search";
import { isAllowedMapsUrl, safeMapsUrl, telUrl, whatsappUrl } from "@/lib/links";
import { summarize, toneFor } from "@/lib/business-display";
import { buildAdminFilter, buildPublicFilter, sortSpec } from "@/server/repositories/business-queries";

const catId = new Types.ObjectId().toString();
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const valid = { name: "  जेऊर किराणा  ", categoryId: catId };

  it("ignores invisible marks from copy-paste and accepts Marathi digits", () => {
    expect(normalizePhone("\u202A9869324470\u202C")).toBe("9869324470");
    expect(normalizePhone("98693\u200B24470")).toBe("9869324470");
    expect(normalizePhone("\uFEFF+91 9869324470\u200F")).toBe("9869324470");
    expect(normalizePhone("\u096F\u096E\u096C\u096F\u0969\u0968\u096A\u096A\u096D\u0966")).toBe("9869324470");
  });

describe("normalizePhone", () => {
  it.each([
    ["98765 43210", "9876543210"],
    ["+91 98765-43210", "9876543210"],
    ["919876543210", "9876543210"],
    ["09876543210", "9876543210"],
    ["", ""],
  ])("%s -> %s", (input, out) => expect(normalizePhone(input)).toBe(out));
});

describe("parseBusinessForm", () => {
  it("accepts the minimum (name + category) and applies safe defaults", () => {
    const r = parseBusinessForm(form(valid));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data).toMatchObject({ name: "जेऊर किराणा", status: "draft", isFeatured: false, phone: "", slug: "" });
  });

  it("reports a message per bad field and echoes what was typed", () => {
    const r = parseBusinessForm(form({ name: "a", categoryId: "nope", phone: "123", mapsUrl: "http://evil.example.com", status: "published", description: "x".repeat(2001) }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.fieldErrors).sort()).toEqual(["categoryId", "description", "mapsUrl", "name", "phone"]);
      expect(r.values.name).toBe("a");
    }
  });

  it("normalizes phone numbers", () => {
    const r = parseBusinessForm(form({ ...valid, phone: "+91 98765 43210", whatsapp: "09876543210" }));
    expect(r.ok && r.data.phone).toBe("9876543210");
    expect(r.ok && r.data.whatsapp).toBe("9876543210");
  });

  it("ignores fields an attacker adds (villageId, createdBy, publishedAt, status=archived)", () => {
    const r = parseBusinessForm(form({ ...valid, villageId: new Types.ObjectId().toString(), createdBy: "x", publishedAt: "2020-01-01" }));
    expect(r.ok && Object.keys(r.data)).not.toContain("villageId");
    expect(r.ok && Object.keys(r.data)).not.toContain("createdBy");
    expect(parseBusinessForm(form({ ...valid, status: "archived" })).ok).toBe(false);
  });

  it("reads the featured checkbox", () => {
    expect(parseBusinessForm(form({ ...valid, isFeatured: "on" }))).toMatchObject({ ok: true, data: { isFeatured: true } });
    expect(parseBusinessForm(form(valid))).toMatchObject({ ok: true, data: { isFeatured: false } });
  });

  it("validates a custom slug", () => {
    expect(parseBusinessForm(form({ ...valid, slug: "My-Shop" }))).toMatchObject({ ok: true, data: { slug: "my-shop" } });
    expect(parseBusinessForm(form({ ...valid, slug: "bad slug!" })).ok).toBe(false);
    expect(parseBusinessForm(form({ ...valid, slug: "../etc" })).ok).toBe(false);
  });

  it("does not choke on a File sent in a text field", () => {
    const f = form(valid);
    f.set("description", new File(["x"], "a.txt"));
    expect(parseBusinessForm(f).ok).toBe(true);
  });
});

describe("parseCategoryForm", () => {
  it("defaults to visible and order 0", () => {
    expect(parseCategoryForm(form({ name: "औषधे" }))).toMatchObject({ ok: true, data: { name: "औषधे", isActive: true, sortOrder: 0 } });
  });
  it("hidden + ticked checkbox sends off then on: the ticked value wins", () => {
    const f = new FormData();
    f.append("name", "औषधे");
    f.append("isActive", "off");
    f.append("isActive", "on");
    expect(parseCategoryForm(f)).toMatchObject({ ok: true, data: { isActive: true } });
    const g = new FormData();
    g.append("name", "औषधे");
    g.append("isActive", "off");
    expect(parseCategoryForm(g)).toMatchObject({ ok: true, data: { isActive: false } });
  });
  it("rejects short names and out-of-range order", () => {
    expect(parseCategoryForm(form({ name: "a" })).ok).toBe(false);
    expect(parseCategoryForm(form({ name: "औषधे", sortOrder: "-1" })).ok).toBe(false);
  });
});

describe("query parsing", () => {
  it("public: falls back to safe defaults for junk", () => {
    expect(parsePublicBusinessQuery({ sort: "DROP", category: "<script>", q: "  ", page: "-5" })).toMatchObject({ sort: "featured", category: undefined, q: undefined });
  });
  it("public: takes the first value of repeated params and caps the search length", () => {
    const r = parsePublicBusinessQuery({ q: ["a".repeat(200), "b"], sort: ["name", "newest"], category: "grocery" });
    expect(r.q).toHaveLength(50);
    expect(r.sort).toBe("name");
    expect(r.category).toBe("grocery");
  });
  it("admin: validates status and category id", () => {
    expect(parseAdminBusinessQuery({ status: "weird", category: "123" })).toMatchObject({ status: "all", categoryId: undefined });
    expect(parseAdminBusinessQuery({ status: "draft", category: catId })).toMatchObject({ status: "draft", categoryId: catId });
  });
});

describe("status transitions", () => {
  it.each([
    ["draft", "published", true], ["published", "draft", true], ["draft", "archived", true], ["published", "archived", true],
    ["archived", "draft", true], ["archived", "published", false], ["draft", "draft", false], ["bogus", "draft", false],
  ])("%s -> %s = %s", (a, b, ok) => expect(canTransition(a, b)).toBe(ok));
});

describe("search helpers", () => {
  it("escapes regex characters so input is matched literally", () => {
    expect(new RegExp(escapeRegex("a.b*(c)")).test("a.b*(c)")).toBe(true);
    expect(new RegExp(escapeRegex("a.b")).test("axb")).toBe(false);
    expect(() => new RegExp(escapeRegex("(((["))).not.toThrow();
  });
  it("normalizes whitespace and non-strings", () => {
    expect(normalizeSearch("  a   b ")).toBe("a b");
    expect(normalizeSearch({ $ne: "" })).toBeUndefined();
    expect(normalizeSearch(undefined)).toBeUndefined();
  });
});

describe("links", () => {
  it.each([
    "https://maps.app.goo.gl/abc123", "https://www.google.com/maps/place/x", "https://google.com/maps?q=1", "https://goo.gl/maps/xyz", "https://www.google.co.in/maps/@1,2,3z",
  ])("allows %s", (u) => expect(isAllowedMapsUrl(u)).toBe(true));
  it.each([
    "http://maps.google.com/maps", "https://evil.com/maps", "https://google.com.evil.com/maps", "javascript:alert(1)", "https://user:pw@google.com/maps",
    "https://www.google.com/search?q=x", "not a url", "",
  ])("rejects %s", (u) => expect(isAllowedMapsUrl(u)).toBe(false));
  it("safeMapsUrl re-checks stored values", () => {
    expect(safeMapsUrl("javascript:alert(1)")).toBeUndefined();
    expect(safeMapsUrl("https://maps.app.goo.gl/x")).toBe("https://maps.app.goo.gl/x");
    expect(safeMapsUrl("")).toBeUndefined();
  });
  it("builds tel and WhatsApp links only from valid numbers", () => {
    expect(telUrl("9876543210")).toBe("tel:+919876543210");
    expect(telUrl("12345")).toBeUndefined();
    expect(whatsappUrl("9876543210")).toBe("https://wa.me/919876543210");
    expect(whatsappUrl("9876543210", "नमस्कार & hi")).toBe(`https://wa.me/919876543210?text=${encodeURIComponent("नमस्कार & hi")}`);
    expect(whatsappUrl("")).toBeUndefined();
  });
});

describe("display helpers", () => {
  it("summarize cuts at a word boundary and adds an ellipsis only when shortened", () => {
    expect(summarize("short")).toBe("short");
    const out = summarize("word ".repeat(40), 30);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(31);
  });
  it("toneFor is stable and within range", () => {
    expect(toneFor("abc")).toBe(toneFor("abc"));
    for (const s of ["a", "जेऊर", "x".repeat(50)]) expect([0, 1, 2, 3]).toContain(toneFor(s));
  });
});

describe("query builders", () => {
  const v = new Types.ObjectId().toString();
  it("public filter always has the village and published status", () => {
    const f = buildPublicFilter(v, {});
    expect(String(f.villageId)).toBe(v);
    expect(f.status).toBe("published");
  });
  it("public filter cannot be widened by the search text", () => {
    const f = buildPublicFilter(v, { q: '.*|{"$ne":1}' });
    expect(f.status).toBe("published");
    const rx = (f.$or as { name: RegExp }[])[0].name;
    expect(rx.test("anything")).toBe(false);
  });
  it("admin filter hides archived under 'all' and respects explicit status", () => {
    expect(buildAdminFilter(v, { status: "all" }).status).toEqual({ $ne: "archived" });
    expect(buildAdminFilter(v, { status: "archived" }).status).toBe("archived");
  });
  it("featured sort puts featured first then newest", () => {
    expect(Object.keys(sortSpec("featured"))).toEqual(["isFeatured", "createdAt", "_id"]);
    expect(sortSpec("name")).toMatchObject({ name: 1 });
  });
});
