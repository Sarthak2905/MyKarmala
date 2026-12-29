import { FUEL_TYPES, RENTAL_LAYOUTS, VEHICLE_KINDS } from "@/lib/constants";
import type { RentalDTO } from "@/types/rental";

/** Marathi text for a rental's extra details, as [label, value] rows. Empty values are left out. */
export function rentalDetailRows(r: RentalDTO): [string, string][] {
  const rows: [string, string | null][] = [];
  if (r.layout) rows.push(["प्रकार", (RENTAL_LAYOUTS as readonly string[]).includes(r.layout) ? (r.layout === "bungalow" ? "बंगला" : r.layout) : r.layout]);
  if (r.areaSqft) rows.push(["क्षेत्रफळ", `${r.areaSqft} चौ. फूट`]);
  if (r.roadFacing) rows.push(["रस्त्यालगत", "होय"]);
  const h = r.vehicleHire;
  if (h) {
    rows.push(["वाहन प्रकार", VEHICLE_KINDS.find((k) => k.slug === h.vehicleKind)?.label ?? null]);
    rows.push(["वाहन क्रमांक", h.number || null]);
    rows.push(["मॉडेल", h.model || null]);
    rows.push(["आसन क्षमता", h.seats ? `${h.seats}` : null]);
    rows.push(["AC", h.ac === "ac" ? "AC" : h.ac === "non_ac" ? "Non-AC" : null]);
    rows.push(["वाहन क्षमता", h.capacityKg ? `${h.capacityKg} किलो` : null]);
    rows.push(["इंधन", FUEL_TYPES.find((f) => f.slug === h.fuel)?.label ?? null]);
    rows.push(["चालकाचा अनुभव", typeof h.driverExperienceYears === "number" ? `${h.driverExperienceYears} वर्षे` : null]);
  }
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

export const VEHICLE_HIRE_DISCLAIMER = "गाडी भाडे व्यवहार करण्यापूर्वी वाहन, कागदपत्रे आणि दर स्वतः खात्री करून घ्या. या व्यवहारांना वेबसाईट जबाबदार नाही.";
