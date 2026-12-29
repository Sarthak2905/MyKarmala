import { AMBULANCE_TYPES, CHARGE_TYPES, DIAGNOSTIC_TESTS } from "@/lib/constants";

const label = <T extends { slug: string; label: string }>(list: readonly T[], slug: string) => list.find((i) => i.slug === slug)?.label ?? "";

export const testLabel = (slug: string) => label(DIAGNOSTIC_TESTS, slug) || slug;
export const ambulanceTypeLabel = (slug: string) => label(AMBULANCE_TYPES, slug);
export const chargeLabel = (type: string, note: string) => {
  const base = label(CHARGE_TYPES, type);
  return note ? (base ? `${base} (${note})` : note) : base;
};

/** schema.org type for each kind, used in the page's structured data. */
export const SCHEMA_TYPE: Record<string, string> = {
  clinic: "MedicalClinic",
  medical_store: "Pharmacy",
  diagnostic: "DiagnosticLab",
  ambulance: "MedicalBusiness",
};
