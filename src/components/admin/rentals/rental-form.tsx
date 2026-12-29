"use client";

import Link from "next/link";
import { GaonSelect } from "@/components/admin/gaon-select";
import { useActionState, useState } from "react";
import type { RentalFormState } from "@/actions/rental";
import { ImageUploader } from "@/components/admin/images/image-uploader";
import { Field, ariaFor, areaCls, inputCls, primaryBtn } from "@/components/admin/ui";
import { FUEL_TYPES, RENTAL_COMMERCIAL_TYPES, RENTAL_HOME_TYPES, RENTAL_LAYOUTS, RENTAL_TYPES, VEHICLE_KINDS } from "@/lib/constants";
import type { RentalDTO } from "@/types/rental";

type Props = { action: (prev: RentalFormState, data: FormData) => Promise<RentalFormState>; rental?: RentalDTO };

export function RentalForm({ action, rental }: Props) {
  const [state, formAction, pending] = useActionState<RentalFormState, FormData>(action, undefined);
  const [uploading, setUploading] = useState(false);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(rental);
  const status = v("status", rental?.status === "published" ? "published" : "draft");
  const unit = v("unit", rental?.unit ?? "month");
  const [typePicked, setTypePicked] = useState<string | null>(null);
  const type = typePicked ?? v("type", rental?.type ?? "");
  const [kindPicked, setKindPicked] = useState<string | null>(null);
  const hire = rental?.vehicleHire;
  const vehicleKind = kindPicked ?? v("vh_vehicleKind", hire?.vehicleKind ?? "");
  const isHome = (RENTAL_HOME_TYPES as readonly string[]).includes(type);
  const isCommercial = (RENTAL_COMMERCIAL_TYPES as readonly string[]).includes(type);
  const roadFacing = state?.values ? state.values.roadFacing === "on" : Boolean(rental?.roadFacing);
  const num = (n: number | null | undefined) => (typeof n === "number" ? String(n) : "");
  const availability = v("availability", rental?.availability ?? "available");

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="title" label="Title *" error={errors.title}>
          <input id="title" name="title" required maxLength={150} defaultValue={v("title", rental?.title)} className={inputCls} {...ariaFor(errors, "title")} />
        </Field>
        <Field id="type" label="Type *" error={errors.type}>
          <select id="type" name="type" required value={type} onChange={(e) => setTypePicked(e.target.value)} className={inputCls} {...ariaFor(errors, "type")}>
            <option value="" disabled>Select a type</option>
            {RENTAL_TYPES.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
          </select>
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="amount" label="Rent (₹) *" error={errors.amount} hint="Whole rupees, for example 5000.">
          <input id="amount" name="amount" inputMode="numeric" required defaultValue={v("amount", rental ? String(rental.amount) : "")} className={inputCls} {...ariaFor(errors, "amount")} />
        </Field>
        <Field id="unit" label="Per *" error={errors.unit}>
          <select key={unit} id="unit" name="unit" defaultValue={unit} className={inputCls}>
            <option value="month">Month</option>
            <option value="day">Day</option>
            <option value="trip">Trip</option>
          </select>
        </Field>
      </div>

      {isHome && (
        <Field id="layout" label="Layout" error={errors.layout}>
          <select key={v("layout", rental?.layout)} id="layout" name="layout" defaultValue={v("layout", rental?.layout)} className={inputCls}>
            <option value="">Not given</option>
            {RENTAL_LAYOUTS.map((l) => <option key={l} value={l}>{l === "bungalow" ? "Bungalow" : l}</option>)}
          </select>
        </Field>
      )}

      {isCommercial && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="areaSqft" label="Area (sq. ft)" error={errors.areaSqft}>
            <input id="areaSqft" name="areaSqft" inputMode="decimal" maxLength={12} defaultValue={v("areaSqft", num(rental?.areaSqft))} className={inputCls} {...ariaFor(errors, "areaSqft")} />
          </Field>
          <label className="flex items-center gap-2 self-end pb-3 text-sm font-medium text-ink"><input type="checkbox" name="roadFacing" defaultChecked={roadFacing} className="h-4 w-4" />Road facing</label>
        </div>
      )}

      {type === "vehicle" && (
        <fieldset className="grid gap-5 rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-semibold text-forest-800">Vehicle details</legend>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field id="vh_vehicleKind" label="Passenger or goods *" error={errors.vh_vehicleKind}>
              <select id="vh_vehicleKind" name="vh_vehicleKind" value={vehicleKind} onChange={(e) => setKindPicked(e.target.value)} className={inputCls} {...ariaFor(errors, "vh_vehicleKind")}>
                <option value="">Select</option>
                {VEHICLE_KINDS.map((k) => <option key={k.slug} value={k.slug}>{k.label}</option>)}
              </select>
            </Field>
            <Field id="vh_number" label="Vehicle number" error={errors.vh_number} hint="Shown to visitors with the last 4 characters hidden.">
              <input id="vh_number" name="vh_number" maxLength={20} defaultValue={v("vh_number", hire?.number)} className={inputCls} {...ariaFor(errors, "vh_number")} />
            </Field>
            <Field id="vh_model" label="Model" error={errors.vh_model}>
              <input id="vh_model" name="vh_model" maxLength={120} defaultValue={v("vh_model", hire?.model)} className={inputCls} {...ariaFor(errors, "vh_model")} />
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-4">
            {vehicleKind === "passenger" && (
              <>
                <Field id="vh_seats" label="Seats *" error={errors.vh_seats}>
                  <input id="vh_seats" name="vh_seats" inputMode="numeric" maxLength={3} defaultValue={v("vh_seats", num(hire?.seats))} className={inputCls} {...ariaFor(errors, "vh_seats")} />
                </Field>
                <Field id="vh_ac" label="AC" error={errors.vh_ac}>
                  <select key={v("vh_ac", hire?.ac)} id="vh_ac" name="vh_ac" defaultValue={v("vh_ac", hire?.ac)} className={inputCls}>
                    <option value="">Not given</option>
                    <option value="ac">AC</option>
                    <option value="non_ac">Non-AC</option>
                  </select>
                </Field>
              </>
            )}
            {vehicleKind === "goods" && (
              <Field id="vh_capacityKg" label="Load capacity (kg) *" error={errors.vh_capacityKg}>
                <input id="vh_capacityKg" name="vh_capacityKg" inputMode="numeric" maxLength={8} defaultValue={v("vh_capacityKg", num(hire?.capacityKg))} className={inputCls} {...ariaFor(errors, "vh_capacityKg")} />
              </Field>
            )}
            <Field id="vh_fuel" label="Fuel" error={errors.vh_fuel}>
              <select key={v("vh_fuel", hire?.fuel)} id="vh_fuel" name="vh_fuel" defaultValue={v("vh_fuel", hire?.fuel)} className={inputCls}>
                <option value="">Not given</option>
                {FUEL_TYPES.map((f) => <option key={f.slug} value={f.slug}>{f.label}</option>)}
              </select>
            </Field>
            <Field id="vh_driverExperienceYears" label="Driver experience (years)" error={errors.vh_driverExperienceYears}>
              <input id="vh_driverExperienceYears" name="vh_driverExperienceYears" inputMode="numeric" maxLength={2} defaultValue={v("vh_driverExperienceYears", num(hire?.driverExperienceYears))} className={inputCls} {...ariaFor(errors, "vh_driverExperienceYears")} />
            </Field>
          </div>
        </fieldset>
      )}

      <GaonSelect value={v("gaon", rental?.gaon ?? "")} error={errors.gaon} />

      <Field id="description" label="Description" error={errors.description} hint="Rooms, facilities, rules. Up to 2000 characters.">
        <textarea id="description" name="description" rows={5} maxLength={2000} defaultValue={v("description", rental?.description)} className={areaCls} {...ariaFor(errors, "description")} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="area" label="Area / locality" error={errors.area}>
          <input id="area" name="area" maxLength={120} defaultValue={v("area", rental?.area)} className={inputCls} {...ariaFor(errors, "area")} />
        </Field>
        <Field id="address" label="Address" error={errors.address}>
          <input id="address" name="address" maxLength={300} defaultValue={v("address", rental?.address)} className={inputCls} {...ariaFor(errors, "address")} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field id="contactName" label="Contact person" error={errors.contactName}>
          <input id="contactName" name="contactName" maxLength={120} defaultValue={v("contactName", rental?.contactName)} className={inputCls} {...ariaFor(errors, "contactName")} />
        </Field>
        <Field id="phone" label="Phone" error={errors.phone} hint="10-digit number. Phone or WhatsApp is needed to publish.">
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("phone", rental?.phone)} className={inputCls} {...ariaFor(errors, "phone")} />
        </Field>
        <Field id="whatsapp" label="WhatsApp" error={errors.whatsapp}>
          <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("whatsapp", rental?.whatsapp)} className={inputCls} {...ariaFor(errors, "whatsapp")} />
        </Field>
      </div>

      <div>
        <ImageUploader module="rentals" initial={rental?.images ?? []} onBusyChange={setUploading} />
        {errors.images && <p role="alert" className="mt-1 text-sm text-red-700">{errors.images}</p>}
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field id="availability" label="Availability" error={errors.availability}>
          <select key={availability} id="availability" name="availability" defaultValue={availability} className={inputCls}>
            <option value="available">Available</option>
            <option value="rented">Rented</option>
          </select>
        </Field>
        <Field id="status" label="Status" error={errors.status}>
          <select key={status} id="status" name="status" defaultValue={status} className={inputCls}>
            <option value="draft">Draft (not visible)</option>
            <option value="published">Published (visible)</option>
          </select>
        </Field>
        <Field id="slug" label="Web address" error={errors.slug} hint={isEdit ? "Changing this breaks old links." : "Empty = created from the title."}>
          <input id="slug" name="slug" maxLength={80} defaultValue={v("slug", rental?.slug)} className={inputCls} {...ariaFor(errors, "slug")} />
        </Field>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading} className={primaryBtn}>{pending ? "Saving…" : uploading ? "Uploading…" : isEdit ? "Save changes" : "Add listing"}</button>
        <Link href="/admin/rentals" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
