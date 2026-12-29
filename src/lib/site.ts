export const site = {
  name: "",
  nameMr: "MyKarmala",
  village: "जेऊर",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  description:
    "जेऊर गावातील बातम्या, स्थानिक व्यवसाय, सेवा, भाड्याच्या मालमत्ता, खरेदी-विक्री, आरोग्य सेवा आणि सोने-चांदीचे दैनिक भाव एका ठिकाणी.",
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
