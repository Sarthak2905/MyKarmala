// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { BottomNav } from "@/components/public/bottom-nav";
import { navLinks } from "@/lib/site";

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
    expect(screen.getByRole("link", { name: /जाहिरात द्या/ })).toHaveAttribute("href", "/advertise");
  });
  it("marks the current page", () => {
    path = "/rentals/abc";
    render(<BottomNav />);
    expect(screen.getByRole("link", { name: /भाड्याने/ })).toHaveAttribute("aria-current", "page");
  });
  it("the 'more' sheet opens, lists every page and closes", () => {
    path = "/";
    render(<BottomNav />);
    fireEvent.click(screen.getByRole("button", { name: /आणखी/ }));
    const dialog = screen.getByRole("dialog");
    for (const l of navLinks) expect(dialog.querySelector(`a[href="${l.href}"]`)).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "बंद करा" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
