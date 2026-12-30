import type { SectionCounts } from "@/server/repositories/count-repository";

/** The coloured boxes under "सर्व विभाग". `unit` is the word shown after the number. Only sections that exist on the site are listed. */
export const HOME_TILES = [
  { key: "market", label: "विक्री साठी", href: "/market", unit: "जाहिराती", icon: "ShoppingCart", top: "from-orange-500 to-red-500", bottom: "bg-orange-50" },
  { key: "rentals", label: "भाड्याने", href: "/rentals", unit: "जाहिराती", icon: "KeyRound", top: "from-sky-500 to-blue-600", bottom: "bg-sky-50" },
  { key: "businesses", label: "स्थानिक व्यवसाय", href: "/businesses", unit: "व्यवसाय", icon: "Store", top: "from-purple-500 to-indigo-700", bottom: "bg-purple-50" },
  { key: "services", label: "स्थानिक सेवा", href: "/services", unit: "सेवा", icon: "Wrench", top: "from-teal-500 to-emerald-700", bottom: "bg-teal-50" },
  { key: "health", label: "आरोग्य", href: "/health", unit: "माहिती", icon: "HeartPulse", top: "from-green-500 to-emerald-600", bottom: "bg-green-50" },
  { key: "farm", label: "कृषीविषयक", href: "/agriculture", unit: "जाहिराती", icon: "Tractor", top: "from-lime-500 to-green-700", bottom: "bg-lime-50" },
  { key: "reading", label: "वाचकांचा कट्टा", href: "/news?category=वाचकांचा कट्टा", unit: "लेख", icon: "MessageSquareMore", top: "from-cyan-500 to-teal-600", bottom: "bg-cyan-50" },
  { key: "contacts", label: "महत्त्वाचे संपर्क", href: "/directory", unit: "संपर्क", icon: "Phone", top: "from-blue-600 to-indigo-800", bottom: "bg-blue-50" },
  { key: "news", label: "न्यूज", href: "/news", unit: "बातम्या", icon: "Newspaper", top: "from-rose-500 to-red-700", bottom: "bg-rose-50" },
] as const satisfies readonly { key: keyof SectionCounts; label: string; href: string; unit: string; icon: string; top: string; bottom: string }[];