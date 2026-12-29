import { describe, expect, it } from "vitest";
import { SESSION_ABSOLUTE_MS, SESSION_IDLE_MS, generateToken, hashToken, isWellFormedToken } from "@/lib/auth/token";
import { PASSWORD_MAX_BYTES, checkPasswordAgainstEmail, getDummyHash, hashPassword, hashUnusablePassword, passwordSchema, verifyPassword } from "@/lib/auth/password";
import { getClientIp } from "@/lib/auth/client-ip";
import { loginSchema, resetPasswordSchema } from "@/lib/validations/auth";

describe("tokens", () => {
  it("are 43 url-safe characters and unique", () => {
    const tokens = new Set(Array.from({ length: 200 }, generateToken));
    expect(tokens.size).toBe(200);
    for (const t of tokens) expect(isWellFormedToken(t)).toBe(true);
  });
  it("hash deterministically and never equal the token", () => {
    const t = generateToken();
    expect(hashToken(t)).toBe(hashToken(t));
    expect(hashToken(t)).not.toBe(t);
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
  });
  it.each([undefined, null, "", "short", "a".repeat(42), "a".repeat(44), `${"a".repeat(42)}!`, `${"a".repeat(42)} `, "../".repeat(15)])("rejects malformed token %j", (v) => {
    expect(isWellFormedToken(v as string | undefined)).toBe(false);
  });
  it("idle timeout is shorter than the absolute timeout", () => expect(SESSION_IDLE_MS).toBeLessThan(SESSION_ABSOLUTE_MS));
});

describe("passwords", () => {
  it("hashes with bcrypt, salts each hash, and verifies", async () => {
    const [a, b] = await Promise.all([hashPassword("correct horse battery"), hashPassword("correct horse battery")]);
    expect(a).toMatch(/^\$2[aby]\$/);
    expect(a).not.toBe(b);
    expect(a).not.toContain("correct horse");
    expect(await verifyPassword("correct horse battery", a)).toBe(true);
    expect(await verifyPassword("wrong", a)).toBe(false);
  });
  it("dummy hash is a real hash that matches nothing guessable", async () => {
    const dummy = await getDummyHash();
    expect(dummy).toMatch(/^\$2/);
    expect(await verifyPassword("password", dummy)).toBe(false);
    expect(await getDummyHash()).toBe(dummy);
  });
  it("unusable passwords differ every time", async () => expect(await hashUnusablePassword()).not.toBe(await hashUnusablePassword()));

  describe("policy", () => {
    it("accepts a good password", () => expect(passwordSchema.safeParse("correct horse battery").success).toBe(true));
    it("rejects fewer than 12 characters", () => expect(passwordSchema.safeParse("short-pw-1").success).toBe(false));
    it("rejects more than 72 bytes, which bcrypt would silently truncate", () => {
      const exactly72 = "abcdefghij".repeat(7) + "kl";
      expect(Buffer.byteLength(exactly72)).toBe(72);
      expect(passwordSchema.safeParse(exactly72).success).toBe(true);
      expect(passwordSchema.safeParse(exactly72 + "x").success).toBe(false);
      expect(passwordSchema.safeParse("é".repeat(37) + "abcde").success).toBe(false); // 79 bytes but only 42 characters
      expect(PASSWORD_MAX_BYTES).toBe(72);
    });
    it("rejects low-variety passwords", () => {
      expect(passwordSchema.safeParse("aaaaaaaaaaaaaaaa").success).toBe(false);
      expect(passwordSchema.safeParse("abababababababab").success).toBe(false);
    });
    it("rejects a password containing the email name", () => {
      expect(checkPasswordAgainstEmail("MyAdmin-2026-secure", "admin@example.com")).toMatch(/email/i);
      expect(checkPasswordAgainstEmail("totally unrelated words", "admin@example.com")).toBeNull();
      expect(checkPasswordAgainstEmail("abc-anything-here", "abc@example.com")).toBeNull(); // too short a name to matter
    });
  });
});

describe("getClientIp", () => {
  const h = (o: Record<string, string>) => ({ get: (k: string) => o[k.toLowerCase()] ?? null });
  it("prefers x-real-ip", () => expect(getClientIp(h({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" }))).toBe("203.0.113.7"));
  it("falls back to the first x-forwarded-for entry", () => expect(getClientIp(h({ "x-forwarded-for": "198.51.100.2, 10.0.0.1" }))).toBe("198.51.100.2"));
  it("accepts IPv6", () => expect(getClientIp(h({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1"));
  it.each(["not-an-ip", "999.1.1.1", "1.1.1.1; DROP", "<script>"])("ignores garbage %j", (v) => expect(getClientIp(h({ "x-real-ip": v }))).toBe("unknown"));
  it("returns unknown when there are no headers", () => expect(getClientIp(h({}))).toBe("unknown"));
});

describe("validation schemas", () => {
  it("login normalises the email", () => {
    expect(loginSchema.parse({ email: "  Admin@Example.COM ", password: "x" }).email).toBe("admin@example.com");
  });
  it.each([{ email: "nope", password: "x" }, { email: "a@b.co", password: "" }, { email: "a@b.co", password: "x".repeat(201) }, { email: "a@b.co" }])("login rejects %j", (v) => {
    expect(loginSchema.safeParse(v).success).toBe(false);
  });
  it("login rejects operator objects (NoSQL injection attempt)", () => {
    expect(loginSchema.safeParse({ email: { $ne: "" }, password: { $ne: "" } }).success).toBe(false);
  });
  const token = "a".repeat(43);
  it("reset requires matching passwords and a well-formed token", () => {
    expect(resetPasswordSchema.safeParse({ token, password: "correct horse battery", confirm: "correct horse battery" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ token, password: "correct horse battery", confirm: "different one here" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: "bad", password: "correct horse battery", confirm: "correct horse battery" }).success).toBe(false);
  });
});
