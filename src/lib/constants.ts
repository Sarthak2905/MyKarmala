/** Shared domain constants. Labels are Marathi to match the public site. */

export const CONTENT_STATUSES = ["draft", "published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const SERVICE_CATEGORIES = [
  { slug: "electrician", label: "इलेक्ट्रिशियन" },
  { slug: "plumber", label: "प्लंबर" },
  { slug: "carpenter", label: "सुतारकाम" },
  { slug: "mechanic", label: "मेकॅनिक" },
  { slug: "painter", label: "रंगकाम" },
  { slug: "computer-repair", label: "कॉम्प्युटर दुरुस्ती" },
  { slug: "agriculture", label: "शेती सेवा" },
  { slug: "other", label: "इतर सेवा" },
] as const;
export const SERVICE_CATEGORY_SLUGS = SERVICE_CATEGORIES.map((c) => c.slug) as [string, ...string[]];

export const RENTAL_TYPES = [
  { slug: "house", label: "घर" },
  { slug: "flat", label: "फ्लॅट" },
  { slug: "shop", label: "दुकान / गाळा" },
  { slug: "open_land", label: "खुली जागा" },
  { slug: "construction", label: "बांधकाम" },
  { slug: "vehicle", label: "गाडी" },
  { slug: "event", label: "इव्हेंट साहित्य" },
  { slug: "other", label: "इतर" },
] as const;
export const RENTAL_TYPE_SLUGS = RENTAL_TYPES.map((t) => t.slug) as [string, ...string[]];
export const RENTAL_UNITS = ["month", "day", "trip"] as const;
/** House-like rentals get a room layout; commercial ones get an area; vehicles get the vehicle details. */
export const RENTAL_HOME_TYPES = ["house", "flat"] as const;
export const RENTAL_COMMERCIAL_TYPES = ["shop", "open_land", "construction"] as const;
export const RENTAL_LAYOUTS = ["1RK", "1BHK", "2BHK", "3BHK", "bungalow"] as const;
export const VEHICLE_KINDS = [
  { slug: "passenger", label: "प्रवासी" },
  { slug: "goods", label: "मालवाहतूक" },
] as const;
export const VEHICLE_KIND_SLUGS = VEHICLE_KINDS.map((k) => k.slug) as [string, ...string[]];
export const FUEL_TYPES = [
  { slug: "petrol", label: "पेट्रोल" },
  { slug: "diesel", label: "डिझेल" },
  { slug: "cng", label: "CNG" },
  { slug: "lpg", label: "LPG" },
  { slug: "electric", label: "इलेक्ट्रिक" },
] as const;
export const FUEL_SLUGS = FUEL_TYPES.map((f) => f.slug) as [string, ...string[]];
export const RENTAL_AVAILABILITY = ["available", "rented"] as const;

export const AD_PLACEMENTS = [
  "homepage_banner",
  "homepage_featured",
  "business_category",
  "sponsored_business",
  "news_page",
] as const;
export type AdPlacement = (typeof AD_PLACEMENTS)[number];
export const PAYMENT_STATUSES = ["paid", "unpaid", "partial"] as const;
export const AD_STATUSES = ["draft", "active", "paused", "expired"] as const;

/** Every section of the website that is made of stories. Each one is a filter of /news (see SECTION_LINKS in site.ts). */
export const NEWS_CATEGORIES = [
  "गावातील घडामोडी",
  "सूचना",
  "शिक्षण",
  "क्रीडा",
  "योगा",
  "आरोग्य",
  "पर्यटन",
  "शेती",
  "कृषी यशोगाथा",
  "शेती सल्ला",
  "सांस्कृतिक",
  "शासकीय",
  "वाचकांचा कट्टा",
  "कविता",
  "जयंती",
  "तालुक्यातील कार्यक्रम",
  "वाहतूक",
  "इतर",
] as const;

/** Initial business categories (same as the homepage chips). Seeded per village. */
export const DEFAULT_BUSINESS_CATEGORIES = [
  { slug: "grocery", name: "किराणा" },
  { slug: "medical", name: "मेडिकल" },
  { slug: "jewellery", name: "सोनार" },
  { slug: "clothing", name: "कपडे" },
  { slug: "restaurants", name: "हॉटेल" },
  { slug: "mobile", name: "मोबाईल" },
  { slug: "hardware", name: "हार्डवेअर" },
  { slug: "farm-supplies", name: "शेती साहित्य" },
  { slug: "electronics", name: "इलेक्ट्रॉनिक्स" },
  { slug: "agriculture", name: "शेती सेवा" },
  { slug: "education", name: "शिक्षण" },
  { slug: "other", name: "इतर" },
] as const;

