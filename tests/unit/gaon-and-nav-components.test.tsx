// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { BottomNav } from "@/components/public/bottom-nav";

let path = "/";
vi.mock("next/navigation", () => ({ usePathname: () => path }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(cleanup);

describe("GaonFilter", () => {
  it("links every gaon and 'all villages', marking the current one", () => {
    render(<GaonFilter current="jeur" hrefFor={(g) => (g ? `/x?gaon=${g}` : "/x")} />);
    expect(screen.getAllByRole("link", { name: "सर्व गावे" })[0]).toHaveAttribute("href", "/x");
    const jeur = screen.getAllByRole("link", { name: "जेऊर" })[0];
    expect(jeur).toHaveAttribute("href", "/x?gaon=jeur");
    expect(jeur).toHaveAttribute("aria-current", "true");
  });
});

describe("BottomNav", () => {
  it("has the raised post-an-ad button pointing to /advertise", () => {
    render(<BottomNav />);
    expect(screen.getByRole("link", { name: /जाहिरात टाका/ })).toHaveAttribute("href", "/advertise");
  });
  it("links home, buy-sell, reading corner and news", () => {
    path = "/";
    render(<BottomNav />);
    expect(screen.getByRole("link", { name: /मुखपृष्ठ/ })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: /विक्री साठी/ })).toHaveAttribute("href", "/market");
    expect(screen.getByRole("link", { name: /कट्टा/ })).toHaveAttribute("href", expect.stringContaining("/news?category="));
    expect(screen.getByRole("link", { name: /न्यूज/ })).toHaveAttribute("href", "/news");
  });
  it("marks the current page, and never marks the filtered reading-corner link", () => {
    path = "/news/some-story";
    render(<BottomNav />);
    expect(screen.getByRole("link", { name: /न्यूज/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /कट्टा/ })).not.toHaveAttribute("aria-current");
  });
  it("marks home only on the home page", () => {
    path = "/market";
    render(<BottomNav />);
    expect(screen.getByRole("link", { name: /मुखपृष्ठ/ })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: /विक्री साठी/ })).toHaveAttribute("aria-current", "page");
  });
});