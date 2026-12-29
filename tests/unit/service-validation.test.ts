import { describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { parseAdminServiceQuery, parsePublicServiceQuery, parseServiceAreas, parseServiceForm } from "@/lib/validations/service";
import { buildAdminServiceFilter, buildPublicServiceFilter, serviceSortSpec } from "@/server/repositories/service-queries";

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const valid = { providerName: "  राम इलेक्ट्रिशियन ", category: "electrician" };

describe("parseServiceAreas", () => {
  it("splits on commas and new lines, trims, drops empties and duplicates", () => {
    expect(parseServiceAreas("जेऊर, केंदूर\n\n  जेऊर  ,Whole  village")).toEqual(["जेऊर", "केंदूर", "Whole village"]);
    expect(parseServiceAreas("")).toEqual([]);
    expect(parseServiceAreas(" , \n ,")).toEqual([]);
  });
  it("treats different letter case as the same area", () => {
    expect(parseServiceAreas("Jeur, JEUR")).toEqual(["Jeur"]);
  });
});

describe("parseServiceForm", () => {
  it("accepts the minimum as a draft and applies defaults", () => {
    const r = parseServiceForm(form(valid));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data).toMatchObject({ providerName: "राम इलेक्ट्रिशियन", category: "electrician", status: "draft", phone: "", serviceAreas: [], slug: "" });
  });

  it("reports one message per bad field and echoes what was typed", () => {
    const r = parseServiceForm(form({ providerName: "a", category: "wizard", phone: "123", description: "x".repeat(2001) }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.fieldErrors).sort()).toEqual(["category", "description", "phone", "providerName"]);
      expect(r.values.providerName).toBe("a");
    }
  });

  it("rejects an unknown service type, including operator-looking input", () => {
    expect(parseServiceForm(form({ ...valid, category: "other" })).ok).toBe(true);
    expect(parseServiceForm(form({ ...valid, category: '{"$ne":""}' })).ok).toBe(false);
    expect(parseServiceForm(form({ providerName: "Ram" })).ok).toBe(false); // missing category
  });

  it("publishing needs a phone or WhatsApp number", () => {
    const r = parseServiceForm(form({ ...valid, status: "published" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors.phone).toMatch(/phone or WhatsApp/);
    expect(parseServiceForm(form({ ...valid, status: "published", phone: "98765 43210" })).ok).toBe(true);
    expect(parseServiceForm(form({ ...valid, status: "published", whatsapp: "+91 9876543210" })).ok).toBe(true);
    expect(parseServiceForm(form({ ...valid, status: "draft" })).ok).toBe(true); // drafts can be saved without one
  });

  it("limits service areas to 20 entries of 80 characters", () => {
    const many = Array.from({ length: 21 }, (_, i) => `Area ${i}`).join("\n");
    expect(parseServiceForm(form({ ...valid, serviceAreas: many })).ok).toBe(false);
    expect(parseServiceForm(form({ ...valid, serviceAreas: "x".repeat(81) })).ok).toBe(false);
    expect(parseServiceForm(form({ ...valid, serviceAreas: "x".repeat(80) })).ok).toBe(true);
  });

  it("ignores fields an attacker adds and refuses status=archived", () => {
    const r = parseServiceForm(form({ ...valid, villageId: new Types.ObjectId().toString(), createdBy: "x", publishedAt: "2020-01-01" }));
    expect(r.ok && Object.keys(r.data)).not.toContain("villageId");
    expect(r.ok && Object.keys(r.data)).not.toContain("createdBy");
    expect(r.ok && Object.keys(r.data)).not.toContain("publishedAt");
    expect(parseServiceForm(form({ ...valid, status: "archived" })).ok).toBe(false);
  });

  it("validates a custom slug", () => {
    expect(parseServiceForm(form({ ...valid, slug: "Ram-Electric" }))).toMatchObject({ ok: true, data: { slug: "ram-electric" } });
    expect(parseServiceForm(form({ ...valid, slug: "bad slug!" })).ok).toBe(false);
  });

  it("does not choke on a File sent in a text field", () => {
    const f = form(valid);
    f.set("description", new File(["x"], "a.txt"));
    expect(parseServiceForm(f).ok).toBe(true);
  });
});

describe("query parsing", () => {
  it("public: unknown category, sort and junk fall back to safe defaults", () => {
    expect(parsePublicServiceQuery({ sort: "DROP", category: "<script>", q: "  " })).toMatchObject({ sort: "newest", category: undefined, q: undefined });
    expect(parsePublicServiceQuery({ category: "plumber", sort: "name" })).toMatchObject({ category: "plumber", sort: "name" });
  });
  it("public: takes the first of repeated params and caps the search text", () => {
    const r = parsePublicServiceQuery({ q: ["a".repeat(200), "b"], category: ["plumber", "other"] });
    expect(r.q).toHaveLength(50);
    expect(r.category).toBe("plumber");
  });
  it("admin: validates status and category", () => {
    expect(parseAdminServiceQuery({ status: "weird", category: "nope" })).toMatchObject({ status: "all", category: undefined });
    expect(parseAdminServiceQuery({ status: "draft", category: "painter" })).toMatchObject({ status: "draft", category: "painter" });
  });
});

describe("query builders", () => {
  const v = new Types.ObjectId().toString();
  it("public filter always has the village and published status", () => {
    const f = buildPublicServiceFilter(v, {});
    expect(String(f.villageId)).toBe(v);
    expect(f.status).toBe("published");
  });
  it("public filter cannot be widened by the search text", () => {
    const f = buildPublicServiceFilter(v, { q: '.*|{"$ne":1}' });
    expect(f.status).toBe("published");
    const rx = (f.$or as { providerName: RegExp }[])[0].providerName;
    expect(rx.test("anything")).toBe(false);
  });
  it("search also looks inside the service areas", () => {
    const f = buildPublicServiceFilter(v, { q: "जेऊर" });
    expect((f.$or as Record<string, unknown>[]).some((c) => "serviceAreas" in c)).toBe(true);
  });
  it("admin filter hides archived under 'all' and respects explicit status", () => {
    expect(buildAdminServiceFilter(v, { status: "all" }).status).toEqual({ $ne: "archived" });
    expect(buildAdminServiceFilter(v, { status: "archived" }).status).toBe("archived");
  });
  it("sorts newest first by default, or by name", () => {
    expect(Object.keys(serviceSortSpec("newest"))).toEqual(["createdAt", "_id"]);
    expect(serviceSortSpec("name")).toMatchObject({ providerName: 1 });
  });
});
