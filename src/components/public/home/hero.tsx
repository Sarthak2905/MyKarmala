import Link from "next/link";
import { Home, LandPlot, Car, Search, Store } from "lucide-react";
import { site } from "@/lib/site";

const QUICK = [
  { label: "करमाळा", href: "/search?gaon=karmala" },
  { label: "केम", href: "/search?gaon=kem" },
  { label: "जेऊर", href: "/search?gaon=jeur" },
  { label: "२ BHK घर", href: "/search?q=2BHK" },
];

const TILES = [
  { label: "घर भाड्याने", href: "/rentals", Icon: Home, tone: "from-forest-500 to-forest-800" },
  { label: "प्लॉट / जागा विक्री", href: "/market?category=land_residential", Icon: LandPlot, tone: "from-forest-900 to-[#2b3a82]" },
  { label: "गाडी विक्री", href: "/market?category=vehicle", Icon: Car, tone: "from-[#f59e0b] to-forest-600" },
  { label: "दुकानदार", href: "/businesses", Icon: Store, tone: "from-[#2b3a82] to-forest-500" },
];

/** Block 1 (name + search) and block 2 (four big buttons). */
export function Hero() {
  return (
    <section aria-label="मुख्यपृष्ठ" className="bg-gradient-to-b from-forest-100 to-white">
      <div className="mx-auto max-w-7xl px-4 pb-6 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <h1 className="text-3xl font-extrabold text-forest-900 sm:text-5xl">{site.nameMr}</h1>
        <p className="mt-2 text-base text-ink-soft sm:text-lg">घर, जागा, गाडी, दुकान आणि शेती - सगळं एका जागी.</p>
        <form action="/search" role="search" className="mt-5 flex max-w-2xl gap-2">
          <label htmlFor="hero-search" className="sr-only">शोधा</label>
          <div className="relative flex-1">
            <Search size={18} aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input id="hero-search" name="q" type="search" maxLength={50} placeholder="घर, जागा, गाडी, दुकान शोधा" className="h-12 w-full rounded-xl border border-forest-300 bg-white pl-10 pr-3 shadow-sm outline-none focus:border-forest-500" />
          </div>
          <button type="submit" className="h-12 rounded-xl bg-forest-800 px-5 text-sm font-semibold text-white hover:bg-forest-700">शोधा</button>
        </form>
        <ul className="mt-3 flex flex-wrap gap-2">
          {QUICK.map((q) => <li key={q.href}><Link href={q.href} className="inline-block rounded-full border border-forest-300 bg-white px-3 py-1 text-sm text-forest-900 hover:border-forest-500">{q.label}</Link></li>)}
        </ul>
        <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {TILES.map(({ label, href, Icon, tone }) => (
            <li key={href}>
              <Link href={href} className={`flex h-28 flex-col justify-between rounded-2xl bg-gradient-to-br ${tone} p-4 text-white shadow-md transition-transform hover:-translate-y-0.5 sm:h-32`}>
                <Icon size={30} aria-hidden="true" />
                <span className="text-lg font-bold leading-tight sm:text-xl">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
