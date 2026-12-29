import { preconnect } from "react-dom";
import { mediaOrigin } from "@/lib/security-headers";
import { TopStrip } from "@/components/public/top-strip";
import { Header } from "@/components/public/header";
import { BottomNav } from "@/components/public/bottom-nav";
import { Footer } from "@/components/public/footer";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  // Open the connection to the picture domain while the HTML is still arriving, so the first picture starts sooner.
  const media = mediaOrigin(process.env.R2_PUBLIC_BASE_URL);
  if (media) preconnect(media);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2">मजकुराकडे जा</a>
      <TopStrip />
      <Header />
      <main id="main">{children}</main>
      <Footer />
      {/* Room under the footer so the phone bottom bar never covers the last lines. */}
      <div className="h-20 lg:hidden" aria-hidden="true" />
      <BottomNav />
    </>
  );
}
