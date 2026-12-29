import Image from "next/image";

/**
 * A picture from our media domain, filling its (relative) parent. The files are already resized when uploaded,
 * so Next.js image optimization is switched off: no extra quota, no extra server work, and the browser caches the file straight from Cloudflare.
 *
 * Loading policy: pictures are lazy (loaded when they get near the screen) and decoded off the main thread. `priority` is for the one picture that is the
 * biggest thing on screen when a page opens: it loads at once, is preloaded and told to fetch first. Never set it on more than one picture per page.
 */
export function MediaImage({ src, alt, sizes, priority = false, fit = "cover", className = "" }: { src: string; alt: string; sizes: string; priority?: boolean; /** "cover" fills the box and may crop (small cards); "contain" shows the whole picture. */ fit?: "cover" | "contain"; className?: string }) {
  return <Image src={src} alt={alt} fill unoptimized sizes={sizes} priority={priority} fetchPriority={priority ? "high" : undefined} className={`${fit === "contain" ? "object-contain" : "object-cover"} ${className}`} />;
}