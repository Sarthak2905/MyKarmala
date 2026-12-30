// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import type { ImageDTO } from "@/types/image";
import type { PublicSlide } from "@/types/home-slide";
import type { HomeNews } from "@/server/public-news";
import type { NewsDTO } from "@/types/news";
import type { NewListing } from "@/server/public-home";
import { formatCount, isRecent, timeAgoMr } from "@/lib/format";
import { HOME_TILES } from "@/lib/home-tiles";

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/server/public-counts", () => ({ getSectionCounts: async () => ({ market: 1248, rentals: 386, businesses: 12, services: 0, health: 92, farm: 320, reading: 57, contacts: 6, news: 40 }) }));

const { HeroSlider } = await import("@/components/public/home/hero-slider");
const { ListingCards } = await import("@/components/public/home/listing-cards");
const { TodayNews } = await import("@/components/public/home/today-news");
const { HomeTiles } = await import("@/components/public/home/home-tiles");
const { TabStrip } = await import("@/components/public/tab-strip");
const { Logo } = await import("@/components/shared/logo");

const NOW = new Date("2026-12-30T10:00:00Z").getTime();
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOW); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const img = (n: string): ImageDTO => ({ key: `${"a".repeat(24)}/slides/${n.repeat(32)}`, width: 1280, height: 720, url: `https://media.test/${n}/lg.webp`, thumbUrl: `https://media.test/${n}/sm.webp` });
const slide = (n: string): PublicSlide => ({ id: n, title: `फोटो ${n}`, image: img(n) });

describe("time helpers", () => {
  it("says how long ago in Marathi", () => {
    expect(timeAgoMr(ago(10_000), NOW)).toBe("आत्ताच");
    expect(timeAgoMr(ago(5 * MIN), NOW)).toBe("5 मिनिटांपूर्वी");
    expect(timeAgoMr(ago(2 * HOUR), NOW)).toBe("2 तासांपूर्वी");
    expect(timeAgoMr(ago(30 * HOUR), NOW)).toBe("काल");
    expect(timeAgoMr(ago(3 * DAY), NOW)).toBe("3 दिवसांपूर्वी");
    expect(timeAgoMr(ago(90 * DAY), NOW)).toMatch(/\d{4}|२०/);
    expect(timeAgoMr("nonsense", NOW)).toBe("");
  });
  it("knows what is recent, and formats counts the Indian way", () => {
    expect(isRecent(ago(DAY), 3 * DAY, NOW)).toBe(true);
    expect(isRecent(ago(5 * DAY), 3 * DAY, NOW)).toBe(false);
    expect(formatCount(1248)).toBe("1,248");
    expect(formatCount(1234567)).toBe("12,34,567");
  });
});

describe("HeroSlider", () => {
  it("shows the headline with no free-ad button, even with no photos", () => {
    render(<HeroSlider slides={[]} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("करमाळ्यातील सर्व जाहिराती");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });
  it("shows one photo at a time and moves on by itself", () => {
    render(<HeroSlider slides={[slide("1"), slide("2"), slide("3")]} />);
    expect(screen.getByRole("img", { name: "फोटो 1" })).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.getByRole("img", { name: "फोटो 2" })).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(screen.getByRole("img", { name: "फोटो 1" })).toBeInTheDocument(); // wraps around
  });
  it("has one dot per photo, and a dot jumps to its photo", () => {
    render(<HeroSlider slides={[slide("1"), slide("2")]} />);
    const dots = screen.getAllByRole("button");
    expect(dots).toHaveLength(2);
    fireEvent.click(dots[1]);
    expect(dots[1]).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("img", { name: "फोटो 2" })).toBeInTheDocument();
  });
  it("stays on the photo while a finger is on it", () => {
    render(<HeroSlider slides={[slide("1"), slide("2")]} />);
    const region = screen.getByRole("region", { hidden: true });
    fireEvent.touchStart(region);
    act(() => { vi.advanceTimersByTime(20_000); });
    expect(screen.getByRole("img", { name: "फोटो 1" })).toBeInTheDocument();
  });
  it("shows no dots for a single photo and never moves", () => {
    render(<HeroSlider slides={[slide("1")]} />);
    expect(screen.queryByRole("button")).toBeNull();
    act(() => { vi.advanceTimersByTime(20_000); });
    expect(screen.getByRole("img", { name: "फोटो 1" })).toBeInTheDocument();
  });
  it("does not move for people who asked for less motion", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(((q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia);
    render(<HeroSlider slides={[slide("1"), slide("2")]} />);
    act(() => { vi.advanceTimersByTime(20_000); });
    expect(screen.getByRole("img", { name: "फोटो 1" })).toBeInTheDocument();
  });
});

const listing = (n: number, over: Partial<NewListing> = {}): NewListing => ({ id: String(n), href: `/market/x${n}`, slug: `x${n}`, title: `Swaraj ट्रॅक्टर ${n}`, tag: "वाहन", price: "₹6,50,000", place: "करमाळा", whatsapp: "", image: undefined, when: ago(2 * HOUR), ...over });

