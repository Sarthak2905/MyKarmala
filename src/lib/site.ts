export const site = {
  name: "MyKarmala",
  nameMr: "माय करमाळा",
  village: "करमाळा",
  place: "करमाळा, सोलापूर",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  description:
    "करमाळा तालुक्यातील बातम्या, स्थानिक व्यवसाय, सेवा, भाड्याच्या मालमत्ता, खरेदी-विक्री, आरोग्य सेवा, शेती आणि सोने-चांदीचे दैनिक भाव एका ठिकाणी.",
  /** The headline written over the photo slider on the home page. */
  hero: { title: "करमाळ्यातील", accent: "सर्व जाहिराती", line: "विक्री • भाडे • सेवा • माहिती एकाच ठिकाणी" },
  // Real contact details come from the host's environment (NEXT_PUBLIC_CONTACT_*), never from code. Anything not set is simply not shown.
  contact: {
    phone: process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim() ?? "",
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ?? "",
    address: process.env.NEXT_PUBLIC_CONTACT_ADDRESS?.trim() ?? "",
  },
} as const;

export const navLinks = [
  { href: "/", label: "मुख्यपृष्ठ" },
  { href: "/news", label: "बातम्या" },
  { href: "/businesses", label: "व्यवसाय" },
  { href: "/services", label: "सेवा" },
  { href: "/rentals", label: "भाडे" },
  { href: "/market", label: "खरेदी-विक्री" },
  { href: "/agriculture", label: "शेती" },
  { href: "/health", label: "आरोग्य" },
  { href: "/gold-rates", label: "सोने-चांदी भाव" },
  { href: "/advertise", label: "जाहिरात" },
  { href: "/directory", label: "महत्त्वाचे संपर्क" },
  { href: "/contact", label: "आमच्याशी संपर्क" },
] as const;

/** The scrolling strip of sections under the header (on phones it sticks to the top while you scroll). */
export const tabLinks = [
  { href: "/", label: "मुखपृष्ठ" },
  { href: "/market", label: "विक्री साठी" },
  { href: "/rentals", label: "भाड्याने" },
  { href: "/businesses", label: "व्यवसाय" },
  { href: "/services", label: "सेवा" },
  { href: "/health", label: "आरोग्य" },
  { href: "/agriculture", label: "कृषीविषयक" },
  { href: "/news?category=वाचकांचा कट्टा", label: "वाचकांचा कट्टा" },
  { href: "/directory", label: "संपर्क" },
  { href: "/gold-rates", label: "सोने-चांदी भाव" },
  { href: "/news", label: "न्यूज" },
] as const;