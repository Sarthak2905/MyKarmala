import Link from "next/link";
import { navLinks, site } from "@/lib/site";

const about = [
  { href: "/about", label: "आमच्याबद्दल" },
  { href: "/advertise", label: "जाहिरात द्या" },
  { href: "/contact", label: "संपर्क" },
];

export function Footer() {
  const contactLines = [site.contact.address, site.contact.phone, site.contact.email].filter(Boolean);
  return (
    <footer className="mt-16 bg-forest-900 text-forest-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:px-8">
        <div>
          <p className="text-2xl font-bold text-white">{site.nameMr}</p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-forest-200">{site.description}</p>
        </div>
        <nav aria-label="विभाग">
          <h3 className="text-base font-bold text-white">विभाग</h3>
          <ul className="mt-3 grid gap-2 text-sm">
            {navLinks.slice(1, 8).map((l) => (<li key={l.href}><Link href={l.href} className="text-forest-200 hover:text-white">{l.label}</Link></li>))}
          </ul>
        </nav>
        <nav aria-label="आमच्याबद्दल">
          <h3 className="text-base font-bold text-white">{site.name}</h3>
          <ul className="mt-3 grid gap-2 text-sm">
            {about.map((l) => (<li key={l.href}><Link href={l.href} className="text-forest-200 hover:text-white">{l.label}</Link></li>))}
          </ul>
        </nav>
        <div>
          <h3 className="text-base font-bold text-white">संपर्क</h3>
          {contactLines.length > 0 ? (
            <ul className="mt-3 grid gap-2 text-sm text-forest-200">
              {contactLines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-forest-200">संपर्क तपशील लवकरच जोडले जातील.</p>
          )}
        </div>
      </div>
      <div className="border-t border-forest-800">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-forest-300 sm:px-6 lg:px-8">© {new Date().getFullYear()} {site.name}.</p>
      </div>
    </footer>
  );
}
