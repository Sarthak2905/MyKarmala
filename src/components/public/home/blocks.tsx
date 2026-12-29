import Link from "next/link";
import { ContactCard } from "@/components/public/contact-card";
import { ListingCards } from "@/components/public/home/listing-cards";
import { SectionHeading } from "@/components/shared/section";
import { FARM_CATEGORIES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { getFarmListings, getHomeContacts, getNewListings, getReading } from "@/server/public-home";
import type { NewListing } from "@/server/public-home";

export async function NewListingsBlock() {
  return <ListingCards title="नवीन जाहिराती" href="/market" items={await getNewListings(6)} empty="सध्या कोणतीही नवीन जाहिरात नाही." />;
}

export async function ContactsBlock() {
  const contacts = await getHomeContacts();
  return (
    <section aria-label="महत्त्वाचे संपर्क">
      <SectionHeading title="महत्त्वाचे संपर्क" href="/directory" />
      {contacts.length === 0 ? (
        <p className="rounded-md border border-dashed border-forest-300 bg-forest-50 p-6 text-center text-sm text-ink-soft">महत्त्वाचे संपर्क लवकरच जोडले जातील. आणीबाणीसाठी 108 / 112 वर फोन करा.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{contacts.map((c) => <ContactCard key={c.id} c={c} compact />)}</ul>
      )}
    </section>
  );
}

export async function ReadingBlock() {
  const items = await getReading();
  return (
    <section aria-label="वाचन कट्टा">
      <SectionHeading title="वाचन कट्टा" href="/news?category=वाचकांचा कट्टा" />
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-forest-300 bg-forest-50 p-6 text-center text-sm text-ink-soft">आजचा लेख, कविता, जयंती आणि तालुक्यातील कार्यक्रम लवकरच येथे दिसतील.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((n) => (
            <li key={n.id} className="rounded-xl border border-line bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-forest-600">{n.category}</p>
              <h3 className="mt-1 text-lg font-bold leading-snug text-forest-900 hover:underline"><Link href={`/news/${n.slug}`}>{n.title}</Link></h3>
              {n.publishedAt && <p className="mt-1 text-xs text-ink-soft">{formatDate(n.publishedAt)}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function FarmBlock() {
  const items = await getFarmListings(3);
  return (
    <section aria-label="शेती विभाग" className="rounded-2xl bg-forest-50 p-4 sm:p-6">
      <SectionHeading title="शेती विभाग" href="/agriculture" />
      <ul className="mb-5 flex flex-wrap gap-2">
        {FARM_CATEGORIES.map((c) => <li key={c.slug}><Link href={`/agriculture?category=${c.slug}`} className="inline-block rounded-full border border-forest-300 bg-white px-4 py-1.5 text-sm font-medium text-forest-900 hover:border-forest-500">{c.label}</Link></li>)}
      </ul>
      <ListingCardsInline items={items} />
    </section>
  );
}

function ListingCardsInline({ items }: { items: NewListing[] }) {
  if (items.length === 0) return <p className="text-center text-sm text-ink-soft">सध्या शेती विभागात कोणतीही नोंद नाही.</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-3">
      {items.map((l) => (
        <li key={l.id} className="rounded-xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-forest-600">{l.tag}</p>
          <h3 className="mt-1 font-bold text-forest-900 hover:underline"><Link href={l.href}>{l.title}</Link></h3>
          {l.place && <p className="text-sm text-ink-soft">{l.place}</p>}
          <p className="mt-2 font-bold text-forest-800">{l.price}</p>
        </li>
      ))}
    </ul>
  );
}
