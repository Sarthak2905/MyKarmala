import { describe, expect, it } from "vitest";
import { IMAGE_KEY_PATTERN, imageRefsSchema, imagesFromForm, imageFolderPrefix, isImageKeyFor, isImageModule, mediaUrl, sameImageKeys, variantKey } from "@/lib/images";

const V = "a".repeat(24);
const key = (module = "businesses", village = V, id = "b".repeat(32)) => `${village}/${module}/${id}`;

describe("image keys", () => {
  it("accepts only <24 hex>/<module>/<32 hex>", () => {
    expect(IMAGE_KEY_PATTERN.test(key())).toBe(true);
    for (const bad of ["", "x", `${V}/businesses/${"b".repeat(31)}`, `${V}/Businesses/${"b".repeat(32)}`, `${V}/businesses/${"b".repeat(32)}/lg.webp`, `../${key()}`, `${key()}\n`, `https://evil.example/${key()}`]) {
      expect(IMAGE_KEY_PATTERN.test(bad), bad).toBe(false);
    }
  });
  it("a key belongs to exactly one village and module", () => {
    expect(isImageKeyFor(key(), V, "businesses")).toBe(true);
    expect(isImageKeyFor(key("services"), V, "businesses")).toBe(false);
    expect(isImageKeyFor(key("businesses", "c".repeat(24)), V, "businesses")).toBe(false);
    expect(isImageKeyFor("nonsense", V, "businesses")).toBe(false);
  });
  it("builds folder prefixes and variant file names", () => {
    expect(imageFolderPrefix(V, "services")).toBe(`${V}/services/`);
    expect(variantKey("k", "lg")).toBe("k/lg.webp");
    expect(variantKey("k", "sm")).toBe("k/sm.webp");
  });
  it("knows which modules may have uploads", () => {
    expect(isImageModule("businesses")).toBe(true);
    expect(isImageModule("services")).toBe(true);
    for (const bad of ["users", "../x", "", undefined, 3, null]) expect(isImageModule(bad)).toBe(false);
  });
});

describe("mediaUrl", () => {
  it("joins the base address and the variant file", () => {
    expect(mediaUrl("https://media.example.com", key(), "lg")).toBe(`https://media.example.com/${key()}/lg.webp`);
    expect(mediaUrl("https://media.example.com///", key(), "sm")).toBe(`https://media.example.com/${key()}/sm.webp`);
  });
  it("returns empty when there is no base or the key is malformed", () => {
    expect(mediaUrl("", key(), "lg")).toBe("");
    expect(mediaUrl("https://media.example.com", "../../secret", "lg")).toBe("");
  });
});

describe("imageRefsSchema", () => {
  const ref = { key: key(), width: 800, height: 600 };
  it("accepts good references and strips extra fields", () => {
    const r = imageRefsSchema.safeParse([{ ...ref, url: "https://evil.example/x.jpg", publicId: "x" }]);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data[0]).toEqual(ref);
  });
  it("rejects more than 10, bad keys and bad sizes", () => {
    expect(imageRefsSchema.safeParse(Array.from({ length: 11 }, (_, i) => ({ ...ref, key: key("businesses", V, String(i).padStart(32, "0")) }))).success).toBe(false);
    expect(imageRefsSchema.safeParse([{ ...ref, key: "https://x/y.jpg" }]).success).toBe(false);
    expect(imageRefsSchema.safeParse([{ ...ref, width: 0 }]).success).toBe(false);
    expect(imageRefsSchema.safeParse([{ ...ref, width: 1.5 }]).success).toBe(false);
    expect(imageRefsSchema.safeParse([{ ...ref, height: 99999 }]).success).toBe(false);
    expect(imageRefsSchema.safeParse("[]").success).toBe(false);
  });
});

describe("imagesFromForm", () => {
  it("missing field means 'leave the pictures alone'", () => {
    expect(imagesFromForm(null)).toBeUndefined();
    expect(imagesFromForm(new File(["x"], "a.txt"))).toBeUndefined();
  });
  it("parses JSON and marks broken JSON as invalid", () => {
    expect(imagesFromForm("[]")).toEqual([]);
    expect(imagesFromForm("{not json")).toBe("invalid");
    expect(imageRefsSchema.safeParse(imagesFromForm("{not json")).success).toBe(false);
  });
});

describe("sameImageKeys", () => {
  const a = { key: "a", width: 1, height: 1 };
  const b = { key: "b", width: 1, height: 1 };
  it("compares order and content of keys", () => {
    expect(sameImageKeys([a, b], [a, b])).toBe(true);
    expect(sameImageKeys([a, b], [b, a])).toBe(false);
    expect(sameImageKeys([a], [a, b])).toBe(false);
  });
});
