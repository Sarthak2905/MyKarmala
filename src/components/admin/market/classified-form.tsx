"use client";

import Link from "next/link";
import { GaonSelect } from "@/components/admin/gaon-select";
import { useActionState, useState, type ReactNode } from "react";
import type { ClassifiedFormState } from "@/actions/classified";
import { ImageUploader } from "@/components/admin/images/image-uploader";
import { Field, ariaFor, areaCls, inputCls, primaryBtn } from "@/components/admin/ui";
import {
  AGRI_OWNERSHIP_CLASSES, AREA_UNITS, CLASSIFIED_CATEGORIES, CLASSIFIED_STATES, FUEL_TYPES, IRRIGATION_TYPES, LAND_OWNERSHIPS, LIVESTOCK_KINDS, PLOT_TYPES, TOOL_CONDITIONS, SHARING_TYPES, VEHICLE_KINDS, VEHICLE_WHEELS, WATER_SOURCES,
} from "@/lib/constants";
import type { ClassifiedDTO } from "@/types/classified";

type Props = { action: (prev: ClassifiedFormState, data: FormData) => Promise<ClassifiedFormState>; item?: ClassifiedDTO };

const YES_NO = [["unknown", "Not known"], ["yes", "Yes"], ["no", "No"]] as const;
const CATEGORY_HELP: Record<string, string> = {
  land_residential: "A plot or house for living. Land record numbers are shown to visitors. Do not upload the 7/12 or property card.",
  land_commercial: "A shop space (gala) or open land for business.",
  land_agri: "Farm land. The 7/12 and 8-A extracts are only marked as available, never shown.",
  agri_tractor: "A tractor for sale. It appears in the farm section, not in Buy & Sell.",
  agri_tools: "A farm tool or implement (plough, sprayer, pump ...) for sale. Shown in the farm section.",
  agri_livestock: "Animals for sale (cow, buffalo, bull, goat ...). Shown in the farm section.",
  agri_labour: "Farm workers available for hire. The price is the daily wage per person. Shown in the farm section.",
  vehicle: "A vehicle for sale. The registration number is shown to visitors with its last four characters hidden. The RC book is only marked as available.",
};

