import type { BusinessStatus } from "@/types/business";
import type { ImageDTO } from "@/types/image";

export type YesNoUnknown = "yes" | "no" | "unknown";

export type LandDetails = {
  ctsNo: string;
  gatNo: string;
  gpHouseNo: string;
  naStatus: YesNoUnknown;
  ctsStatus: YesNoUnknown;
  areaName: string;
  plotType: string;
  areaSqft: number | null;
  length: number | null;
  width: number | null;
  ownership: string;
};

export type AgriDetails = {
  ownershipClass: string;
  gatNo: string;
  areaValue: number | null;
  areaUnit: string;
  sharing: string;
  irrigation: string;
  waterSources: string[];
  currentCrop: string;
  hasSevenTwelve: YesNoUnknown;
  hasEightA: YesNoUnknown;
};

export type VehicleDetails = {
  vehicleKind: string;
  wheels: number | null;
  /** The full registration number. Public pages receive it already masked (see maskVehicleNumber). */
  number: string;
  model: string;
  makeYear: number | null;
  registrationYear: number | null;
  fuel: string;
  hasLoan: YesNoUnknown;
  hasInsurance: YesNoUnknown;
  hasRcBook: YesNoUnknown;
};

export type FarmDetails = {
  kind: string;
  make: string;
  model: string;
  hp: number | null;
  makeYear: number | null;
  hoursUsed: number | null;
  ageYears: number | null;
  condition: string;
  groupSize: number | null;
  workKind: string;
};

export type ClassifiedDTO = {
  id: string;
  slug: string;
  category: string;
  categoryLabel: string;
  title: string;
  description: string;
  locality: string;
  gaon: string;
  ownerName: string;
  phone: string;
  whatsapp: string;
  price: number | null;
  negotiable: boolean;
  mapsUrl: string;
  land: LandDetails | null;
  agri: AgriDetails | null;
  vehicle: VehicleDetails | null;
  farm: FarmDetails | null;
  images: ImageDTO[];
  saleState: "available" | "sold";
  status: BusinessStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
