// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import type { ImageDTO } from "@/types/image";
import type { PublicAdDTO } from "@/types/advertisement";
import type { NewsDTO } from "@/types/news";
import type { HomeNews } from "@/server/public-news";

vi.mock("server-only", () => ({}));

const { MediaImage } = await import("@/components/shared/media-image");
const { ListingImage } = await import("@/components/shared/listing-image");
const { AdView } = await import("@/components/public/ad-view");
const { LeadStory } = await import("@/components/public/lead-story");
const { NewsList } = await import("@/components/public/news-list");

afterEach(cleanup);

const image = (over: Partial<ImageDTO> = {}): ImageDTO => ({ key: `${"a".repeat(24)}/news/${"1".repeat(32)}`, width: 970, height: 250, url: "https://media.test/a/lg.webp", thumbUrl: "https://media.test/a/sm.webp", ...over });
const ad = (over: Partial<PublicAdDTO> = {}): PublicAdDTO => ({ id: "1", placement: "homepage_banner", businessName: "राम स्टोअर्स", advertiserName: "राम", linkUrl: "https://example.com/offer", image: image(), ...over });
const story = (n: number, over: Partial<NewsDTO> = {}): NewsDTO => ({
  id: String(n), slug: `story-${n}`, title: `बातमी ${n}`, summary: "सारांश", body: "", category: "सूचना", authorName: "रवी", images: [image({ url: `https://media.test/${n}/lg.webp`, thumbUrl: `https://media.test/${n}/sm.webp` })],
  status: "published", isFeatured: false, publishedAt: "2026-12-20T05:00:00.000Z", seoTitle: "", seoDescription: "", createdAt: "", updatedAt: "", ...over,
});
const home = (over: Partial<HomeNews> = {}): HomeNews => ({ lead: story(1), side: [story(2), story(3)], more: [story(4)], failed: false, ...over });

const imgs = (container: HTMLElement) => Array.from(container.querySelectorAll("img"));

describe("lazy loading policy", () => {
  it("a normal picture is lazy and decoded off the main thread", () => {
    const { container } = render(<div className="relative"><MediaImage src="https://media.test/x/sm.webp" alt="x" sizes="100vw" /></div>);
    const el = imgs(container)[0];
    expect(el).toHaveAttribute("loading", "lazy");
    expect(el).toHaveAttribute("decoding", "async");
    expect(el).not.toHaveAttribute("fetchpriority", "high");
  });
  it("a priority picture loads eagerly with high priority", () => {
    const { container } = render(<div className="relative"><MediaImage src="https://media.test/x/lg.webp" alt="x" sizes="100vw" priority /></div>);
    const el = imgs(container)[0];
    expect(el).not.toHaveAttribute("loading", "lazy");
    expect(el).toHaveAttribute("fetchpriority", "high");
  });
  it("pictures are served straight from the media domain, not through the Next.js image proxy (no extra server work or quota)", () => {
    const { container } = render(<div className="relative"><MediaImage src="https://media.test/x/sm.webp" alt="x" sizes="128px" /></div>);
    expect(imgs(container)[0].getAttribute("src")).toBe("https://media.test/x/sm.webp");
  });
  it("ListingImage passes the priority flag through and falls back to a placeholder (no network image) without a picture", () => {
    const a = render(<ListingImage image={image()} alt="a" className="h-10 w-10" sizes="40px" priority variant="full" />);
    expect(imgs(a.container)[0]).toHaveAttribute("fetchpriority", "high");
    expect(imgs(a.container)[0]).toHaveAttribute("src", expect.stringContaining("lg.webp"));
    cleanup();
    const b = render(<ListingImage alt="b" className="h-10 w-10" sizes="40px" />);
    expect(imgs(b.container)).toHaveLength(0);
  });
  it("list cards use the small 480px file, not the 1600px one", () => {
    const { container } = render(<ListingImage image={image()} alt="a" className="h-10 w-10" sizes="40px" />);
    expect(imgs(container)[0].getAttribute("src")).toContain("sm.webp");
  });
});

