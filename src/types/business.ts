import type { ImageDTO } from "@/types/image";

export type CategoryDTO = { id: string; slug: string; name: string; sortOrder: number; isActive: boolean };

export type BusinessStatus = "draft" | "published" | "archived";

export type BusinessDTO = {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  description: string;
  ownerName: string;
  address: string;
  area: string;
  gaon: string;
  phone: string;
  whatsapp: string;
  openingHours: string;
  mapsUrl: string;
  images: ImageDTO[];
  status: BusinessStatus;
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Paged<T> = { items: T[]; total: number };
