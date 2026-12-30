const dateFmt = new Intl.DateTimeFormat("mr-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const stampFmt = new Intl.DateTimeFormat("mr-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const rupeeFmt = new Intl.NumberFormat("en-IN");

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatStamp = (iso: string) => stampFmt.format(new Date(iso));
export const rupee = (n: number) => `₹${rupeeFmt.format(n)}`;

const countFmt = new Intl.NumberFormat("en-IN");
/** 1248 -> "1,248". */
export const formatCount = (n: number) => countFmt.format(n);

/** True when `iso` is less than `withinMs` ago. `now` is only for tests. */
export const isRecent = (iso: string, withinMs: number, now: number = Date.now()) => now - new Date(iso).getTime() < withinMs;

/** "2 तासांपूर्वी", "काल", "3 दिवसांपूर्वी". Older than 30 days shows the date. `now` is only for tests. */
export function timeAgoMr(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return "आत्ताच";
  if (minutes < 60) return `${minutes} मिनिटांपूर्वी`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} तासांपूर्वी`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "काल";
  if (days <= 30) return `${days} दिवसांपूर्वी`;
  return formatDate(iso);
}