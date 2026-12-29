import { vi } from "vitest";

/** A cookie jar + header bag that the mocked next/headers reads. Tests set `mockRequest` before calling an action. */
export const mockRequest = { headers: {} as Record<string, string>, cookies: new Map<string, string>(), setCookies: [] as { name: string; value: string; options: Record<string, unknown> }[] };

export function resetMockRequest() {
  mockRequest.headers = { "x-real-ip": "203.0.113.5", "user-agent": "vitest" };
  mockRequest.cookies = new Map();
  mockRequest.setCookies = [];
}

export class RedirectError extends Error {
  constructor(public readonly url: string) {
    super(`NEXT_REDIRECT:${url}`);
  }
}

export const nextHeadersMock = () => ({
  headers: async () => ({ get: (k: string) => mockRequest.headers[k.toLowerCase()] ?? null }),
  cookies: async () => ({
    get: (name: string) => (mockRequest.cookies.has(name) ? { name, value: mockRequest.cookies.get(name) } : undefined),
    set: (name: string, value: string, options: Record<string, unknown>) => {
      mockRequest.cookies.set(name, value);
      mockRequest.setCookies.push({ name, value, options });
    },
    delete: (name: string) => void mockRequest.cookies.delete(name),
  }),
});

export const nextNavigationMock = () => ({
  redirect: vi.fn((url: string) => {
    throw new RedirectError(url);
  }),
});

export async function expectRedirect(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof RedirectError) return e.url;
    throw e;
  }
  throw new Error("Expected a redirect, but none happened");
}
