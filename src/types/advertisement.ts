import type { AdPlacement } from "@/lib/constants";
import type { ImageDTO } from "@/types/image";

export type PaymentDTO = { id: string; amount: number; paidAt: string; method: string; note: string };

export type AdStatus = "draft" | "active" | "paused" | "expired";
export type PaymentStatus = "paid" | "unpaid" | "partial";

export type AdvertisementDTO = {
  id: string;
  advertiserName: string;
  businessName: string;
  images: ImageDTO[];
  linkUrl: string;
  placement: AdPlacement;
  startDate: string;
  endDate: string;
  amount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  payments: PaymentDTO[];
  /** The stored status. The status visitors and admins actually see also depends on the date window: see effectiveAdStatus(). */
  status: AdStatus;
  contactNumber: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

/** What a visitor may see of an ad: nothing private (no amounts, notes, contact). */
export type PublicAdDTO = { id: string; placement: AdPlacement; businessName: string; advertiserName: string; linkUrl: string; image: ImageDTO };
