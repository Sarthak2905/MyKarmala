import "server-only";
import { createHash } from "node:crypto";
import { connectDB } from "@/lib/db/connect";
import { RateLimit } from "@/models";

/**
 * Failed-login counters stored in MongoDB, so every server instance sees the same numbers.
 * Three counters per attempt:
 *  - ip:        many failures from one address (password spraying)
 *  - email+ip:  guessing one account from one address (the strict limit, 5 tries)
 *  - email:     a high ceiling for distributed guessing. It is high on purpose so a stranger cannot lock the real admin out with a few bad tries.
 */
export const WINDOW_MS = 15 * 60 * 1000;
export const LIMITS = { ip: 20, emailIp: 5, email: 50 } as const;

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export type LimitKey = { key: string; max: number };

export function loginLimitKeys(ip: string, email: string): LimitKey[] {
  return [
    { key: `ip:${ip}`, max: LIMITS.ip },
    { key: `email-ip:${email}|${ip}`, max: LIMITS.emailIp },
    { key: `email:${email}`, max: LIMITS.email },
  ];
}

export async function checkLimits(keys: LimitKey[]): Promise<{ blocked: boolean; retryAfterMin: number }> {
  await connectDB();
  const now = new Date();
  let retryAfterMs = 0;
  for (const { key, max } of keys) {
    const doc = await RateLimit.findOne({ keyHash: hash(key), resetAt: { $gt: now } });
    if (doc && doc.count >= max) retryAfterMs = Math.max(retryAfterMs, doc.resetAt.getTime() - now.getTime());
  }
  return { blocked: retryAfterMs > 0, retryAfterMin: Math.max(1, Math.ceil(retryAfterMs / 60000)) };
}

/** Count one failure on each key. Atomic upsert, so parallel attempts cannot slip past the limit. */
export async function recordFailures(keys: LimitKey[]): Promise<void> {
  await connectDB();
  for (const { key } of keys) {
    const keyHash = hash(key);
    const now = new Date();
    await RateLimit.deleteOne({ keyHash, resetAt: { $lte: now } }); // drop an expired window before counting
    const update = { $inc: { count: 1 }, $setOnInsert: { resetAt: new Date(now.getTime() + WINDOW_MS) } };
    try {
      await RateLimit.findOneAndUpdate({ keyHash }, update, { upsert: true });
    } catch (error) {
      // Two requests inserted the same new key at once. The second one simply increments.
      if ((error as { code?: number }).code !== 11000) throw error;
      await RateLimit.findOneAndUpdate({ keyHash }, update, { upsert: true });
    }
  }
}

export async function resetLimits(keys: LimitKey[]): Promise<void> {
  await connectDB();
  for (const { key } of keys) await RateLimit.deleteOne({ keyHash: hash(key) });
}

/** Generic limiter for other actions (for example password reset). Returns true if the call is allowed. Counts every call. */
export async function consumeLimit(key: string, max: number): Promise<boolean> {
  const keys = [{ key, max }];
  const { blocked } = await checkLimits(keys);
  if (blocked) return false;
  await recordFailures(keys);
  return true;
}
