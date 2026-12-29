import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { telUrl } from "@/lib/links";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "संपर्क", alternates: { canonical: "/contact" } };

export default function Page() {
  const { phone, email, address } = site.contact;
  const tel = phone ? telUrl(phone) : undefined;
  const none = !phone && !email && !address;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-forest-900 sm:text-4xl">संपर्क</h1>
      <p className="mt-4 text-ink-soft">बातमी, चूक सुधारणा, व्यवसाय जोडणे किंवा जाहिरातीसाठी आमच्याशी संपर्क करा.</p>
      {none ? (
        <p className="mt-8 rounded-md border border-dashed border-forest-300 bg-forest-50 p-6 text-center text-sm text-ink-soft">संपर्क तपशील लवकरच जोडले जातील.</p>
      ) : (
        <ul className="mt-8 grid gap-4 rounded-md border border-line p-6 text-ink">
          {address && <li className="flex gap-3"><MapPin size={18} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{address}</li>}
          {phone && <li className="flex gap-3"><Phone size={18} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />{tel ? <a href={tel} className="hover:underline">{phone}</a> : phone}</li>}
          {email && <li className="flex gap-3"><Mail size={18} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" /><a href={`mailto:${email}`} className="break-all hover:underline">{email}</a></li>}
        </ul>
      )}
    </div>
  );
}
