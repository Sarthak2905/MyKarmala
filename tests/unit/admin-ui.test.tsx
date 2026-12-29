// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { buildAlerts } from "@/lib/admin-alerts";
import type { VisibleStats } from "@/server/services/dashboard-service";

vi.mock("server-only", () => ({}));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

const { ModuleNotice, StatusActions, Badge } = await import("@/components/admin/ui");
const { LinkCard } = await import("@/components/admin/users/link-card");
const { PaymentForm } = await import("@/components/admin/ads/payment-form");
const { RateForm } = await import("@/components/admin/rates/rate-form");
const { Notifications } = await import("@/components/admin/notifications");
const { NewsForm } = await import("@/components/admin/news/news-form");

afterEach(cleanup);

const counts = (draft = 0) => ({ published: 1, draft, archived: 0, total: 1 + draft });
const stats = (over: Partial<VisibleStats> = {}): VisibleStats => ({ businesses: counts(), services: counts(), news: counts(), rentals: { ...counts(), available: 0 }, classifieds: { ...counts(), available: 0 }, health: counts(), ads: { active: 0, endingSoon: 0, paid: 0, unpaid: 0, unpaidAmount: 0 }, ...over });

describe("buildAlerts", () => {
  it("is empty when nothing needs attention or stats are missing", () => {
    expect(buildAlerts(stats())).toEqual([]);
    expect(buildAlerts(null)).toEqual([]);
  });
  it("reports ads ending soon, money due and drafts, with singular and plural wording", () => {
    const a = buildAlerts(stats({ ads: { active: 2, endingSoon: 1, paid: 0, unpaid: 3, unpaidAmount: 5000 }, news: counts(2) }));
    expect(a.map((x) => x.text)).toEqual(["1 advertisement ends within 7 days", expect.stringContaining("3 advertisements"), "2 drafts in news"]);
    expect(a[1].text).toContain("5,000");
    expect(buildAlerts(stats({ news: counts(1) }))[0].text).toBe("1 draft in news");
  });
  it("never leaks a section the viewer cannot see (null sections produce nothing)", () => {
    expect(buildAlerts(stats({ ads: null, businesses: null, services: null, rentals: null, news: counts(4) })).map((x) => x.id)).toEqual(["draft-news"]);
  });
});

describe("Notifications bell", () => {
  it("shows a count and the alert links when opened", async () => {
    render(<Notifications alerts={[{ id: "a", text: "1 draft in news", href: "/admin/news?status=draft" }]} />);
    const bell = screen.getByRole("button", { name: /1 need attention/ });
    await userEvent.click(bell);
    expect(screen.getByRole("link", { name: "1 draft in news" })).toHaveAttribute("href", "/admin/news?status=draft");
  });
  it("says 'all caught up' with no alerts", async () => {
    render(<Notifications />);
    await userEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(screen.getByText("You are all caught up.")).toBeInTheDocument();
  });
});

