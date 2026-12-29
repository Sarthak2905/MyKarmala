import type { Metadata } from "next";

// noindex is only a hint to search engines. Real protection is the server-side checks.
export const metadata: Metadata = {
  title: { default: "Admin | Jeur Local Hub", template: "%s | Admin" },
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
