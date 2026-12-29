import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

function mediaPatterns(): NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> {
  try {
    const url = new URL(process.env.R2_PUBLIC_BASE_URL ?? "");
    return url.protocol === "https:" ? [{ protocol: "https", hostname: url.hostname }] : [];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: buildSecurityHeaders({ isProd: process.env.NODE_ENV === "production", mediaBaseUrl: process.env.R2_PUBLIC_BASE_URL }) }];
  },
  // Pictures come from our Cloudflare R2 media domain. They are already resized at upload, so they are shown with next/image `unoptimized`;
  // the host is still listed so switching optimization on later is a one-line change.
  images: { remotePatterns: mediaPatterns() },
};

export default nextConfig;
