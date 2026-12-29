import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isWellFormedToken } from "@/lib/auth/token";

const OPEN_PATHS = new Set(["/admin/login", "/admin/reset-password"]);

/**
 * First, cheap gate for /admin/*: no well-formed session cookie, no page.
 * It does NOT prove the session is valid (that needs the database). Every admin page and server action
 * checks the real session and role on the server (see lib/auth/dal.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const open = OPEN_PATHS.has(pathname);
  if (!open && !isWellFormedToken(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store"); // private pages must never be cached by a CDN or browser
  return response;
}

export const config = { matcher: ["/admin/:path*"] };
