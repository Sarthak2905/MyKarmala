import { describe, expect, it } from "vitest";
import { parseBusinessForm } from "@/lib/validations/business";
import { parseServiceForm } from "@/lib/validations/service";

const V = "a".repeat(24);
const k = (n: string, module = "businesses") => `${V}/${module}/${n.repeat(32)}`;
const ref = (n: string, module = "businesses") => ({ key: k(n, module), width: 800, height: 600 });

const biz = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [name, v] of Object.entries({ name: "दुकान", categoryId: "c".repeat(24), ...fields })) f.set(name, v);
  return f;
};
const svc = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [name, v] of Object.entries({ providerName: "राम", category: "plumber", ...fields })) f.set(name, v);
  return f;
};

describe.each([
  ["business", (images?: string) => parseBusinessForm(biz(images === undefined ? {} : { images })), "businesses"],
  ["service", (images?: string) => parseServiceForm(svc(images === undefined ? {} : { images })), "services"],
] as const)("%s form pictures", (_name, parse, module) => {
  it("a form without the pictures field leaves them out (meaning: do not change them)", () => {
    const r = parse();
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.images).toBeUndefined();
  });

  it("accepts the JSON the uploader writes, including an empty list", () => {
    const r = parse(JSON.stringify([ref("a", module), ref("b", module)]));
    expect(r.ok && r.data.images).toEqual([ref("a", module), ref("b", module)]);
    const empty = parse("[]");
    expect(empty.ok && empty.data.images).toEqual([]);
  });

  it("strips anything extra, such as a URL the browser added", () => {
    const r = parse(JSON.stringify([{ ...ref("a", module), url: "https://evil.example/x.jpg", publicId: "p" }]));
    expect(r.ok && r.data.images).toEqual([ref("a", module)]);
  });

  it("rejects broken JSON, the wrong shape and more than 10 pictures with a message on the pictures field", () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ ...ref("a", module), key: k(String(i % 10), module).replace(/.$/, String(i)) }));
    for (const bad of ["{not json", '"a string"', '{"key":"x"}', JSON.stringify(many)]) {
      const r = parse(bad);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.fieldErrors.images).toBeTruthy();
    }
  });

  it("rejects keys that are not picture keys (URLs, paths, wrong characters)", () => {
    for (const key of ["https://evil.example/x.jpg", "../../etc/passwd", `${V}/${module}/${"Z".repeat(32)}`, "javascript:alert(1)"]) {
      expect(parse(JSON.stringify([{ key, width: 800, height: 600 }])).ok, key).toBe(false);
    }
  });

  it("rejects impossible sizes", () => {
    for (const size of [{ width: 0, height: 600 }, { width: 800, height: -1 }, { width: 99999, height: 600 }, { width: "800", height: 600 }]) {
      expect(parse(JSON.stringify([{ key: k("a", module), ...size }])).ok).toBe(false);
    }
  });
});
