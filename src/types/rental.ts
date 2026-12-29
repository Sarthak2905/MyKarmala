import type { BusinessStatus } from "@/types/business";
import type { ImageDTO } from "@/types/image";

export type VehicleHireDetails = {
  vehicleKind: string;
  /** Public pages receive this already masked (see maskVehicleNumber). */
  number: string;
  model: string;
  seats: number | null;
  capacityKg: number | null;
  ac: string;
  fuel: string;
  driverExperienceYears: number | null;
};

export type RentalDTO = {
  id: string;
  slug: string;
  title: string;
  type: string;
  typeLabel: string;
  description: string;
  amount: number;
  unit: "month" | "day" | "trip";
  layout: string;
  areaSqft: number | null;
  roadFacing: boolean;
  vehicleHire: VehicleHireDetails | null;
  address: string;
  area: string;
  gaon: string;
  contactName: string;
  phone: string;
  whatsapp: string;
  images: ImageDTO[];
  availability: "available" | "rented";
  status: BusinessStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
