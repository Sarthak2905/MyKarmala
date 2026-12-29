import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "आमच्याबद्दल", description: site.description, alternates: { canonical: "/about" } };

const parts = [
  { href: "/news", title: "बातम्या", text: "गावातील घडामोडी, सूचना आणि कार्यक्रमांची माहिती." },
  { href: "/businesses", title: "व्यवसाय", text: "गावातील दुकाने आणि व्यवसाय, संपर्क आणि पत्त्यासह." },
  { href: "/services", title: "सेवा", text: "इलेक्ट्रिशियन, प्लंबर, सुतार आणि इतर सेवा देणारे." },
  { href: "/rentals", title: "भाडे", text: "भाड्यासाठी घरे, दुकाने आणि वाहने." },
  { href: "/gold-rates", title: "सोने-चांदी भाव", text: "सोने आणि चांदीचे दैनिक भाव." },
];

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">आमच्याबद्दल</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink">{site.nameMr} हे {site.village} गावासाठी बनवलेले एक ठिकाण आहे, जिथे गावातील बातम्या, स्थानिक व्यवसाय, सेवा, भाड्याच्या मालमत्ता आणि सोने-चांदीचे भाव एकत्र मिळतात.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {parts.map((p) => (
          <li key={p.href} className="rounded-md border border-line p-5">
            <h2 className="text-lg font-bold text-forest-900"><Link href={p.href} className="hover:underline">{p.title}</Link></h2>
            <p className="mt-1 text-sm text-ink-soft">{p.text}</p>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-ink-soft">तुमचा व्यवसाय किंवा सेवा येथे जोडायची असल्यास किंवा काही चूक आढळल्यास, कृपया <Link href="/contact" className="text-forest-800 underline">आमच्याशी संपर्क करा</Link>.</p>
    </div>
  );
}