export function ClassifiedForm({ action, item }: Props) {
  const [state, formAction, pending] = useActionState<ClassifiedFormState, FormData>(action, undefined);
  const [uploading, setUploading] = useState(false);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(item);
  const [picked, setPicked] = useState<string | null>(null);
  const category = picked ?? v("category", item?.category ?? "");
  const status = v("status", item?.status === "published" ? "published" : "draft");
  const saleState = v("saleState", item?.saleState ?? "available");
  const negotiable = state?.values ? state.values.negotiable === "on" : Boolean(item?.negotiable);
  const land = item?.land;
  const agri = item?.agri;
  const vehicle = item?.vehicle;
  const farm = item?.farm;
  const num = (n: number | null | undefined) => (typeof n === "number" ? String(n) : "");

  const select = (name: string, value: string, options: readonly (readonly [string, string])[], blank?: string) => (
    <select key={value} id={name} name={name} defaultValue={value} className={inputCls} {...ariaFor(errors, name)}>
      {blank !== undefined && <option value="">{blank}</option>}
      {options.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
    </select>
  );
  const input = (name: string, fallback: string, extra: { inputMode?: "numeric" | "decimal"; maxLength?: number } = {}) => (
    <input id={name} name={name} defaultValue={v(name, fallback)} maxLength={extra.maxLength ?? 60} inputMode={extra.inputMode} className={inputCls} {...ariaFor(errors, name)} />
  );
  const ynSelect = (name: string, fallback: string) => select(name, v(name, fallback), YES_NO);
  const group = (title: string, children: ReactNode) => (
    <fieldset className="grid gap-5 rounded-lg border border-line p-4"><legend className="px-1 text-sm font-semibold text-forest-800">{title}</legend>{children}</fieldset>
  );
  const water = new Set((state?.values?.agri_waterSources !== undefined ? state.values.agri_waterSources.split(",") : agri?.waterSources ?? []).filter(Boolean));

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <Field id="category" label="What is being sold? *" error={errors.category} hint={CATEGORY_HELP[category]}>
        <select id="category" name="category" required value={category} onChange={(e) => setPicked(e.target.value)} className={inputCls} {...ariaFor(errors, "category")}>
          <option value="" disabled>Select a category</option>
          {CLASSIFIED_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
        </select>
      </Field>

      {category && (
        <>
          <Field id="title" label="Title *" error={errors.title} hint="For example: 2 guntha plot near the bus stand.">
            <input id="title" name="title" required maxLength={150} defaultValue={v("title", item?.title)} className={inputCls} {...ariaFor(errors, "title")} />
          </Field>

          {category === "land_residential" && group("Land and house details", (
            <>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="land_gpHouseNo" label="Gram Panchayat house no." error={errors.land_gpHouseNo}>{input("land_gpHouseNo", land?.gpHouseNo ?? "")}</Field>
                <Field id="land_ctsNo" label="CTS no." error={errors.land_ctsNo}>{input("land_ctsNo", land?.ctsNo ?? "")}</Field>
                <Field id="land_gatNo" label="Gat no." error={errors.land_gatNo}>{input("land_gatNo", land?.gatNo ?? "")}</Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="land_naStatus" label="NA (non-agricultural)" error={errors.land_naStatus}>{ynSelect("land_naStatus", land?.naStatus ?? "unknown")}</Field>
                <Field id="land_ctsStatus" label="CTS record" error={errors.land_ctsStatus}>{ynSelect("land_ctsStatus", land?.ctsStatus ?? "unknown")}</Field>
                <Field id="land_areaSqft" label="Area (sq. ft)" error={errors.land_areaSqft}>{input("land_areaSqft", num(land?.areaSqft), { inputMode: "decimal", maxLength: 12 })}</Field>
              </div>
            </>
          ))}

          {category === "land_commercial" && group("Commercial space details", (
            <>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="land_plotType" label="Type *" error={errors.land_plotType}>{select("land_plotType", v("land_plotType", land?.plotType ?? ""), PLOT_TYPES.map((p) => [p.slug, p.label] as const), "Select")}</Field>
                <Field id="land_areaName" label="Area / locality" error={errors.land_areaName}>{input("land_areaName", land?.areaName ?? "", { maxLength: 120 })}</Field>
                <Field id="land_ownership" label="Ownership" error={errors.land_ownership}>{select("land_ownership", v("land_ownership", land?.ownership ?? ""), LAND_OWNERSHIPS.map((o) => [o.slug, o.label] as const), "Not given")}</Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="land_areaSqft" label="Area (sq. ft)" error={errors.land_areaSqft}>{input("land_areaSqft", num(land?.areaSqft), { inputMode: "decimal", maxLength: 12 })}</Field>
                <Field id="land_length" label="Length (ft)" error={errors.land_length}>{input("land_length", num(land?.length), { inputMode: "decimal", maxLength: 10 })}</Field>
                <Field id="land_width" label="Width / front (ft)" error={errors.land_width}>{input("land_width", num(land?.width), { inputMode: "decimal", maxLength: 10 })}</Field>
              </div>
            </>
          ))}

          {category === "land_agri" && group("Farm details", (
            <>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="agri_ownershipClass" label="Ownership class" error={errors.agri_ownershipClass}>{select("agri_ownershipClass", v("agri_ownershipClass", agri?.ownershipClass ?? ""), AGRI_OWNERSHIP_CLASSES.map((c) => [c.slug, c.label] as const), "Not given")}</Field>
                <Field id="agri_gatNo" label="Gat no." error={errors.agri_gatNo}>{input("agri_gatNo", agri?.gatNo ?? "")}</Field>
                <Field id="agri_sharing" label="Shared or independent" error={errors.agri_sharing}>{select("agri_sharing", v("agri_sharing", agri?.sharing ?? ""), SHARING_TYPES.map((s) => [s.slug, s.label] as const), "Not given")}</Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="agri_areaValue" label="Area *" error={errors.agri_areaValue}>{input("agri_areaValue", num(agri?.areaValue), { inputMode: "decimal", maxLength: 10 })}</Field>
                <Field id="agri_areaUnit" label="Unit *" error={errors.agri_areaUnit}>{select("agri_areaUnit", v("agri_areaUnit", agri?.areaUnit ?? "guntha"), AREA_UNITS.map((u) => [u.slug, u.label] as const))}</Field>
                <Field id="agri_irrigation" label="Land type *" error={errors.agri_irrigation}>{select("agri_irrigation", v("agri_irrigation", agri?.irrigation ?? ""), IRRIGATION_TYPES.map((t) => [t.slug, t.label] as const), "Select")}</Field>
              </div>
              <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <legend className="mb-1 text-sm font-medium text-ink">Water available</legend>
                {WATER_SOURCES.map((w) => (
                  <label key={w.slug} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" name="agri_waterSources" value={w.slug} defaultChecked={water.has(w.slug)} className="h-4 w-4" />{w.label}</label>
                ))}
              </fieldset>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="agri_currentCrop" label="Current crop" error={errors.agri_currentCrop}>{input("agri_currentCrop", agri?.currentCrop ?? "", { maxLength: 120 })}</Field>
                <Field id="agri_hasSevenTwelve" label="7/12 extract available" error={errors.agri_hasSevenTwelve}>{ynSelect("agri_hasSevenTwelve", agri?.hasSevenTwelve ?? "unknown")}</Field>
                <Field id="agri_hasEightA" label="8-A extract available" error={errors.agri_hasEightA}>{ynSelect("agri_hasEightA", agri?.hasEightA ?? "unknown")}</Field>
              </div>
            </>
          ))}

          {category.startsWith("agri_") && group("Farm details", (
            <div className="grid gap-5 sm:grid-cols-3">
              {category === "agri_tractor" && (
                <>
                  <Field id="farm_make" label="Make (company) *" error={errors.farm_make}>{input("farm_make", farm?.make ?? "", { maxLength: 80 })}</Field>
                  <Field id="farm_model" label="Model" error={errors.farm_model}>{input("farm_model", farm?.model ?? "", { maxLength: 80 })}</Field>
                  <Field id="farm_hp" label="Horse power (HP)" error={errors.farm_hp}>{input("farm_hp", num(farm?.hp), { inputMode: "numeric", maxLength: 3 })}</Field>
                  <Field id="farm_makeYear" label="Year of manufacture" error={errors.farm_makeYear}>{input("farm_makeYear", num(farm?.makeYear), { inputMode: "numeric", maxLength: 4 })}</Field>
                  <Field id="farm_hoursUsed" label="Hours used" error={errors.farm_hoursUsed}>{input("farm_hoursUsed", num(farm?.hoursUsed), { inputMode: "numeric", maxLength: 6 })}</Field>
                </>
              )}
              {category === "agri_tools" && (
                <>
                  <Field id="farm_kind" label="Tool *" error={errors.farm_kind} hint="For example: रोटाव्हेटर, फवारणी पंप">{input("farm_kind", farm?.kind ?? "", { maxLength: 80 })}</Field>
                  <Field id="farm_make" label="Make (company)" error={errors.farm_make}>{input("farm_make", farm?.make ?? "", { maxLength: 80 })}</Field>
                  <Field id="farm_condition" label="Condition" error={errors.farm_condition}>{select("farm_condition", v("farm_condition", farm?.condition ?? ""), TOOL_CONDITIONS.map((c) => [c.slug, c.label] as const), "Not given")}</Field>
                  <Field id="farm_makeYear" label="Year of manufacture" error={errors.farm_makeYear}>{input("farm_makeYear", num(farm?.makeYear), { inputMode: "numeric", maxLength: 4 })}</Field>
                </>
              )}
              {category === "agri_livestock" && (
                <>
                  <Field id="farm_kind" label="Kind of animal *" error={errors.farm_kind}>{select("farm_kind", v("farm_kind", farm?.kind ?? ""), LIVESTOCK_KINDS.map((k) => [k.slug, k.label] as const), "Select")}</Field>
                  <Field id="farm_make" label="Breed" error={errors.farm_make}>{input("farm_make", farm?.make ?? "", { maxLength: 80 })}</Field>
                  <Field id="farm_ageYears" label="Age (years)" error={errors.farm_ageYears}>{input("farm_ageYears", num(farm?.ageYears), { inputMode: "numeric", maxLength: 2 })}</Field>
                </>
              )}
              {category === "agri_labour" && (
                <>
                  <Field id="farm_workKind" label="Kind of work *" error={errors.farm_workKind} hint="For example: पेरणी, कापणी, फवारणी">{input("farm_workKind", farm?.workKind ?? "", { maxLength: 120 })}</Field>
                  <Field id="farm_groupSize" label="Number of workers *" error={errors.farm_groupSize}>{input("farm_groupSize", num(farm?.groupSize), { inputMode: "numeric", maxLength: 3 })}</Field>
                </>
              )}
            </div>
          ))}

          {category === "vehicle" && group("Vehicle details", (
            <>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="vehicle_vehicleKind" label="Passenger or goods *" error={errors.vehicle_vehicleKind}>{select("vehicle_vehicleKind", v("vehicle_vehicleKind", vehicle?.vehicleKind ?? ""), VEHICLE_KINDS.map((k) => [k.slug, k.label] as const), "Select")}</Field>
                <Field id="vehicle_wheels" label="Wheels *" error={errors.vehicle_wheels}>{select("vehicle_wheels", v("vehicle_wheels", num(vehicle?.wheels)), VEHICLE_WHEELS.map((w) => [String(w), `${w} चाकी`] as const), "Select")}</Field>
                <Field id="vehicle_number" label="Registration number *" error={errors.vehicle_number} hint="Shown to visitors with the last 4 characters hidden.">{input("vehicle_number", vehicle?.number ?? "", { maxLength: 20 })}</Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="vehicle_model" label="Model" error={errors.vehicle_model}>{input("vehicle_model", vehicle?.model ?? "", { maxLength: 120 })}</Field>
                <Field id="vehicle_makeYear" label="Year of manufacture" error={errors.vehicle_makeYear}>{input("vehicle_makeYear", num(vehicle?.makeYear), { inputMode: "numeric", maxLength: 4 })}</Field>
                <Field id="vehicle_registrationYear" label="Registration year" error={errors.vehicle_registrationYear}>{input("vehicle_registrationYear", num(vehicle?.registrationYear), { inputMode: "numeric", maxLength: 4 })}</Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-4">
                <Field id="vehicle_fuel" label="Fuel" error={errors.vehicle_fuel}>{select("vehicle_fuel", v("vehicle_fuel", vehicle?.fuel ?? ""), FUEL_TYPES.map((f) => [f.slug, f.label] as const), "Not given")}</Field>
                <Field id="vehicle_hasLoan" label="Loan on vehicle" error={errors.vehicle_hasLoan}>{ynSelect("vehicle_hasLoan", vehicle?.hasLoan ?? "unknown")}</Field>
                <Field id="vehicle_hasInsurance" label="Insurance" error={errors.vehicle_hasInsurance}>{ynSelect("vehicle_hasInsurance", vehicle?.hasInsurance ?? "unknown")}</Field>
                <Field id="vehicle_hasRcBook" label="RC book available" error={errors.vehicle_hasRcBook}>{ynSelect("vehicle_hasRcBook", vehicle?.hasRcBook ?? "unknown")}</Field>
              </div>
            </>
          ))}

          <div className="grid gap-5 sm:grid-cols-3">
            <Field id="price" label="Price (₹)" error={errors.price} hint="Whole rupees. Leave empty to show “call for price”.">
              <input id="price" name="price" inputMode="numeric" defaultValue={v("price", item?.price ? String(item.price) : "")} className={inputCls} {...ariaFor(errors, "price")} />
            </Field>
            <label className="flex items-center gap-2 self-end pb-3 text-sm font-medium text-ink"><input type="checkbox" name="negotiable" defaultChecked={negotiable} className="h-4 w-4" />Price is negotiable</label>
            <GaonSelect value={v("gaon", item?.gaon ?? "")} error={errors.gaon} />

            <Field id="locality" label="Street / locality" error={errors.locality}>
              <input id="locality" name="locality" maxLength={120} defaultValue={v("locality", item?.locality)} className={inputCls} {...ariaFor(errors, "locality")} />
            </Field>
          </div>

          <Field id="description" label="Description" error={errors.description} hint="Up to 3000 characters.">
            <textarea id="description" name="description" rows={5} maxLength={3000} defaultValue={v("description", item?.description)} className={areaCls} {...ariaFor(errors, "description")} />
          </Field>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field id="ownerName" label="Owner / seller name" error={errors.ownerName}>
              <input id="ownerName" name="ownerName" maxLength={120} defaultValue={v("ownerName", item?.ownerName)} className={inputCls} {...ariaFor(errors, "ownerName")} />
            </Field>
            <Field id="phone" label="Phone" error={errors.phone} hint="Phone or WhatsApp is needed to publish.">
              <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("phone", item?.phone)} className={inputCls} {...ariaFor(errors, "phone")} />
            </Field>
            <Field id="whatsapp" label="WhatsApp" error={errors.whatsapp}>
              <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("whatsapp", item?.whatsapp)} className={inputCls} {...ariaFor(errors, "whatsapp")} />
            </Field>
          </div>

          <Field id="mapsUrl" label="Google Maps link (location)" error={errors.mapsUrl} hint="Open the place in Google Maps, tap Share, paste the link.">
            <input id="mapsUrl" name="mapsUrl" type="url" inputMode="url" defaultValue={v("mapsUrl", item?.mapsUrl)} className={inputCls} {...ariaFor(errors, "mapsUrl")} />
          </Field>

          <div>
            <ImageUploader module="classifieds" initial={item?.images ?? []} onBusyChange={setUploading} />
            {errors.images && <p role="alert" className="mt-1 text-sm text-red-700">{errors.images}</p>}
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field id="saleState" label="Sale state" error={errors.saleState}>{select("saleState", saleState, CLASSIFIED_STATES.map((s) => [s, s === "sold" ? "Sold" : "Available"] as const))}</Field>
            <Field id="status" label="Status" error={errors.status}>{select("status", status, [["draft", "Draft (not visible)"], ["published", "Published (visible)"]])}</Field>
            <Field id="slug" label="Web address" error={errors.slug} hint={isEdit ? "Changing this breaks old links." : "Empty = created from the title."}>
              <input id="slug" name="slug" maxLength={80} defaultValue={v("slug", item?.slug)} className={inputCls} {...ariaFor(errors, "slug")} />
            </Field>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading || !category} className={primaryBtn}>{pending ? "Saving…" : uploading ? "Uploading…" : isEdit ? "Save changes" : "Add listing"}</button>
        <Link href="/admin/market" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