export const AD_PLACEMENT_LABELS: Record<(typeof AD_PLACEMENTS)[number], string> = {
  homepage_banner: "Homepage banner (top of the homepage)",
  homepage_featured: "Homepage sidebar",
  business_category: "Businesses page",
  sponsored_business: "Sponsored business (top of business pages)",
  news_page: "News pages",
};
export const PAYMENT_METHODS = ["cash", "upi", "bank", "other"] as const;

// ---------- health (Arogya) ----------
export const HEALTH_KINDS = [
  { slug: "clinic", label: "दवाखाना / डॉक्टर" },
  { slug: "ambulance", label: "अँब्युलन्स" },
  { slug: "medical_store", label: "मेडिकल" },
  { slug: "diagnostic", label: "तपासणी केंद्र" },
] as const;
export const HEALTH_KIND_SLUGS = HEALTH_KINDS.map((k) => k.slug) as [string, ...string[]];
export const DIAGNOSTIC_TESTS = [
  { slug: "sonography", label: "सोनोग्राफी" },
  { slug: "ct_scan", label: "CT Scan" },
  { slug: "mri", label: "MRI" },
  { slug: "blood_urine", label: "रक्त / लघवी तपासणी" },
  { slug: "xray", label: "X-Ray" },
  { slug: "other", label: "इतर तपासण्या" },
] as const;
export const DIAGNOSTIC_TEST_SLUGS = DIAGNOSTIC_TESTS.map((t) => t.slug) as [string, ...string[]];
export const AMBULANCE_TYPES = [
  { slug: "regular", label: "रेग्युलर" },
  { slug: "cardiac", label: "कार्डियाक" },
] as const;
export const AMBULANCE_TYPE_SLUGS = AMBULANCE_TYPES.map((t) => t.slug) as [string, ...string[]];
export const CHARGE_TYPES = [
  { slug: "free", label: "मोफत" },
  { slug: "paid", label: "शुल्क आकारले जाईल" },
] as const;
export const CHARGE_TYPE_SLUGS = CHARGE_TYPES.map((t) => t.slug) as [string, ...string[]];
/** The government ambulance number is a fixed national number, not a record that can be edited or deleted. */
export const GOVT_AMBULANCE_NUMBER = "108";

// ---------- classifieds (Kharedi-Vikri) ----------
/** Sold on /market. */
export const MARKET_CATEGORIES = [
  { slug: "land_residential", label: "निवासी जागा" },
  { slug: "land_commercial", label: "व्यावसायिक जागा" },
  { slug: "land_agri", label: "शेतजमीन" },
  { slug: "vehicle", label: "वाहन" },
] as const;
/** The separate farm section (/agriculture): tractors, tools, animals and farm labour. */
export const FARM_CATEGORIES = [
  { slug: "agri_tractor", label: "ट्रॅक्टर" },
  { slug: "agri_tools", label: "औजारे" },
  { slug: "agri_livestock", label: "जनावरे" },
  { slug: "agri_labour", label: "शेतमजूर" },
] as const;
export const CLASSIFIED_CATEGORIES = [...MARKET_CATEGORIES, ...FARM_CATEGORIES] as const;
export const MARKET_CATEGORY_SLUGS: readonly string[] = MARKET_CATEGORIES.map((c) => c.slug);
export const FARM_CATEGORY_SLUGS: readonly string[] = FARM_CATEGORIES.map((c) => c.slug);
export const LIVESTOCK_KINDS = [
  { slug: "cow", label: "गाय" },
  { slug: "buffalo", label: "म्हैस" },
  { slug: "bull", label: "बैल" },
  { slug: "goat", label: "शेळी" },
  { slug: "sheep", label: "मेंढी" },
  { slug: "poultry", label: "कोंबड्या" },
  { slug: "other", label: "इतर" },
] as const;
export const LIVESTOCK_SLUGS = LIVESTOCK_KINDS.map((k) => k.slug) as unknown as readonly [string, ...string[]];
export const TOOL_CONDITIONS = [
  { slug: "new", label: "नवीन" },
  { slug: "used", label: "वापरलेले" },
] as const;
export const TOOL_CONDITION_SLUGS = TOOL_CONDITIONS.map((c) => c.slug) as unknown as readonly [string, ...string[]];
export const CLASSIFIED_CATEGORY_SLUGS = CLASSIFIED_CATEGORIES.map((c) => c.slug) as [string, ...string[]];
export const CLASSIFIED_STATES = ["available", "sold"] as const;
export const YES_NO_UNKNOWN = ["yes", "no", "unknown"] as const;
export const PLOT_TYPES = [
  { slug: "gala", label: "गाळा" },
  { slug: "open", label: "खुली जागा" },
] as const;
export const PLOT_TYPE_SLUGS = PLOT_TYPES.map((t) => t.slug) as [string, ...string[]];
export const LAND_OWNERSHIPS = [
  { slug: "owned", label: "स्वतःची मालकी" },
  { slug: "government", label: "शासकीय" },
] as const;
export const LAND_OWNERSHIP_SLUGS = LAND_OWNERSHIPS.map((o) => o.slug) as [string, ...string[]];
export const AREA_UNITS = [
  { slug: "acre", label: "एकर" },
  { slug: "guntha", label: "गुंठे" },
  { slug: "hectare", label: "हेक्टर" },
] as const;
export const AREA_UNIT_SLUGS = AREA_UNITS.map((u) => u.slug) as [string, ...string[]];
export const AGRI_OWNERSHIP_CLASSES = [
  { slug: "1", label: "वर्ग १ (भोगवटादार १)" },
  { slug: "2", label: "वर्ग २ (भोगवटादार २)" },
] as const;
export const AGRI_OWNERSHIP_CLASS_SLUGS = AGRI_OWNERSHIP_CLASSES.map((c) => c.slug) as [string, ...string[]];
export const IRRIGATION_TYPES = [
  { slug: "bagayati", label: "बागायती" },
  { slug: "jirayati", label: "जिरायती" },
] as const;
export const IRRIGATION_SLUGS = IRRIGATION_TYPES.map((t) => t.slug) as [string, ...string[]];
export const WATER_SOURCES = [
  { slug: "bore", label: "बोअर" },
  { slug: "well", label: "विहीर" },
  { slug: "other", label: "इतर" },
] as const;
export const WATER_SOURCE_SLUGS = WATER_SOURCES.map((w) => w.slug) as [string, ...string[]];
export const SHARING_TYPES = [
  { slug: "independent", label: "स्वतंत्र" },
  { slug: "shared", label: "सामाईक" },
] as const;
export const SHARING_SLUGS = SHARING_TYPES.map((s) => s.slug) as [string, ...string[]];
export const VEHICLE_WHEELS = [2, 3, 4, 6, 10, 12] as const;

