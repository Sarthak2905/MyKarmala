import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { processImage } from "@/server/storage/process-image";
import { ValidationError } from "@/server/errors";

const raw = (w: number, h: number) => ({ create: { width: w, height: h, channels: 3 as const, background: { r: 200, g: 80, b: 40 } } });
const jpeg = (w: number, h: number) => sharp(raw(w, h)).jpeg().toBuffer();
const png = (w: number, h: number) => sharp(raw(w, h)).png().toBuffer();

const rejection = async (input: Buffer) => {
  try {
    await processImage(input);
  } catch (e) {
    expect(e).toBeInstanceOf(ValidationError);
    return (e as ValidationError).fieldErrors.file;
  }
  throw new Error("Expected the picture to be rejected");
};

describe("processImage", () => {
  it("makes a 1600 px WebP and a 480 px WebP from a big photo, keeping the shape", async () => {
    const out = await processImage(await jpeg(3200, 2400));
    const lg = await sharp(out.lg).metadata();
    const sm = await sharp(out.sm).metadata();
    expect(lg.format).toBe("webp");
    expect(sm.format).toBe("webp");
    expect([lg.width, lg.height]).toEqual([1600, 1200]);
    expect([sm.width, sm.height]).toEqual([480, 360]);
    expect([out.width, out.height]).toEqual([1600, 1200]);
  });

  it("never enlarges a small picture", async () => {
    const out = await processImage(await png(300, 200));
    expect([out.width, out.height]).toEqual([300, 200]);
    expect((await sharp(out.sm).metadata()).width).toBe(300);
  });

  it("applies the camera orientation and reports the final size", async () => {
    const sideways = await sharp(raw(800, 400)).jpeg().withMetadata({ orientation: 6 }).toBuffer(); // stored landscape, displayed portrait
    const out = await processImage(sideways);
    expect([out.width, out.height]).toEqual([400, 800]);
  });

  it("drops EXIF data such as GPS location", async () => {
    const tagged = await sharp(raw(500, 500)).jpeg().withExif({ IFD0: { Copyright: "secret-owner" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "18/1 31/1 0/1" } }).toBuffer();
    expect((await sharp(tagged).metadata()).exif).toBeDefined(); // the test file really has EXIF
    const out = await processImage(tagged);
    expect((await sharp(out.lg).metadata()).exif).toBeUndefined();
    expect((await sharp(out.sm).metadata()).exif).toBeUndefined();
    expect(out.lg.includes(Buffer.from("secret-owner"))).toBe(false);
  });

  it("re-encodes, so data hidden after the picture is never served", async () => {
    const polyglot = Buffer.concat([await jpeg(400, 400), Buffer.from("<script>alert(1)</script><?php evil() ?>")]);
    const out = await processImage(polyglot);
    expect(out.lg.includes(Buffer.from("<script"))).toBe(false);
    expect(out.lg.includes(Buffer.from("<?php"))).toBe(false);
  });

  it("accepts PNG and WebP as well as JPEG", async () => {
    await expect(processImage(await png(300, 300))).resolves.toBeTruthy();
    await expect(processImage(await sharp(raw(300, 300)).webp().toBuffer())).resolves.toBeTruthy();
  });

  it("rejects things that are not pictures, whatever they are called", async () => {
    expect(await rejection(Buffer.from("just some text"))).toMatch(/not a picture/);
    expect(await rejection(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><script>alert(1)</script></svg>"))).toMatch(/JPG, PNG and WebP|not a picture/);
    expect(await rejection(Buffer.from("MZ\x90\x00\x03\x00\x00\x00 fake exe"))).toMatch(/not a picture/);
    expect(await rejection(Buffer.alloc(0))).toBeTruthy();
  });

  it("rejects other picture formats (GIF, TIFF)", async () => {
    expect(await rejection(await sharp(raw(300, 300)).gif().toBuffer())).toMatch(/JPG, PNG and WebP/);
    expect(await rejection(await sharp(raw(300, 300)).tiff().toBuffer())).toMatch(/JPG, PNG and WebP/);
  });

  it("rejects animated pictures", async () => {
    const frames = 2;
    const pixels = Buffer.alloc(200 * 200 * 3 * frames, 200);
    pixels.fill(40, pixels.length / 2); // the second frame must differ, or the encoder merges identical frames into one
    const animated = await sharp(pixels, { raw: { width: 200, height: 200 * frames, channels: 3, pageHeight: 200 } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();
    expect((await sharp(animated).metadata()).pages).toBe(2); // the test file really is animated
    expect(await rejection(animated)).toMatch(/Animated/);
  });

  it("rejects pictures that are too small", async () => {
    expect(await rejection(await png(50, 400))).toMatch(/too small/);
  });

  it("rejects a damaged picture", async () => {
    const good = await jpeg(600, 600);
    expect(await rejection(good.subarray(0, Math.floor(good.length / 2)))).toBeTruthy();
  });

  it("rejects a picture with an absurd pixel count (decompression bomb)", async () => {
    const bomb = await sharp({ create: { width: 9000, height: 9000, channels: 3, background: "#000" } }).png({ compressionLevel: 9 }).toBuffer();
    expect(bomb.length).toBeLessThan(4 * 1024 * 1024); // small on disk, 81 million pixels when opened
    expect(await rejection(bomb)).toBeTruthy();
  });
});
