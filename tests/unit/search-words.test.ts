import { describe, expect, it } from "vitest";
import { alternativesFor } from "@/lib/search-words";
import { matchesSearch, searchRegex } from "@/lib/search";

describe("English-letter search", () => {
  it("finds Marathi listings from an English word", () => {
    expect(searchRegex("tractor").test("Swaraj ट्रॅक्टर विकणे आहे")).toBe(true);
    expect(searchRegex("Tractor").test("महिंद्रा ट्रॅक्टर")).toBe(true);
    expect(searchRegex("tractors").test("ट्रॅक्टर")).toBe(true);
  });
  it("understands Marathi written in English letters", () => {
    expect(matchesSearch("शेत विकणे आहे", "shet")).toBe(true);
    expect(matchesSearch("शुभम झेरॉक्स अँड जनरल स्टोअर्स", "xerox")).toBe(true);
    expect(matchesSearch("करमाळा बस स्थानक", "karmala")).toBe(true);
  });
  it("matches each word of a phrase, in English or Marathi, in one go", () => {
    const rx = searchRegex("karmala dukan");
    expect(rx.test("करमाळा दुकान")).toBe(true);
    expect(rx.test("करमाळा घर")).toBe(false);
  });
  it("still finds exactly what was typed, and the other way round", () => {
    expect(searchRegex("Swaraj").test("Swaraj 744")).toBe(true);
    expect(searchRegex("ट्रॅक्टर").test("Swaraj tractor for sale")).toBe(true);
    expect(searchRegex("xyzabc").test("ट्रॅक्टर")).toBe(false);
  });
  it("treats special characters literally and never breaks on them", () => {
    expect(() => searchRegex("a(b[c+d")).not.toThrow();
    expect(searchRegex("5.5").test("55")).toBe(false);
    expect(searchRegex("tractor (new)").test("ट्रॅक्टर (नवीन)")).toBe(false);
  });
  it("gives no alternatives for an unknown word", () => {
    expect(alternativesFor("zzz")).toEqual([]);
  });
});