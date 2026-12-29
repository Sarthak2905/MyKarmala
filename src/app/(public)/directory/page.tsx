import type { Metadata } from "next";
import { ContactCard } from "@/components/public/contact-card";
import { FilterChips } from "@/components/shared/filter-chips";
import { GaonFilter } from "@/components/shared/gaon-filter";
import { CONTACT_CATEGORIES } from "@/lib/constants";
import { parsePublicContactQuery } from "@/lib/validations/contact";
import { getContacts } from "@/server/public-contacts";
import type { ContactDTO } from "@/types/contact";

export const metadata: Metadata = { title: "महत्त्वाचे संपर्क", description: "तहसील, पोलीस स्टेशन, रुग्णालय, महावितरण, एस.टी. आगार आणि रेल्वे स्टेशनचे फोन नंबर.", alternates: { canonical: "/directory" } };
export const revalidate = 60;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = parsePublicContactQuery(await searchParams);
  let items: ContactDTO[] | null = null;
  try {
    items = await getContacts(query);
  } catch (error) {
    console.error("Contacts failed:", error instanceof Error ? error.name : "unknown");
  }
  const href = (extra: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries({ gaon: query.gaon, category: query.category, ...extra })) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `/directory?${qs}` : "/directory";
  };
  const groups = CONTACT_CATEGORIES.map((c) => ({ ...c, items: (items ?? []).filter((i) => i.category === c.slug) })).filter((g) => g.items.length > 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">महत्त्वाचे संपर्क</h1>
      <p className="mt-2 text-ink-soft">आपत्कालीन (रुग्णवाहिका) : <a href="tel:108" className="font-bold text-forest-800 underline">108</a> · पोलीस : <a href="tel:112" className="font-bold text-forest-800 underline">112</a></p>

      <GaonFilter className="mt-6" current={query.gaon} hrefFor={(g) => href({ gaon: g })} />
      <FilterChips label="प्रकार" all={{ key: "all", label: "सर्व", href: href({ category: undefined }), active: !query.category }} items={CONTACT_CATEGORIES.map((c) => ({ key: c.slug, label: c.label, href: href({ category: c.slug }), active: query.category === c.slug }))} />

      {!items ? (
        <p role="alert" className="mt-10 text-center text-ink-soft">माहिती सध्या दाखवता येत नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.</p>
      ) : groups.length === 0 ? (
        <div className="mt-8 rounded-md border border-dashed border-forest-300 bg-forest-50 p-10 text-center">
          <p className="font-medium text-ink">{query.gaon || query.category ? "कोणताही संपर्क सापडला नाही." : "अजून कोणतेही संपर्क जोडलेले नाहीत."}</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.slug} aria-labelledby={`g-${g.slug}`} className="mt-8">
            <h2 id={`g-${g.slug}`} className="text-xl font-bold text-forest-900">{g.label}</h2>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{g.items.map((c) => <ContactCard key={c.id} c={c} />)}</ul>
          </section>
        ))
      )}
    </div>
  );
}
