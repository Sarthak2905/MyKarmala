import type { BusinessStatus } from "@/types/business";

export type ContactDTO = {
  id: string;
  category: string;
  categoryLabel: string;
  name: string;
  phone: string;
  phone2: string;
  address: string;
  gaon: string;
  mapsUrl: string;
  openingHours: string;
  sortOrder: number;
  status: BusinessStatus;
  createdAt: string;
  updatedAt: string;
};
