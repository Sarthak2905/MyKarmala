import type { BusinessStatus } from "@/types/business";
import type { ImageDTO } from "@/types/image";

export type ServiceDTO = {
  id: string;
  slug: string;
  providerName: string;
  category: string;
  categoryLabel: string;
  description: string;
  phone: string;
  whatsapp: string;
  address: string;
  gaon: string;
  serviceAreas: string[];
  images: ImageDTO[];
  status: BusinessStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
