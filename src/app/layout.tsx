import type { Metadata, Viewport } from "next";
import { Hind } from "next/font/google";
import { site } from "@/lib/site";
import "./globals.css";

const hind = Hind({ subsets: ["latin", "devanagari"], weight: ["400", "500", "600", "700"], variable: "--font-hind", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.nameMr} | ${site.name}`, template: `%s | ${site.nameMr}` },
  description: site.description,
  openGraph: { title: site.nameMr, description: site.description, url: site.url, siteName: site.name, locale: "mr_IN", type: "website" },
  twitter: { card: "summary_large_image", title: site.nameMr, description: site.description },
};

export const viewport: Viewport = { themeColor: "#c24e08", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mr" className={hind.variable}>
      <body>{children}</body>
    </html>
  );
}