describe("ListingCards (नवीन जाहिराती)", () => {
  it("is left out when there are no listings", () => {
    const { container } = render(<ListingCards title="नवीन जाहिराती" href="/market" items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("shows title, place, price, time ago, and the whole card links to the listing", () => {
    render(<ListingCards title="नवीन जाहिराती" href="/market" items={[listing(1)]} />);
    expect(screen.getByRole("link", { name: "Swaraj ट्रॅक्टर 1" })).toHaveAttribute("href", "/market/x1");
    expect(screen.getByText("करमाळा")).toBeInTheDocument();
    expect(screen.getByText("₹6,50,000")).toBeInTheDocument();
    expect(screen.getByText("2 तासांपूर्वी")).toBeInTheDocument();
    expect(screen.getByText("नवीन")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "सर्व पहा" })).toHaveAttribute("href", "/market");
  });
  it("shows the category instead of 'new' for older listings, and draws no photo box without a photo", () => {
    const { container } = render(<ListingCards title="नवीन जाहिराती" href="/market" items={[listing(1, { when: ago(10 * DAY) })]} />);
    expect(screen.queryByText("नवीन")).toBeNull();
    expect(screen.getByText("वाहन")).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });
  it("shows the photo when there is one", () => {
    render(<ListingCards title="नवीन जाहिराती" href="/market" items={[listing(1, { image: img("1") })]} />);
    expect(screen.getByRole("img", { name: "Swaraj ट्रॅक्टर 1" })).toBeInTheDocument();
  });
});

const story = (n: number, over: Partial<NewsDTO> = {}) => ({ id: String(n), slug: `s${n}`, title: `बातमी ${n}`, category: "स्थानिक", images: [], authorName: "", publishedAt: ago(n * HOUR), ...over }) as unknown as NewsDTO;
const home = (over: Partial<HomeNews> = {}): HomeNews => ({ lead: null, side: [], more: [], failed: false, ...over });

describe("TodayNews (आजची न्यूज)", () => {
  it("is left out when there are no stories, or the database failed", () => {
    expect(render(<TodayNews news={home()} />).container).toBeEmptyDOMElement();
    cleanup();
    expect(render(<TodayNews news={home({ failed: true })} />).container).toBeEmptyDOMElement();
  });
  it("lists at most five stories, lead first, with who and when", () => {
    render(<TodayNews news={home({ lead: story(1, { authorName: "प्रतिनिधी" }), side: [story(2), story(3)], more: [story(4), story(5), story(6), story(7)] })} />);
    const links = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/news/"));
    expect(links.map((a) => a.textContent)).toEqual(["बातमी 1", "बातमी 2", "बातमी 3", "बातमी 4", "बातमी 5"]);
    expect(screen.getByText("प्रतिनिधी")).toBeInTheDocument();
    expect(screen.getAllByText("माय करमाळा न्यूज").length).toBeGreaterThan(0);
    expect(screen.getByText("1 तासांपूर्वी")).toBeInTheDocument();
  });
  it("marks only the first story 'ताजे' and shows photos only where they exist", () => {
    const { container } = render(<TodayNews news={home({ lead: story(1, { images: [img("1")] }), side: [story(2)] })} />);
    expect(screen.getAllByText("ताजे")).toHaveLength(1);
    expect(container.querySelectorAll("img")).toHaveLength(1);
  });
});

describe("HomeTiles (सर्व विभाग)", () => {
  it("has one box per section with its count, and keeps a box with zero", async () => {
    render(await HomeTiles());
    expect(HOME_TILES).toHaveLength(9);
    const market = screen.getByRole("link", { name: /विक्री साठी/ });
    expect(market).toHaveAttribute("href", "/market");
    expect(market).toHaveTextContent("1,248 जाहिराती");
    expect(screen.getByRole("link", { name: /स्थानिक सेवा/ })).toHaveTextContent("0 सेवा");
    expect(screen.getByRole("link", { name: /वाचकांचा कट्टा/ })).toHaveTextContent("57 लेख");
  });
  it("every box points at a real page", () => {
    for (const t of HOME_TILES) expect(t.href).toMatch(/^\/[a-z-]+/);
    expect(new Set(HOME_TILES.map((t) => t.key)).size).toBe(HOME_TILES.length);
  });
});

describe("TabStrip and Logo", () => {
  it("marks the current section and never the filtered reading-corner link", () => {
    render(<TabStrip />);
    expect(screen.getByRole("link", { name: "मुखपृष्ठ" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "वाचकांचा कट्टा" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "न्यूज" })).toHaveAttribute("href", "/news");
  });
  it("the logo says the name and the place", () => {
    render(<Logo />);
    expect(screen.getByText("माय")).toBeInTheDocument();
    expect(screen.getByText("करमाळा")).toBeInTheDocument();
    expect(screen.getByText(/करमाळा, सोलापूर/)).toBeInTheDocument();
  });
});