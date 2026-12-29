import type { Metadata } from "next";
import Link from "next/link";
import { AD_PLACEMENTS } from "@/lib/constants";

export const metadata: Metadata = { title: "जाहिरात द्या", description: "जेऊरमधील तुमच्या शेजाऱ्यांपर्यंत पोहोचा. मुख्यपृष्ठ, बातम्या आणि व्यवसाय पानांवर जाहिरात.", alternates: { canonical: "/advertise" } };

const PLACES: Record<(typeof AD_PLACEMENTS)[number], { title: string; text: string }> = {
  homepage_banner: { title: "मुख्यपृष्ठ बॅनर", text: "मुख्यपृष्ठाच्या सर्वात वर, सर्वांच्या नजरेत." },
  homepage_featured: { title: "मुख्यपृष्ठ बाजू", text: "मुख्यपृष्ठावर बाजूच्या भागात, भावांच्या खाली." },
  business_category: { title: "व्यवसाय पान", text: "व्यवसायांची यादी पाहणाऱ्यांसाठी." },
  sponsored_business: { title: "प्रायोजित व्यवसाय", text: "व्यवसायाच्या माहितीच्या पानावर." },
  news_page: { title: "बातम्यांची पाने", text: "बातम्या वाचणाऱ्यांसाठी." },
};

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">जाहिरात द्या</h1>
      <p className="mt-4 text-lg text-ink">जेऊरमध्ये व्यवसाय आहे? तुमची जाहिरात गावातील लोकांपर्यंत थेट पोहोचवा.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {AD_PLACEMENTS.map((p) => (
          <li key={p} className="rounded-md border border-line p-5">
            <h2 className="text-lg font-bold text-forest-900">{PLACES[p].title}</h2>
            <p className="mt-1 text-sm text-ink-soft">{PLACES[p].text}</p>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-ink-soft">दर आणि उपलब्ध जागा जाणून घेण्यासाठी <Link href="/contact" className="text-forest-800 underline">आमच्याशी संपर्क करा</Link>. जाहिरातीवर “जाहिरात” असे स्पष्ट लिहिलेले असते.</p>
    </div>
  );
}
