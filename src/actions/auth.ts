"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { loginSchema, resetPasswordSchema } from "@/lib/validations/auth";
import { markLoggedIn, verifyCredentials } from "@/lib/auth/users";
import { endSession, startSession } from "@/lib/auth/session";
import { checkLimits, consumeLimit, loginLimitKeys, recordFailures, resetLimits } from "@/lib/auth/rate-limit";
import { getClientIp } from "@/lib/auth/client-ip";
import { logActivity } from "@/lib/auth/audit";
import { getCurrentUser } from "@/lib/auth/dal";
import { resetPasswordWithToken } from "@/lib/auth/password-reset";

export type LoginState = { error?: string } | undefined;
export type ResetState = { error?: string; success?: boolean } | undefined;

const GENERIC_ERROR = "Something went wrong. Please try again.";

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: "Enter a valid email and password." };
  const { email, password } = parsed.data;

  const h = await headers();
  const ip = getClientIp(h);
  const keys = loginLimitKeys(ip, email);

  try {
    const limit = await checkLimits(keys);
    if (limit.blocked) {
      await logActivity({ action: "auth.login_blocked", summary: "Login blocked by rate limit", ip });
      return { error: `Too many failed attempts. Try again in ${limit.retryAfterMin} minute(s).` };
    }

    const user = await verifyCredentials(email, password);
    if (!user) {
      await recordFailures(keys);
      await logActivity({ action: "auth.login_failed", summary: "Failed login attempt", ip });
      return { error: "Invalid email or password." }; // same message for every kind of failure
    }

    await resetLimits([keys[1]]); // only the email+ip counter, so a lucky login does not erase an attack in progress
    await startSession(user.id, { ip, userAgent: h.get("user-agent") ?? undefined });
    await markLoggedIn(user.id);
    await logActivity({ action: "auth.login", actor: user, villageId: user.villageId, summary: "Signed in", ip });
  } catch (error) {
    console.error("Login error:", error instanceof Error ? error.name : "unknown");
    return { error: GENERIC_ERROR };
  }
  redirect("/admin/dashboard"); // outside try/catch: redirect works by throwing
}

export async function logoutAction() {
  const user = await getCurrentUser();
  await endSession();
  if (user) await logActivity({ action: "auth.logout", actor: user, villageId: user.villageId, summary: "Signed out" });
  redirect("/admin/login");
}

export async function resetPasswordAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.path[0] === "token" ? "This link is not valid." : (first?.message ?? "Check the form and try again.") };
  }

  const ip = getClientIp(await headers());
  try {
    if (!(await consumeLimit(`reset:${ip}`, 10))) return { error: "Too many attempts. Please try again later." };
    const result = await resetPasswordWithToken(parsed.data.token, parsed.data.password);
    if (!result.ok) {
      return { error: result.reason === "weak_password" ? "Choose a stronger password." : "This link is invalid or has expired. Ask your administrator for a new one." };
    }
    await logActivity({ action: "auth.password_reset", entityType: "User", entityId: result.userId, summary: "Password set from a one-time link", ip });
    return { success: true };
  } catch (error) {
    console.error("Reset error:", error instanceof Error ? error.name : "unknown");
    return { error: GENERIC_ERROR };
  }
}
