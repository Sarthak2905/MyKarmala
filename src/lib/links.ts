const MAPS_HOSTS = new Set(["maps.app.goo.gl", "goo.gl", "g.page"]);

/** Only Google Maps style links are accepted for the "map" button, so the field cannot be used to link anywhere. */
export function isAllowedMapsUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (MAPS_HOSTS.has(host)) return true;
  const isGoogle = host === "google.com" || host.endsWith(".google.com") || host === "google.co.in" || host.endsWith(".google.co.in");
  return isGoogle && url.pathname.startsWith("/maps");
}

/** Re-check a stored URL at display time. Returns the URL or undefined. */
export function safeMapsUrl(value: string | undefined | null): string | undefined {
  return value && isAllowedMapsUrl(value) ? value : undefined;
}

/** Stored phone numbers are 10 digits (or empty). */
export const telUrl = (phone: string) => (/^\d{10}$/.test(phone) ? `tel:+91${phone}` : undefined);

export function whatsappUrl(number: string, text?: string): string | undefined {
  if (!/^\d{10}$/.test(number)) return undefined;
  const base = `https://wa.me/91${number}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** For important contacts, which may be short numbers (108) or landlines with an area code as well as mobiles. Digits only, never anything else in the link. */
export function dialUrl(number: string): string | undefined {
  if (/^\d{10}$/.test(number)) return `tel:+91${number}`;
  if (/^\+\d{10,13}$/.test(number) || /^\d{3,9}$/.test(number) || /^\d{11,13}$/.test(number)) return `tel:${number}`;
  return undefined;
}
