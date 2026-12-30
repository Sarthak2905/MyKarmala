import type { BusinessStatus } from "@/types/business";
import type { ImageDTO } from "@/types/image";

export type HomeSlideDTO = {
  id: string;
  title: string;
  images: ImageDTO[];
  sortOrder: number;
  status: BusinessStatus;
  createdAt: string;
  updatedAt: string;
};

/** What the public slider needs: a photo and a description of it. */
export type PublicSlide = { id: string; title: string; image: ImageDTO };