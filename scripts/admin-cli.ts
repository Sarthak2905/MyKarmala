// Usage:
//   npm run admin:create -- --email you@example.com --name "Your Name"
//   npm run admin:reset-link -- --email you@example.com
// Windows PowerShell: if the flags are ignored, use environment variables instead:
//   $env:ADMIN_EMAIL="you@example.com"; $env:ADMIN_NAME="Your Name"; npm run admin:create
// Prints a one-time link. Open it in the browser to choose a password. No password is ever typed here.
import { connectDB, disconnectDB } from "../src/lib/db/connect";
import { getEnv } from "../src/lib/env";
import { User } from "../src/models";
import { DuplicateEmailError, createUserRecord } from "../src/lib/auth/users";
import { createPasswordResetToken } from "../src/lib/auth/password-reset";
import { logActivity } from "../src/lib/auth/audit";
import { loginSchema } from "../src/lib/validations/auth";

/**
 * Reads --email / --name, or the ADMIN_EMAIL / ADMIN_NAME environment variables, or a plain positional value.
 * The fallbacks exist because Windows PowerShell + npm can swallow `--email` style flags.
 */
function arg(name: string, position: number): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i > -1) return process.argv[i + 1];
  const fromEnv = process.env[`ADMIN_${name.toUpperCase()}`]?.trim();
  if (fromEnv) return fromEnv;
  const positional = process.argv[position];
  return positional && !positional.startsWith("--") ? positional : undefined;
}

function link(token: string) {
  const base = (getEnv().NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}/admin/reset-password?token=${token}`;
}

async function main() {
  const command = process.argv[2];
  const email = loginSchema.shape.email.parse(arg("email", 3) ?? "");
  getEnv();
  await connectDB();

  if (command === "create-super-admin") {
    const name = arg("name", 4)?.trim();
    if (!name) throw new Error('Missing --name "Full Name"');
    if (await User.exists({ role: "super_admin" })) {
      throw new Error("A Super Admin already exists. Use `npm run admin:reset-link -- --email ...` if someone is locked out.");
    }
    const user = await createUserRecord({ name, email, role: "super_admin", villageId: null });
    const { token, expiresAt } = await createPasswordResetToken(user.id, 24 * 60);
    await logActivity({ action: "auth.super_admin_created", entityType: "User", entityId: user.id, summary: "Super Admin created from the command line" });
    console.log(`Super Admin created: ${user.email}\n\nOpen this link to set the password (valid until ${expiresAt.toLocaleString()}, works once):\n${link(token)}\n`);
  } else if (command === "reset-link") {
    const user = await User.findOne({ email });
    // Same output either way would hide typos, so this command (run by a person with server access) says what happened.
    if (!user) throw new Error("No user with that email.");
    const { token, expiresAt } = await createPasswordResetToken(String(user._id));
    await logActivity({ action: "auth.reset_link_created", entityType: "User", entityId: String(user._id), summary: "Reset link created from the command line" });
    console.log(`Reset link for ${user.email} (valid until ${expiresAt.toLocaleString()}, works once):\n${link(token)}\n`);
  } else {
    throw new Error("Commands: create-super-admin | reset-link");
  }
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err instanceof DuplicateEmailError ? err.message : err instanceof Error ? err.message : err);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
