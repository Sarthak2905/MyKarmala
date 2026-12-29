import type { BusinessStatus } from "@/types/business";
import type { ImageDTO } from "@/types/image";

export type NewsDTO = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  authorName: string;
  images: ImageDTO[];
  status: BusinessStatus;
  isFeatured: boolean;
  publishedAt: string | null;
  seoTitle: string;
  seoDescription: string;
  createdAt: string;
  updatedAt: string;
};
