// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import type { ImageDTO } from "@/types/image";
import { MAX_UPLOAD_BYTES } from "@/lib/images";

const { ImageUploader } = await import("@/components/admin/images/image-uploader");
const { ListingImage } = await import("@/components/shared/listing-image");
const { shrinkForUpload } = await import("@/lib/client-image");

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const V = "a".repeat(24);
const img = (n: string, over: Partial<ImageDTO> = {}): ImageDTO => {
  const key = `${V}/businesses/${n.repeat(32)}`;
  return { key, width: 800, height: 600, url: `https://media.test/${key}/lg.webp`, thumbUrl: `https://media.test/${key}/sm.webp`, ...over };
};
const hiddenValue = () => JSON.parse((document.querySelector('input[name="images"]') as HTMLInputElement).value) as { key: string }[];
const picture = (name = "photo.jpg", size = 1000) => new File([new Uint8Array(size)], name, { type: "image/jpeg" });
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("ImageUploader", () => {
  it("shows the saved pictures with the first as cover, and writes only key and size into the hidden field", () => {
    render(<ImageUploader module="businesses" initial={[img("a"), img("b")]} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Cover")).toBeInTheDocument();
    const value = (document.querySelector('input[name="images"]') as HTMLInputElement).value;
    expect(JSON.parse(value)).toEqual([{ key: img("a").key, width: 800, height: 600 }, { key: img("b").key, width: 800, height: 600 }]);
    expect(value).not.toContain("media.test"); // the browser never sends addresses back
  });

  it("starts empty with an empty list in the form", () => {
    render(<ImageUploader module="services" initial={[]} />);
    expect(hiddenValue()).toEqual([]);
    expect(screen.getByLabelText("Add pictures")).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
  });

  it("uploads a chosen picture to the right module and adds it, reporting busy while it works", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const fetchMock = vi.fn(async () => {
      await gate;
      return reply(200, { image: img("c") });
    });
    vi.stubGlobal("fetch", fetchMock);
    const busy = vi.fn();
    render(<ImageUploader module="businesses" initial={[]} onBusyChange={busy} />);
    await userEvent.upload(screen.getByLabelText("Add pictures"), picture());
    await waitFor(() => expect(busy).toHaveBeenLastCalledWith(true));
    expect(screen.getByLabelText("Add pictures")).toBeDisabled();
    release();
    await waitFor(() => expect(hiddenValue()).toHaveLength(1));
    expect(busy).toHaveBeenLastCalledWith(false);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/admin/uploads");
    expect(init.method).toBe("POST");
    const body = init.body as FormData;
    expect(body.get("module")).toBe("businesses");
    expect(body.get("file")).toBeInstanceOf(File);
    expect(screen.getByRole("status")).toHaveTextContent("1 picture(s) added.");
  });

  it("shows the server's message when an upload is refused and adds nothing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply(400, { error: "The picture is too small. Use one that is at least 100 pixels on each side." })));
    render(<ImageUploader module="businesses" initial={[]} />);
    await userEvent.upload(screen.getByLabelText("Add pictures"), picture("tiny.jpg"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/tiny\.jpg: The picture is too small/);
    expect(hiddenValue()).toEqual([]);
  });

  it("shows a friendly message when the network fails or the reply is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    render(<ImageUploader module="businesses" initial={[]} />);
    await userEvent.upload(screen.getByLabelText("Add pictures"), picture());
    expect(await screen.findByRole("alert")).toHaveTextContent(/internet connection/);
    cleanup();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>502</html>", { status: 502 })));
    render(<ImageUploader module="businesses" initial={[]} />);
    await userEvent.upload(screen.getByLabelText("Add pictures"), picture());
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be uploaded/);
  });

  it("does not even try to upload a file over the size limit", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<ImageUploader module="businesses" initial={[]} />);
    await userEvent.upload(screen.getByLabelText("Add pictures"), new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], "huge.jpg", { type: "image/jpeg" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/huge\.jpg: the picture is too large/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("makes another picture the cover, and removes pictures", async () => {
    render(<ImageUploader module="businesses" initial={[img("a"), img("b"), img("c")]} />);
    await userEvent.click(screen.getByRole("button", { name: "Make picture 3 the cover" }));
    expect(hiddenValue().map((i) => i.key[i.key.length - 1])).toEqual(["c", "a", "b"]);
    await userEvent.click(screen.getByRole("button", { name: "Remove picture 2" }));
    expect(hiddenValue().map((i) => i.key[i.key.length - 1])).toEqual(["c", "b"]);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("stops at 10 pictures and says how many files were skipped", async () => {
    const nine = "0123456789abcdef".slice(0, 9).split("").map((n) => img(n));
    const fetchMock = vi.fn(async () => reply(200, { image: img("f") }));
    vi.stubGlobal("fetch", fetchMock);
    render(<ImageUploader module="businesses" initial={nine} />);
    await userEvent.upload(screen.getByLabelText("Add pictures"), [picture("1.jpg"), picture("2.jpg"), picture("3.jpg")]);
    await waitFor(() => expect(hiddenValue()).toHaveLength(10));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toHaveTextContent(/at most 10 pictures. 2 file\(s\) were skipped/);
    expect(screen.getByLabelText("Add pictures")).toBeDisabled();
  });

  it("keeps working when the media address is not configured (no preview, same list)", () => {
    render(<ImageUploader module="businesses" initial={[img("a", { url: "", thumbUrl: "" })]} />);
    expect(screen.getByText("Preview not available")).toBeInTheDocument();
    expect(hiddenValue()).toHaveLength(1);
  });
});

describe("ListingImage", () => {
  it("shows the small picture on cards and the large one on detail pages", () => {
    const { container, rerender } = render(<ListingImage image={img("a")} alt="जेऊर किराणा" className="aspect-[4/3] w-full rounded-md" sizes="25vw" />);
    expect(screen.getByRole("img", { name: "जेऊर किराणा" })).toHaveAttribute("src", expect.stringContaining("sm.webp"));
    expect(container.firstElementChild).toHaveClass("aspect-[4/3]", "w-full", "rounded-md"); // same size classes as the sample picture
    rerender(<ListingImage image={img("a")} alt="जेऊर किराणा" variant="full" className="aspect-[16/9]" sizes="100vw" />);
    expect(screen.getByRole("img", { name: "जेऊर किराणा" })).toHaveAttribute("src", expect.stringContaining("lg.webp"));
  });

  it("falls back to the sample picture when there is no picture or no media address", () => {
    const { rerender } = render(<ListingImage alt="x" className="aspect-[4/3]" sizes="25vw" />);
    expect(screen.getByRole("img", { name: "नमुना चित्र" })).toBeInTheDocument();
    rerender(<ListingImage image={img("a", { url: "", thumbUrl: "" })} alt="x" className="aspect-[4/3]" sizes="25vw" />);
    expect(screen.getByRole("img", { name: "नमुना चित्र" })).toBeInTheDocument();
  });
});

describe("shrinkForUpload", () => {
  const big = () => new File([new Uint8Array(3_000_000)], "IMG_0001.JPG", { type: "image/jpeg" });

  it("returns files it cannot help with untouched (the server will explain)", async () => {
    const pdf = new File(["x"], "a.pdf", { type: "application/pdf" });
    expect(await shrinkForUpload(pdf)).toBe(pdf);
  });

  it("returns the original when the browser cannot decode pictures", async () => {
    vi.stubGlobal("createImageBitmap", undefined);
    const f = big();
    expect(await shrinkForUpload(f)).toBe(f);
  });

  it("returns the original when anything goes wrong", async () => {
    vi.stubGlobal("createImageBitmap", async () => { throw new Error("cannot decode"); });
    const f = big();
    expect(await shrinkForUpload(f)).toBe(f);
  });

  function stubCanvas(blob: Blob | null) {
    const size = { width: 0, height: 0 };
    vi.stubGlobal("createImageBitmap", async () => ({ width: 4000, height: 3000, close: () => undefined }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: () => undefined } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, cb) {
      size.width = this.width;
      size.height = this.height;
      cb(blob);
    });
    return size;
  }

  it("shrinks a big photo to at most 1600 px and sends it as WebP", async () => {
    const size = stubCanvas(new Blob([new Uint8Array(300_000)], { type: "image/webp" }));
    const out = await shrinkForUpload(big());
    expect([size.width, size.height]).toEqual([1600, 1200]);
    expect(out.type).toBe("image/webp");
    expect(out.name).toBe("IMG_0001.webp");
    expect(out.size).toBe(300_000);
  });

  it("keeps the original when shrinking did not help and the original is small enough", async () => {
    stubCanvas(new Blob([new Uint8Array(900_000)], { type: "image/webp" }));
    const small = new File([new Uint8Array(500_000)], "a.jpg", { type: "image/jpeg" });
    expect(await shrinkForUpload(small)).toBe(small);
  });

  it("uses the shrunk file even if it is not smaller when the original is over the upload limit", async () => {
    stubCanvas(new Blob([new Uint8Array(MAX_UPLOAD_BYTES + 10)], { type: "image/webp" }));
    const huge = new File([new Uint8Array(MAX_UPLOAD_BYTES + 5)], "a.jpg", { type: "image/jpeg" });
    expect((await shrinkForUpload(huge)).type).toBe("image/webp");
  });

  it("returns the original when the browser gives no drawing surface or no blob", async () => {
    stubCanvas(null);
    const f = big();
    expect(await shrinkForUpload(f)).toBe(f);
  });
});
