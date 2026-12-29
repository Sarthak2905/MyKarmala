import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy, config } from "@/proxy";
import { SESSION_COOKIE, generateToken } from "@/lib/auth/token";

const req = (path: string, cookie?: string) => new NextRequest(`http://localhost:3000${path}`, { headers: cookie ? { cookie: `${SESSION_COOKIE}=${cookie}` } : {} });

describe("proxy (first gate for /admin)", () => {
  it.each(["/admin", "/admin/dashboard", "/admin/users", "/admin/businesses/new"])("redirects %s to login without a cookie", (path) => {
    const res = proxy(req(path));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/admin/login");
  });
  it.each(["garbage", "short", "a".repeat(44), "<script>"])("redirects a malformed cookie %j", (c) => {
    expect(proxy(req("/admin/dashboard", c)).status).toBe(307);
  });
  it("lets a well-formed cookie through to the page (the page then checks the real session)", () => {
    const res = proxy(req("/admin/dashboard", generateToken()));
    expect(res.headers.get("location")).toBeNull();
  });
  it.each(["/admin/login", "/admin/reset-password"])("keeps %s open", (path) => {
    expect(proxy(req(path)).headers.get("location")).toBeNull();
  });
  it("marks admin responses as not cacheable", () => {
    expect(proxy(req("/admin/login")).headers.get("cache-control")).toBe("no-store");
    expect(proxy(req("/admin/dashboard", generateToken())).headers.get("cache-control")).toBe("no-store");
  });
  it("only runs on admin paths", () => expect(config.matcher).toEqual(["/admin/:path*"]));
});