describe("ModuleNotice", () => {
  it("shows a known notice with the module's word", () => {
    render(<ModuleNotice noun="Story" notice="created" />);
    expect(screen.getByRole("status")).toHaveTextContent("Story added.");
  });
  it("shows errors from a fixed list only", () => {
    render(<ModuleNotice noun="Story" error="conflict" />);
    expect(screen.getByRole("alert")).toHaveTextContent("not allowed");
  });
  it("ignores anything it does not know (nothing from the address bar is printed)", () => {
    const { container } = render(<ModuleNotice noun="Story" notice="<script>alert(1)</script>" error="<b>x</b>" />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("StatusActions", () => {
  const noop = async () => undefined;
  const mount = (status: "draft" | "published" | "archived") => render(<StatusActions id="1" status={status} name="Thing" editHref="/e" changeStatus={noop} remove={noop} />);
  it("draft: edit, publish, archive; no delete", () => {
    mount("draft");
    expect(screen.getByRole("link", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Archive" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });
  it("published: unpublish instead of publish", () => {
    mount("published");
    expect(screen.getByRole("button", { name: "Unpublish" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });
  it("archived: restore and delete only, no edit", () => {
    mount("archived");
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  });
  it("delete asks first and does nothing when cancelled", async () => {
    mount("archived");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const submitted = vi.fn((e: Event) => e.preventDefault());
    document.addEventListener("submit", submitted);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Delete "Thing" permanently'));
    expect(submitted).not.toHaveBeenCalled();
    document.removeEventListener("submit", submitted);
    confirm.mockRestore();
  });
  it("badge falls back to a neutral style for unknown values", () => {
    render(<Badge value="weird" />);
    expect(screen.getByText("weird")).toHaveClass("bg-gray-100");
  });
});

describe("LinkCard", () => {
  const result = { email: "ravi@example.com", link: "https://site.test/admin/reset-password?token=abc", expiresAt: "2026-12-24T10:00:00.000Z" };
  it("shows the link once, who it is for, and says it will not be shown again", () => {
    render(<LinkCard result={result} title="Account created" />);
    expect(screen.getByLabelText("Setup link")).toHaveValue(result.link);
    expect(screen.getByText("ravi@example.com")).toBeInTheDocument();
    expect(screen.getByText(/will not be shown again/)).toBeInTheDocument();
  });
  it("copies to the clipboard and confirms", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<LinkCard result={result} title="t" />);
    await userEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith(result.link);
    expect(await screen.findByText("Copied.")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
  it("tells the person what to do when the clipboard is blocked", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn(async () => { throw new Error("denied"); }) } });
    render(<LinkCard result={result} title="t" />);
    await userEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByText(/Select the link and copy it by hand/)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe("PaymentForm", () => {
  it("says so (and shows no form) when nothing is due", () => {
    render(<PaymentForm action={async () => undefined} remaining={0} />);
    expect(screen.getByText(/Fully paid/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record payment" })).toBeNull();
  });
  it("shows the balance as a hint and submits through the action", async () => {
    const action = vi.fn(async () => ({ saved: true }));
    render(<PaymentForm action={action} remaining={1500} />);
    expect(screen.getByText("Up to ₹1,500 is still due.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Amount received/), "500");
    await userEvent.click(screen.getByRole("button", { name: "Record payment" }));
    expect(action).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Payment recorded.")).toBeInTheDocument();
  });
  it("shows the server's message under the amount", async () => {
    render(<PaymentForm action={async () => ({ fieldErrors: { amount: "Only ₹100 is still due." } })} remaining={100} />);
    await userEvent.type(screen.getByLabelText(/Amount received/), "500");
    await userEvent.click(screen.getByRole("button", { name: "Record payment" }));
    expect(await screen.findByText("Only ₹100 is still due.")).toBeInTheDocument();
  });
});

describe("RateForm", () => {
  const last = { id: "1", gold24: 125000, gold22: 114500, silverPerKg: 230000, effectiveAt: "2026-12-20T05:00:00.000Z", note: "", createdAt: "" };
  it("is pre-filled with the last rates so only changes are typed", () => {
    render(<RateForm action={async () => undefined} last={last} />);
    expect(screen.getByLabelText(/24 carat/)).toHaveValue("125000");
    expect(screen.getByLabelText(/22 carat/)).toHaveValue("114500");
    expect(screen.getByLabelText(/Silver/)).toHaveValue("230000");
  });
  it("starts empty when there is no earlier rate", () => {
    render(<RateForm action={async () => undefined} last={null} />);
    expect(screen.getByLabelText(/24 carat/)).toHaveValue("");
  });
  it("shows the confirmation box only after the server asks for it", async () => {
    const action = vi.fn(async () => ({ fieldErrors: { confirmLargeChange: "Changed by 900%. Tick the box." } }));
    render(<RateForm action={action} last={last} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Save today's rates/ }));
    expect(await screen.findByRole("checkbox")).toBeInTheDocument();
    expect(screen.getByText(/Changed by 900%/)).toBeInTheDocument();
  });
  it("confirms a save", async () => {
    render(<RateForm action={async () => ({ saved: true })} last={last} />);
    await userEvent.click(screen.getByRole("button", { name: /Save today's rates/ }));
    expect(await screen.findByText(/Rates saved/)).toBeInTheDocument();
  });
});

describe("NewsForm", () => {
  it("shows field errors and keeps what was typed after a failed save", async () => {
    const action = vi.fn(async () => ({ fieldErrors: { title: "Enter the headline (at least 3 characters)." }, values: { title: "ab", category: "इतर", body: "keep this text", status: "draft" } }));
    render(<NewsForm action={action} />);
    await userEvent.click(screen.getByRole("button", { name: "Add story" }));
    expect(await screen.findByText(/Enter the headline/)).toBeInTheDocument();
    expect(screen.getByLabelText("Story")).toHaveValue("keep this text");
    expect(screen.getByLabelText(/Headline/)).toHaveAttribute("aria-invalid", "true");
  });
  it("edit mode shows the saved values and the right button", () => {
    const story = { id: "1", slug: "s", title: "जुनी बातमी", summary: "", body: "मजकूर", category: "शेती", authorName: "", images: [], status: "published" as const, isFeatured: true, publishedAt: null, seoTitle: "", seoDescription: "", createdAt: "", updatedAt: "" };
    render(<NewsForm action={async () => undefined} story={story} />);
    expect(screen.getByLabelText(/Headline/)).toHaveValue("जुनी बातमी");
    expect(screen.getByLabelText(/Category/)).toHaveValue("शेती");
    expect(screen.getByLabelText(/Feature on the homepage/)).toBeChecked();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });
  it("a general error from the server is shown", async () => {
    render(<NewsForm action={async () => ({ error: "Something went wrong. Please try again." })} />);
    await userEvent.click(screen.getByRole("button", { name: "Add story" }));
    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
  });
});
