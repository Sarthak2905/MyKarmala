import { z } from "zod";

const optionalString = z.string().trim().min(1).optional();

const baseSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z
    .string()
    .trim()
    .regex(/^mongodb(\+srv)?:\/\/.+/, "MONGODB_URI must start with mongodb:// or mongodb+srv://"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  NEXT_PUBLIC_SITE_URL: z.url().optional(),
  DEFAULT_VILLAGE_SLUG: z.string().trim().min(1).default("jeur"),
  // Cloudflare R2 image storage. Optional: without it the site works and shows sample pictures; uploads say storage is not set up.
  R2_ACCOUNT_ID: optionalString,
  R2_ACCESS_KEY_ID: optionalString,
  R2_SECRET_ACCESS_KEY: optionalString,
  R2_BUCKET: optionalString,
  R2_PUBLIC_BASE_URL: z.url().optional(),
});

export const envSchema = baseSchema.superRefine((env, ctx) => {
  const r2 = [env.R2_ACCOUNT_ID, env.R2_ACCESS_KEY_ID, env.R2_SECRET_ACCESS_KEY, env.R2_BUCKET, env.R2_PUBLIC_BASE_URL];
  const set = r2.filter(Boolean).length;
  if (set !== 0 && set !== r2.length) {
    ctx.addIssue({ code: "custom", path: ["R2_ACCOUNT_ID"], message: "Set all five R2_* variables or none of them" });
  }
  if (env.R2_PUBLIC_BASE_URL && URL.canParse(env.R2_PUBLIC_BASE_URL) && new URL(env.R2_PUBLIC_BASE_URL).protocol !== "https:") {
    ctx.addIssue({ code: "custom", path: ["R2_PUBLIC_BASE_URL"], message: "R2_PUBLIC_BASE_URL must be an https address" });
  }
  if (env.NODE_ENV === "production") {
    if (!env.NEXT_PUBLIC_SITE_URL) {
      ctx.addIssue({ code: "custom", path: ["NEXT_PUBLIC_SITE_URL"], message: "NEXT_PUBLIC_SITE_URL is required in production" });
    } else if (URL.canParse(env.NEXT_PUBLIC_SITE_URL)) {
      const url = new URL(env.NEXT_PUBLIC_SITE_URL);
      if (url.protocol !== "https:" || ["localhost", "127.0.0.1"].includes(url.hostname)) {
        ctx.addIssue({ code: "custom", path: ["NEXT_PUBLIC_SITE_URL"], message: "NEXT_PUBLIC_SITE_URL must be a public https URL in production" });
      }
    }
  }
});

export type Env = z.infer<typeof envSchema>;

export class EnvError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid environment configuration:\n- ${issues.join("\n- ")}`);
    this.name = "EnvError";
  }
}

/** Validate an env-like object. Pure, so it is easy to test. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  // Treat empty strings (as in a blank `.env` line) as "not set".
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ""));
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    throw new EnvError(result.error.issues.map((i) => `${i.path.join(".") || "env"}: ${i.message}`));
  }
  return result.data;
}

let cached: Env | undefined;

/** Validated process.env, parsed once on first use (not at import time, so `next build` does not need a database). */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

/** Test helper. */
export function resetEnvCache() {
  cached = undefined;
}
