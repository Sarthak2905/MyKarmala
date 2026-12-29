import { NEWS_CATEGORIES } from "@/lib/constants";

type NewsCategory = (typeof NEWS_CATEGORIES)[number];

/**
 * Sections of the main menu that are news categories (posted by the admin). Each one links to the news page filtered by that category.
 * A section can cover more than one category (for example sports and yoga).
 */
export const NEWS_SECTIONS: readonly { label: string; categories: readonly NewsCategory[] }[] = [
  { label: "शैक्षणिक", categories: ["शिक्षण"] },
  { label: "क्रीडा / योगा", categories: ["क्रीडा", "योगा"] },
  { label: "आरोग्य मार्गदर्शन", categories: ["आरोग्य"] },
  { label: "पर्यटन", categories: ["पर्यटन"] },
  { label: "कृषी", categories: ["शेती", "कृषी यशोगाथा", "शेती सल्ला"] },
  { label: "सांस्कृतिक", categories: ["सांस्कृतिक"] },
  { label: "शासकीय", categories: ["शासकीय"] },
  { label: "वाचन कट्टा", categories: ["वाचकांचा कट्टा", "कविता", "जयंती", "तालुक्यातील कार्यक्रम"] },
];

/** The news page filters by one category, so a section opens its first category and lists the others as sub-links. */
export function sectionHref(category: string): string {
  return `/news?category=${encodeURIComponent(category)}`;
}