describe("homepage: only the biggest picture is prioritised", () => {
  it("the lead story picture is the one priority picture; side stories stay lazy", () => {
    const { container } = render(<LeadStory news={home()} />);
    const all = imgs(container);
    expect(all).toHaveLength(3);
    expect(all.filter((i) => i.getAttribute("fetchpriority") === "high")).toHaveLength(1);
    expect(all[0]).toHaveAttribute("fetchpriority", "high");
    expect(all[0].getAttribute("src")).toContain("1/lg.webp");
    expect(all.slice(1).every((i) => i.getAttribute("loading") === "lazy")).toBe(true);
  });
  it("when a banner advertisement sits above, the lead story gives up priority", () => {
    const { container } = render(<LeadStory news={home()} priority={false} />);
    expect(imgs(container).every((i) => i.getAttribute("fetchpriority") !== "high")).toBe(true);
  });
  it("the 'latest news' list is entirely lazy", () => {
    const { container } = render(<NewsList items={[story(4), story(5), story(6)]} />);
    expect(imgs(container)).toHaveLength(3);
    expect(imgs(container).every((i) => i.getAttribute("loading") === "lazy" && i.getAttribute("fetchpriority") !== "high")).toBe(true);
  });
});

describe("homepage states", () => {
  it("with no stories it explains instead of showing fake news", () => {
    render(<LeadStory news={home({ lead: null, side: [], more: [] })} />);
    expect(screen.getByText(/अजून कोणत्याही बातम्या प्रसिद्ध झालेल्या नाहीत/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
  it("when the database failed it says so instead", () => {
    render(<LeadStory news={home({ lead: null, side: [], more: [], failed: true })} />);
    expect(screen.getByText(/सध्या दाखवता येत नाहीत/)).toBeInTheDocument();
  });
  it("a lead story without any side stories or pictures still renders", () => {
    const { container } = render(<LeadStory news={home({ lead: story(1, { images: [], summary: "", authorName: "" }), side: [] })} />);
    expect(screen.getByRole("heading", { level: 1, name: "बातमी 1" })).toBeInTheDocument();
    expect(imgs(container)).toHaveLength(0);
  });
  it("the news list renders nothing when there is nothing to list", () => {
    const { container } = render(<NewsList items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("story links go to the story page", () => {
    render(<NewsList items={[story(7)]} />);
    expect(screen.getByRole("link", { name: "बातमी 7" })).toHaveAttribute("href", "/news/story-7");
  });
});

describe("AdView", () => {
  it("is labelled as an advertisement and the link is marked sponsored and opens safely in a new tab", () => {
    render(<AdView ad={ad()} />);
    expect(screen.getByText("जाहिरात")).toBeInTheDocument();
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "https://example.com/offer");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toEqual(expect.stringContaining("sponsored"));
    expect(link.getAttribute("rel")).toEqual(expect.stringContaining("noopener"));
  });
  it("re-checks the link at display time: an unsafe stored link is not rendered as a link", () => {
    for (const linkUrl of ["javascript:alert(1)", "http://example.com", "https://u:p@example.com", ""]) {
      const { unmount } = render(<AdView ad={ad({ linkUrl })} />);
      expect(screen.queryByRole("link")).toBeNull();
      unmount();
    }
  });
  it("reserves the picture's own proportions so the page does not jump when it loads", () => {
    const { container } = render(<AdView ad={ad({ image: image({ width: 970, height: 250 }) })} />);
    expect((container.querySelector("[style]") as HTMLElement).style.aspectRatio).toBe("970 / 250");
  });
  it("is lazy by default and prioritised only when asked (the homepage banner)", () => {
    const lazy = render(<AdView ad={ad()} />);
    expect(imgs(lazy.container)[0]).toHaveAttribute("loading", "lazy");
    cleanup();
    const eager = render(<AdView ad={ad()} priority />);
    expect(imgs(eager.container)[0]).toHaveAttribute("fetchpriority", "high");
  });
  it("a wide banner uses the large file, a sidebar box the small one", () => {
    const wide = render(<AdView ad={ad()} shape="wide" />);
    expect(imgs(wide.container)[0].getAttribute("src")).toContain("lg.webp");
    cleanup();
    const box = render(<AdView ad={ad()} shape="box" />);
    expect(imgs(box.container)[0].getAttribute("src")).toContain("sm.webp");
  });
  it("describes the picture for screen readers and never exposes private fields", () => {
    const { container } = render(<AdView ad={ad()} />);
    expect(imgs(container)[0]).toHaveAttribute("alt", "जाहिरात: राम स्टोअर्स");
    expect(container.innerHTML).not.toMatch(/amount|notes|contactNumber/i);
  });
  it("falls back to the advertiser's name when there is no business name", () => {
    const { container } = render(<AdView ad={ad({ businessName: "" })} />);
    expect(imgs(container)[0]).toHaveAttribute("alt", "जाहिरात: राम");
  });
});
