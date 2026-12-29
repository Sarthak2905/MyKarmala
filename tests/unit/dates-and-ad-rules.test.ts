import { describe, expect, it } from "vitest";
import { canChangeAdStatus, checkCanActivate, derivePaymentStatus, effectiveAdStatus, remainingAmount } from "@/lib/ad-rules";
import { daysBetween, isRealDate, istDate, istDateTime, toDateInput, toDateTimeInput } from "@/lib/dates";

describe("isRealDate", () => {
  it.each(["2026-12-23", "2028-02-29", "2000-01-01", "2100-12-31"])("accepts %s", (v) => expect(isRealDate(v)).toBe(true));
  it.each(["2026-02-30", "2027-02-29", "2026-13-01", "2026-00-10", "2026-1-5", "26-01-01", "", "2026-12-23T10:00", " 2026-12-23", "1999-12-31", "2101-01-01", "abcd-ef-gh"])("rejects %s", (v) => expect(isRealDate(v)).toBe(false));
});

describe("IST conversion", () => {
  it("start of day in IST is 18:30 UTC the day before", () => expect(istDate("2026-12-24", "start")?.toISOString()).toBe("2026-12-23T18:30:00.000Z"));
  it("end of day in IST is 18:29:59.999 UTC the same day", () => expect(istDate("2026-12-24", "end")?.toISOString()).toBe("2026-12-24T18:29:59.999Z"));
  it("returns null for an impossible date", () => expect(istDate("2026-02-30", "start")).toBeNull());
  it("parses datetime-local as IST", () => expect(istDateTime("2026-12-24T09:30")?.toISOString()).toBe("2026-12-24T04:00:00.000Z"));
  it.each(["2026-12-24T24:00", "2026-12-24T09:60", "2026-12-24 09:30", "2026-12-24", "2026-02-30T10:00", ""])("rejects datetime %s", (v) => expect(istDateTime(v)).toBeNull());
  it("round-trips through the form inputs, including across the UTC day boundary", () => {
    const d = istDateTime("2026-12-24T00:15")!;
    expect(d.toISOString()).toBe("2026-12-23T18:45:00.000Z");
    expect(toDateTimeInput(d)).toBe("2026-12-24T00:15");
    expect(toDateInput(d)).toBe("2026-12-24");
  });
  it("counts whole days", () => expect(daysBetween(new Date("2026-01-01T00:00:00Z"), new Date("2026-01-11T12:00:00Z"))).toBe(10));
});

describe("derivePaymentStatus / remainingAmount", () => {
  it.each([
    [1000, 0, "unpaid"], [1000, 1, "partial"], [1000, 999, "partial"], [1000, 1000, "paid"], [1000, 1500, "paid"], [0, 0, "paid"],
  ] as const)("amount %i paid %i is %s", (amount, paid, expected) => expect(derivePaymentStatus(amount, paid)).toBe(expected));
  it("remaining never goes below zero", () => {
    expect(remainingAmount(1000, 400)).toBe(600);
    expect(remainingAmount(1000, 1000)).toBe(0);
    expect(remainingAmount(1000, 1200)).toBe(0);
  });
});

describe("effectiveAdStatus", () => {
  const now = new Date("2026-12-23T10:00:00Z");
  const past = new Date("2026-12-22T00:00:00Z");
  const future = new Date("2026-12-30T00:00:00Z");
  it("active and paused ads past their end date are expired", () => {
    expect(effectiveAdStatus("active", past, now)).toBe("expired");
    expect(effectiveAdStatus("paused", past, now)).toBe("expired");
  });
  it("an ad ending exactly now is still running", () => expect(effectiveAdStatus("active", now, now)).toBe("active"));
  it("future ads keep their status", () => {
    expect(effectiveAdStatus("active", future, now)).toBe("active");
    expect(effectiveAdStatus("paused", future, now)).toBe("paused");
  });
  it("a draft never turns into expired, even with a past end date", () => expect(effectiveAdStatus("draft", past, now)).toBe("draft"));
  it("accepts ISO strings", () => expect(effectiveAdStatus("active", past.toISOString(), now)).toBe("expired"));
});

describe("canChangeAdStatus", () => {
  it.each([["draft", "active"], ["active", "paused"], ["active", "draft"], ["paused", "active"], ["paused", "draft"], ["expired", "draft"]] as const)("%s -> %s allowed", (a, b) => expect(canChangeAdStatus(a, b)).toBe(true));
  it.each([["draft", "paused"], ["draft", "expired"], ["active", "active"], ["active", "expired"], ["expired", "active"], ["expired", "paused"], ["paused", "expired"]] as const)("%s -> %s refused", (a, b) => expect(canChangeAdStatus(a, b)).toBe(false));
});

describe("checkCanActivate", () => {
  const now = new Date("2026-12-23T10:00:00Z");
  it("needs a banner", () => expect(checkCanActivate({ imageCount: 0, endDate: "2027-01-01T00:00:00Z" }, now)).toMatchObject({ ok: false }));
  it("needs an end date that has not passed", () => expect(checkCanActivate({ imageCount: 1, endDate: "2026-12-01T00:00:00Z" }, now)).toMatchObject({ ok: false }));
  it("passes with a banner and a future end", () => expect(checkCanActivate({ imageCount: 1, endDate: "2027-01-01T00:00:00Z" }, now)).toEqual({ ok: true }));
});
