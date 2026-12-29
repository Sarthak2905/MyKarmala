import { describe, expect, it } from "vitest";
import { buildPageMeta, parsePagination, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "@/lib/pagination";

describe("parsePagination", () => {
  it("uses defaults when nothing is given", () => {
    expect(parsePagination({})).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE, skip: 0, limit: DEFAULT_PAGE_SIZE });
  });
  it("parses numeric strings from the query string", () => {
    expect(parsePagination({ page: "3", pageSize: "10" })).toEqual({ page: 3, pageSize: 10, skip: 20, limit: 10 });
  });
  it.each([["abc"], ["-5"], ["0"], [""], [null], [undefined], [{}], [["2"]], ["NaN"], ["Infinity"]])("falls back safely for page=%j", (bad) => {
    expect(parsePagination({ page: bad }).page).toBe(1);
  });
  it("floors decimals", () => {
    expect(parsePagination({ page: "2.9" }).page).toBe(2);
  });
  it("caps page size to protect the database", () => {
    expect(parsePagination({ pageSize: "100000" }).pageSize).toBe(MAX_PAGE_SIZE);
    expect(parsePagination({ pageSize: "5" }, { maxPageSize: 3 }).pageSize).toBe(3);
  });
  it("caps the page number so skip cannot overflow", () => {
    expect(parsePagination({ page: "99999999999" }).page).toBe(10000);
  });
});

describe("buildPageMeta", () => {
  it("computes totals and navigation flags", () => {
    expect(buildPageMeta(25, 2, 10)).toEqual({ total: 25, page: 2, pageSize: 10, totalPages: 3, hasNext: true, hasPrev: true });
  });
  it("reports one empty page when there are no results", () => {
    expect(buildPageMeta(0, 1, 10)).toEqual({ total: 0, page: 1, pageSize: 10, totalPages: 1, hasNext: false, hasPrev: false });
  });
  it("marks the last page", () => {
    expect(buildPageMeta(20, 2, 10).hasNext).toBe(false);
  });
});
