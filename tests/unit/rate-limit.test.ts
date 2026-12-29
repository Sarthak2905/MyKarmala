import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeModels, resetFakeDb } from "../setup/fake-models";

vi.mock("@/lib/db/connect", () => ({ connectDB: vi.fn(async () => undefined) }));
vi.mock("@/models", async () => (await import("../setup/fake-models")).fakeModels);

const { LIMITS, WINDOW_MS, checkLimits, consumeLimit, loginLimitKeys, recordFailures, resetLimits } = await import("@/lib/auth/rate-limit");

beforeEach(() => {
  resetFakeDb();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
});
afterEach(() => vi.useRealTimers());

const fail = async (ip: string, email: string, times: number) => {
  const keys = loginLimitKeys(ip, email);
  for (let i = 0; i < times; i++) await recordFailures(keys);
  return keys;
};

describe("login rate limiting", () => {
  it("allows attempts below the limit", async () => {
    const keys = await fail("1.1.1.1", "a@x.com", LIMITS.emailIp - 1);
    expect((await checkLimits(keys)).blocked).toBe(false);
  });
  it("blocks the account from that address after 5 failures", async () => {
    const keys = await fail("1.1.1.1", "a@x.com", LIMITS.emailIp);
    const res = await checkLimits(keys);
    expect(res.blocked).toBe(true);
    expect(res.retryAfterMin).toBe(15);
  });
  it("reports the remaining wait as time passes", async () => {
    const keys = await fail("1.1.1.1", "a@x.com", 5);
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    expect((await checkLimits(keys)).retryAfterMin).toBe(5);
  });
  it("unblocks once the window has passed and starts counting afresh", async () => {
    const keys = await fail("1.1.1.1", "a@x.com", 5);
    vi.setSystemTime(Date.now() + WINDOW_MS + 1000);
    expect((await checkLimits(keys)).blocked).toBe(false);
    await recordFailures(keys);
    expect((await checkLimits(keys)).blocked).toBe(false); // 1 failure, not 6
    expect(fakeModels.RateLimit.docs.every((d) => d.count === 1)).toBe(true);
  });
  it("one address cannot lock the real admin out from another address", async () => {
    await fail("6.6.6.6", "admin@x.com", 5); // attacker
    const real = loginLimitKeys("9.9.9.9", "admin@x.com"); // the real admin, different IP
    expect((await checkLimits(real)).blocked).toBe(false);
  });
  it("blocks one address that sprays many different accounts", async () => {
    for (let i = 0; i < LIMITS.ip; i++) await recordFailures(loginLimitKeys("6.6.6.6", `user${i}@x.com`));
    expect((await checkLimits(loginLimitKeys("6.6.6.6", "fresh@x.com"))).blocked).toBe(true);
  });
  it("blocks distributed guessing of one account at the high email ceiling", async () => {
    for (let i = 0; i < LIMITS.email; i++) await recordFailures(loginLimitKeys(`10.0.${Math.floor(i / 250)}.${i % 250}`, "admin@x.com"));
    expect((await checkLimits(loginLimitKeys("77.7.7.7", "admin@x.com"))).blocked).toBe(true);
  });
  it("a successful login clears only the email+ip counter", async () => {
    const keys = await fail("1.1.1.1", "a@x.com", 3);
    await resetLimits([keys[1]]);
    const rows = fakeModels.RateLimit.docs;
    expect(rows).toHaveLength(2); // ip and email counters remain
    expect(rows.every((d) => d.count === 3)).toBe(true);
  });
  it("stores only hashes, never emails or IPs", async () => {
    await fail("203.0.113.9", "private@person.com", 1);
    const dump = JSON.stringify(fakeModels.RateLimit.docs);
    expect(dump).not.toContain("private@person.com");
    expect(dump).not.toContain("203.0.113.9");
  });
  it("treats keys case-sensitively but callers lowercase emails first", async () => {
    expect(loginLimitKeys("1.1.1.1", "a@x.com")[1].key).toBe("email-ip:a@x.com|1.1.1.1");
  });
});

describe("consumeLimit", () => {
  it("allows up to max calls then refuses", async () => {
    const results = [];
    for (let i = 0; i < 5; i++) results.push(await consumeLimit("reset:1.1.1.1", 3));
    expect(results).toEqual([true, true, true, false, false]);
  });
  it("keys are independent", async () => {
    for (let i = 0; i < 3; i++) await consumeLimit("reset:1.1.1.1", 3);
    expect(await consumeLimit("reset:2.2.2.2", 3)).toBe(true);
  });
});