/**
 * Places (gaon) in the taluka, so a visitor can say "rentals in Jeur" instead of searching a whole taluka.
 * The list is the owner's. To add a place, add one line here; nothing else needs to change.
 */
export const AREAS = [
  { slug: "karmala", label: "करमाळा शहर" },
  { slug: "jeur", label: "जेऊर" },
  { slug: "tembhurni", label: "टेंभुर्णी" },
  { slug: "kem", label: "केम" },
  { slug: "korti", label: "कोर्टी" },
  { slug: "mangi", label: "मांगी" },
  { slug: "pondhwadi", label: "पोंधवडी" },
  { slug: "wangi", label: "वांगी" },
  { slug: "shetphal", label: "शेटफळ" },
  { slug: "kandar", label: "कंदर" },
  { slug: "other", label: "इतर गाव" },
] as const;
export const AREA_SLUGS = AREAS.map((a) => a.slug) as unknown as readonly [string, ...string[]];
export const areaLabel = (slug: string | undefined | null): string => AREAS.find((a) => a.slug === slug)?.label ?? "";
/** "जेऊर · Main road" from the chosen place and the free-text street/locality. Either part may be empty. */
export const placeText = (gaon: string | undefined, detail: string | undefined): string => [areaLabel(gaon), detail?.trim()].filter(Boolean).join(" · ");

/** Important public numbers (tehsil, police, hospital, electricity, bus depot, railway ...). Shown in this order. */
export const CONTACT_CATEGORIES = [
  { slug: "tehsil", label: "तहसील कार्यालय" },
  { slug: "police", label: "पोलीस स्टेशन" },
  { slug: "hospital", label: "ग्रामीण रुग्णालय" },
  { slug: "electricity", label: "महावितरण" },
  { slug: "st_depot", label: "एस.टी. आगार" },
  { slug: "railway", label: "रेल्वे स्टेशन" },
  { slug: "panchayat", label: "पंचायत समिती / ग्रामपंचायत" },
  { slug: "other", label: "इतर" },
] as const;
export const CONTACT_CATEGORY_SLUGS = CONTACT_CATEGORIES.map((c) => c.slug) as unknown as readonly [string, ...string[]];

/** The reading corner (वाचन कट्टा) is these news categories together. */
export const READING_CATEGORIES = ["वाचकांचा कट्टा", "कविता", "जयंती", "तालुक्यातील कार्यक्रम"] as const;
/** Farm news and advice, shown on the farm page. */
export const FARM_NEWS_CATEGORIES = ["शेती", "कृषी यशोगाथा", "शेती सल्ला"] as const;
