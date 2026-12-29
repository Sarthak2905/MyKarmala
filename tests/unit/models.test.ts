import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { Advertisement, Business, GoldRate, News, Rental, Service, User, Village } from "@/models";

const id = () => new mongoose.Types.ObjectId();
const errorPaths = async (doc: mongoose.Document) => {
  try {
    await doc.validate();
    return [] as string[];
  } catch (e) {
    return Object.keys((e as mongoose.Error.ValidationError).errors ?? {});
  }
};

describe("model validation (no database needed)", () => {
  it("Village requires name, slug, district and state", async () => {
    expect(await errorPaths(new Village({}))).toEqual(expect.arrayContaining(["name", "slug", "district", "state"]));
    expect(await errorPaths(new Village({ name: "जेऊर", slug: "jeur", district: "d", state: "s" }))).toEqual([]);
  });

  describe("Business", () => {
    const base = { villageId: id(), name: "दुकान", slug: "dukan", categoryId: id() };
    it("accepts a valid business and defaults to draft", async () => {
      const b = new Business(base);
      expect(await errorPaths(b)).toEqual([]);
      expect(b.status).toBe("draft");
      expect(b.isFeatured).toBe(false);
    });
    it("requires village scope", async () => expect(await errorPaths(new Business({ ...base, villageId: undefined }))).toContain("villageId"));
    it("rejects invalid slug, status, phone and non-https maps URL", async () => {
      const b = new Business({ ...base, slug: "Bad Slug!", status: "live", phone: "12", mapsUrl: "http://maps.example" });
      expect(await errorPaths(b)).toEqual(expect.arrayContaining(["slug", "status", "phone", "mapsUrl"]));
    });
    it("rejects javascript: URLs", async () => {
      expect(await errorPaths(new Business({ ...base, mapsUrl: "javascript:alert(1)" }))).toContain("mapsUrl");
    });
    it("accepts empty optional fields (the admin form sends empty strings)", async () => {
      expect(await errorPaths(new Business({ ...base, phone: "", whatsapp: "", mapsUrl: "" }))).toEqual([]);
    });
    it("accepts India-style phone formats", async () => {
      expect(await errorPaths(new Business({ ...base, phone: "+919876543210", whatsapp: "9876543210" }))).toEqual([]);
    });
    it("limits images to 10", async () => {
      const images = Array.from({ length: 11 }, (_, i) => ({ key: `${"a".repeat(24)}/businesses/${String(i).padStart(32, "0")}`, width: 800, height: 600 }));
      expect(await errorPaths(new Business({ ...base, images }))).toContain("images");
    });
    it("accepts a well-formed image key and rejects anything else", async () => {
      const key = `${"a".repeat(24)}/businesses/${"b".repeat(32)}`;
      expect(await errorPaths(new Business({ ...base, images: [{ key, width: 800, height: 600 }] }))).toEqual([]);
      for (const bad of ["https://example.com/x.jpg", "../../etc/passwd", `${"a".repeat(24)}/businesses/short`, `${"a".repeat(24)}/Businesses/${"b".repeat(32)}`]) {
        const paths = await errorPaths(new Business({ ...base, images: [{ key: bad, width: 800, height: 600 }] }));
        expect(paths.some((p) => p.startsWith("images")), bad).toBe(true);
      }
    });
    it("requires picture dimensions", async () => {
      const key = `${"a".repeat(24)}/businesses/${"b".repeat(32)}`;
      expect((await errorPaths(new Business({ ...base, images: [{ key }] }))).some((p) => p.startsWith("images"))).toBe(true);
    });
  });

  it("Service only accepts known categories", async () => {
    const base = { villageId: id(), providerName: "p", slug: "p" };
    expect(await errorPaths(new Service({ ...base, category: "plumber" }))).toEqual([]);
    expect(await errorPaths(new Service({ ...base, category: "hacker" }))).toContain("category");
  });

  it("News requires title, slug and category", async () => {
    expect(await errorPaths(new News({ villageId: id() }))).toEqual(expect.arrayContaining(["title", "slug", "category"]));
  });

  describe("Rental", () => {
    const base = { villageId: id(), title: "घर", slug: "ghar", type: "house", amount: 5000 };
    it("defaults to available + month + draft", async () => {
      const r = new Rental(base);
      expect(await errorPaths(r)).toEqual([]);
      expect([r.availability, r.unit, r.status]).toEqual(["available", "month", "draft"]);
    });
    it("rejects negative amounts and unknown types", async () => {
      expect(await errorPaths(new Rental({ ...base, amount: -1, type: "castle" }))).toEqual(expect.arrayContaining(["amount", "type"]));
    });
  });

  describe("Advertisement", () => {
    const base = { villageId: id(), advertiserName: "a", placement: "homepage_banner", startDate: new Date("2026-01-10"), endDate: new Date("2026-02-10"), amount: 1000 };
    it("accepts a valid ad with unpaid/draft defaults", async () => {
      const ad = new Advertisement(base);
      expect(await errorPaths(ad)).toEqual([]);
      expect([ad.paymentStatus, ad.status]).toEqual(["unpaid", "draft"]);
    });
    it("rejects an end date before the start date", async () => {
      expect(await errorPaths(new Advertisement({ ...base, endDate: new Date("2026-01-01") }))).toContain("endDate");
    });
    it("rejects unknown placement and payment status", async () => {
      expect(await errorPaths(new Advertisement({ ...base, placement: "everywhere", paymentStatus: "maybe" }))).toEqual(expect.arrayContaining(["placement", "paymentStatus"]));
    });
    it("rejects zero or negative payment entries", async () => {
      const ad = new Advertisement({ ...base, payments: [{ amount: 0 }] });
      expect((await errorPaths(ad)).some((p) => p.startsWith("payments"))).toBe(true);
    });
  });

  it("GoldRate requires positive rates", async () => {
    expect(await errorPaths(new GoldRate({ villageId: id(), gold24: 0, gold22: -5 }))).toEqual(expect.arrayContaining(["gold24", "gold22", "silverPerKg"]));
    expect(await errorPaths(new GoldRate({ villageId: id(), gold24: 1, gold22: 1, silverPerKg: 1 }))).toEqual([]);
  });

  describe("User", () => {
    const base = { name: "n", email: "A@Example.com", passwordHash: "hash", role: "editor" };
    it("lowercases email and defaults to active", async () => {
      const u = new User(base);
      expect(await errorPaths(u)).toEqual([]);
      expect(u.email).toBe("a@example.com");
      expect(u.isActive).toBe(true);
    });
    it("rejects unknown roles and permissions", async () => {
      expect(await errorPaths(new User({ ...base, role: "root" }))).toContain("role");
      expect((await errorPaths(new User({ ...base, extraPermissions: ["everything:manage"] }))).length).toBeGreaterThan(0);
    });
    it("hides passwordHash from queries by default", async () => {
      expect(User.schema.path("passwordHash").options.select).toBe(false);
    });
  });
});

describe("index declarations", () => {
  const hasIndex = (model: { schema: mongoose.Schema }, keys: Record<string, unknown>, unique = false) =>
    model.schema.indexes().some(([k, o]) => JSON.stringify(k) === JSON.stringify(keys) && (!unique || o?.unique === true));

  it("village slug is unique", async () => expect(model_field_unique(Village, "slug")).toBe(true));
  it("slugs are unique per village for every public collection", async () => {
    for (const m of [Business, Service, News, Rental]) expect(hasIndex(m, { villageId: 1, slug: 1 }, true), m.modelName).toBe(true);
  });
  it("user email is unique", async () => expect(model_field_unique(User, "email")).toBe(true));
});

function model_field_unique(model: { schema: mongoose.Schema }, path: string) {
  return model.schema.path(path).options.unique === true;
}
