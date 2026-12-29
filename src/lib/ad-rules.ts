import type { AdStatus, PaymentStatus } from "@/types/advertisement";

/** Pure business rules for advertisements, kept free of the database so they are easy to test. */

/** paid when the payments cover the amount (a free ad, amount 0, counts as paid), partial when some money came in, otherwise unpaid. */
export function derivePaymentStatus(amount: number, paid: number): PaymentStatus {
  if (paid >= amount) return "paid";
  return paid > 0 ? "partial" : "unpaid";
}

export const remainingAmount = (amount: number, paid: number) => Math.max(0, amount - paid);

/**
 * The status people see. An ad that is switched on (or paused) but whose end date has passed is "expired",
 * even though the stored value still says "active": nobody has to run a job for ads to stop showing.
 */
export function effectiveAdStatus(status: AdStatus, endDate: string | Date, now: Date = new Date()): AdStatus {
  if ((status === "active" || status === "paused") && new Date(endDate).getTime() < now.getTime()) return "expired";
  return status;
}

/** Which status changes an admin may make. "expired" is never chosen, it just happens. */
const ALLOWED: Record<AdStatus, readonly AdStatus[]> = {
  draft: ["active"],
  active: ["paused", "draft"],
  paused: ["active", "draft"],
  expired: ["draft"],
};
export function canChangeAdStatus(from: AdStatus, to: AdStatus): boolean {
  return ALLOWED[from]?.includes(to) ?? false;
}

export type ActivationCheck = { ok: true } | { ok: false; reason: string };

/** An ad can go live only when it has a banner and its window has not already ended. */
export function checkCanActivate(ad: { imageCount: number; endDate: string | Date }, now: Date = new Date()): ActivationCheck {
  if (ad.imageCount < 1) return { ok: false, reason: "Add a banner picture before activating this advertisement." };
  if (new Date(ad.endDate).getTime() < now.getTime()) return { ok: false, reason: "The end date has passed. Change the dates before activating." };
  return { ok: true };
}
