// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { FilterChips, type FilterChip } from "@/components/shared/filter-chips";

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(cleanup);

const items = (n: number, active = -1): FilterChip[] => Array.from({ length: n }, (_, i) => ({ key: `k${i}`, label: `Item ${i}`, href: `/x?c=${i}`, active: i === active }));
const all: FilterChip = { key: "all", label: "सर्व", href: "/x", active: false };

describe("FilterChips", () => {
  it("shows every option on wide screens", () => {
    render(<FilterChips label="प्रकार" all={all} items={items(9)} />);
    const nav = screen.getByRole("navigation", { name: "प्रकार" });
    for (let i = 0; i < 9; i++) expect(within(nav).getAllByRole("link", { name: `Item ${i}` }).length).toBeGreaterThan(0);
  });
  it("on phones shows the first few plus a button for the rest", () => {
    const { container } = render(<FilterChips label="प्रकार" all={all} items={items(9)} preview={4} />);
    const row = container.querySelector("div.sm\\:hidden > ul") as HTMLElement;
    expect(within(row).getAllByRole("link").map((a) => a.textContent)).toEqual(["सर्व", "Item 0", "Item 1", "Item 2", "Item 3"]);
    expect(screen.getByText(/आणखी 5 प्रकार/)).toBeInTheDocument();
  });
  it("keeps the chosen option visible in the phone row even if it is far down the list", () => {
    const { container } = render(<FilterChips label="प्रकार" all={all} items={items(9, 7)} preview={4} />);
    const row = container.querySelector("div.sm\\:hidden > ul") as HTMLElement;
    expect(within(row).getByRole("link", { name: "Item 7" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByText(/आणखी 4 प्रकार/)).toBeInTheDocument();
  });
  it("has no 'more' button when everything already fits", () => {
    render(<FilterChips label="प्रकार" all={all} items={items(3)} preview={4} />);
    expect(screen.queryByText(/आणखी/)).toBeNull();
  });
  it("marks only the active chip and links keep the filter in the address", () => {
    render(<FilterChips label="प्रकार" all={all} items={items(3, 1)} />);
    const active = screen.getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "true");
    expect(active.length).toBeGreaterThan(0);
    expect(active.every((a) => a.getAttribute("href") === "/x?c=1")).toBe(true);
  });
  it("works without an 'all' chip", () => {
    render(<FilterChips label="तपासणी" items={items(2)} />);
    expect(screen.queryByRole("link", { name: "सर्व" })).toBeNull();
  });
});
