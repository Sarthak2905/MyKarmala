/**
 * Date helpers for forms. The village runs on Indian Standard Time (UTC+5:30, no daylight saving),
 * so every date typed into an admin form is read as IST, whatever the server's own time zone is.
 */
const IST_OFFSET = "+05:30";
const DAY_MS = 24 * 60 * 60 * 1000;

/** True for a real calendar date written YYYY-MM-DD (rejects 2026-02-31, 2026-13-01, "2026-1-5"). */
export function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return y >= 2000 && y <= 2100 && probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
}

/** "2026-12-24" -> 00:00 IST (start) or 23:59:59.999 IST (end) as a Date. Returns null if it is not a real date. */
export function istDate(value: string, edge: "start" | "end"): Date | null {
  if (!isRealDate(value)) return null;
  const time = edge === "start" ? "00:00:00.000" : "23:59:59.999";
  return new Date(`${value}T${time}${IST_OFFSET}`);
}

/** "2026-12-24T09:30" (datetime-local input) -> Date in IST. Returns null if not valid. */
export function istDateTime(value: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!m || !isRealDate(m[1])) return null;
  return new Date(`${m[1]}T${m[2]}:${m[3]}:00.000${IST_OFFSET}`);
}

const pad = (n: number) => String(n).padStart(2, "0");

function istParts(date: Date) {
  const shifted = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  return { y: shifted.getUTCFullYear(), mo: shifted.getUTCMonth() + 1, d: shifted.getUTCDate(), h: shifted.getUTCHours(), mi: shifted.getUTCMinutes() };
}

/** Value for <input type="date"> in IST. */
export function toDateInput(iso: string | Date): string {
  const p = istParts(new Date(iso));
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
}

/** Value for <input type="datetime-local"> in IST. */
export function toDateTimeInput(iso: string | Date): string {
  const p = istParts(new Date(iso));
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

export const daysBetween = (a: Date, b: Date) => Math.floor((b.getTime() - a.getTime()) / DAY_MS);
