import "server-only";
import { cookies } from "next/headers";
import { SESSION_ABSOLUTE_MS, SESSION_COOKIE } from "./token";
import { createSessionRecord, revokeSessionByToken } from "./sessions";

/** Create the database session and set the cookie. */
export async function startSession(userId: string, meta: { ip?: string; userAgent?: string } = {}) {
  const { token } = await createSessionRecord(userId, meta);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_ABSOLUTE_MS / 1000,
  });
}

/** Delete the database session (so a stolen cookie stops working) and clear the cookie. */
export async function endSession() {
  const jar = await cookies();
  await revokeSessionByToken(jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
}
