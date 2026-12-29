"use client";

import Link from "next/link";
import { GaonSelect } from "@/components/admin/gaon-select";
import { useActionState, useState } from "react";
import type { HealthFormState } from "@/actions/health";
import { ImageUploader } from "@/components/admin/images/image-uploader";
import { Field, ariaFor, areaCls, inputCls, primaryBtn } from "@/components/admin/ui";
import { AMBULANCE_TYPES, CHARGE_TYPES, DIAGNOSTIC_TESTS, HEALTH_KINDS } from "@/lib/constants";
import type { HealthDTO } from "@/types/health";

type Props = { action: (prev: HealthFormState, data: FormData) => Promise<HealthFormState>; item?: HealthDTO };

const KIND_HELP: Record<string, string> = {
  clinic: "A clinic, hospital or doctor. Add the doctor, the specialization and any government schemes accepted.",
  ambulance: "A private ambulance. The government ambulance (108) is always shown on the public page, do not add it here.",
  medical_store: "A medical store or pharmacy.",
  diagnostic: "A sonography, CT scan, MRI or blood and urine test centre.",
};

export function HealthForm({ action, item }: Props) {
  const [state, formAction, pending] = useActionState<HealthFormState, FormData>(action, undefined);
  const [uploading, setUploading] = useState(false);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(item);
  const [kindPicked, setKindPicked] = useState<string | null>(null);
  const kind = kindPicked ?? v("kind", item?.kind ?? "");
  const status = v("status", item?.status === "published" ? "published" : "draft");
  const chosenTests = new Set((state?.values?.tests !== undefined ? state.values.tests.split(",") : item?.tests ?? []).filter(Boolean));
  const open24 = state?.values ? state.values.open24x7 === "on" : Boolean(item?.open24x7);
  const list = (key: string, fallback: string[] | undefined) => (state?.values?.[key] !== undefined ? state.values[key] : (fallback ?? []).join(", "));

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <Field id="kind" label="Kind *" error={errors.kind} hint={KIND_HELP[kind]}>
        <select id="kind" name="kind" required value={kind} onChange={(e) => setKindPicked(e.target.value)} className={inputCls} {...ariaFor(errors, "kind")}>
          <option value="" disabled>Select a kind</option>
          {HEALTH_KINDS.map((k) => <option key={k.slug} value={k.slug}>{k.label}</option>)}
        </select>
      </Field>

      {kind && (
        <>
          <Field id="name" label={kind === "ambulance" ? "Service / vehicle name *" : kind === "medical_store" ? "Store name *" : kind === "diagnostic" ? "Centre name *" : "Hospital / clinic name *"} error={errors.name}>
            <input id="name" name="name" required maxLength={150} defaultValue={v("name", item?.name)} className={inputCls} {...ariaFor(errors, "name")} />
          </Field>

          {kind === "clinic" && (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="doctorName" label="Doctor name" error={errors.doctorName}>
                  <input id="doctorName" name="doctorName" maxLength={120} defaultValue={v("doctorName", item?.doctorName)} className={inputCls} {...ariaFor(errors, "doctorName")} />
                </Field>
                <Field id="specialization" label="Specialization" error={errors.specialization} hint="For example: Child specialist, Orthopedic.">
                  <input id="specialization" name="specialization" maxLength={150} defaultValue={v("specialization", item?.specialization)} className={inputCls} {...ariaFor(errors, "specialization")} />
                </Field>
              </div>
              <Field id="schemes" label="Government schemes accepted" error={errors.schemes} hint="Separate with commas, for example: Mahatma Phule Jan Arogya, Ayushman Bharat. Leave empty if none.">
                <input id="schemes" name="schemes" defaultValue={list("schemes", item?.schemes)} className={inputCls} {...ariaFor(errors, "schemes")} />
              </Field>
            </>
          )}

          {kind === "medical_store" && (
            <Field id="ownerName" label="Owner (proprietor)" error={errors.ownerName}>
              <input id="ownerName" name="ownerName" maxLength={120} defaultValue={v("ownerName", item?.ownerName)} className={inputCls} {...ariaFor(errors, "ownerName")} />
            </Field>
          )}

          {kind === "diagnostic" && (
            <fieldset className="rounded-lg border border-line p-4" aria-describedby={errors.tests ? "tests-error" : undefined}>
              <legend className="px-1 text-sm font-medium text-ink">Tests available *</legend>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                {DIAGNOSTIC_TESTS.map((t) => (
                  <label key={t.slug} className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" name="tests" value={t.slug} defaultChecked={chosenTests.has(t.slug)} className="h-4 w-4" />{t.label}
                  </label>
                ))}
              </div>
              {errors.tests && <p id="tests-error" role="alert" className="mt-2 text-sm text-red-700">{errors.tests}</p>}
            </fieldset>
          )}

          {kind === "ambulance" && (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="ambulanceType" label="Ambulance type *" error={errors.ambulanceType}>
                  <select key={v("ambulanceType", item?.ambulanceType)} id="ambulanceType" name="ambulanceType" defaultValue={v("ambulanceType", item?.ambulanceType ?? "regular")} className={inputCls} {...ariaFor(errors, "ambulanceType")}>
                    {AMBULANCE_TYPES.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
                  </select>
                </Field>
                <Field id="vehicleNumber" label="Vehicle number" error={errors.vehicleNumber} hint="For example MH42 AB 1234.">
                  <input id="vehicleNumber" name="vehicleNumber" maxLength={20} defaultValue={v("vehicleNumber", item?.vehicleNumber)} className={inputCls} {...ariaFor(errors, "vehicleNumber")} />
                </Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="driverName" label="Driver name" error={errors.driverName}>
                  <input id="driverName" name="driverName" maxLength={120} defaultValue={v("driverName", item?.driverName)} className={inputCls} {...ariaFor(errors, "driverName")} />
                </Field>
                <Field id="chargeType" label="Fare *" error={errors.chargeType}>
                  <select key={v("chargeType", item?.chargeType)} id="chargeType" name="chargeType" defaultValue={v("chargeType", item?.chargeType ?? "paid")} className={inputCls} {...ariaFor(errors, "chargeType")}>
                    {CHARGE_TYPES.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
                  </select>
                </Field>
                <Field id="chargeNote" label="Fare note" error={errors.chargeNote} hint="For example: per km rate.">
                  <input id="chargeNote" name="chargeNote" maxLength={200} defaultValue={v("chargeNote", item?.chargeNote)} className={inputCls} {...ariaFor(errors, "chargeNote")} />
                </Field>
              </div>
            </>
          )}

          <Field id="facilities" label={kind === "ambulance" ? "Facilities (oxygen, doctor…)" : "Facilities available"} error={errors.facilities} hint="Separate with commas, for example: Oxygen, ICU, 24 hour casualty.">
            <input id="facilities" name="facilities" defaultValue={list("facilities", item?.facilities)} className={inputCls} {...ariaFor(errors, "facilities")} />
          </Field>

          <Field id="description" label="Description" error={errors.description} hint="Up to 2000 characters.">
            <textarea id="description" name="description" rows={4} maxLength={2000} defaultValue={v("description", item?.description)} className={areaCls} {...ariaFor(errors, "description")} />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <GaonSelect value={v("gaon", item?.gaon ?? "")} error={errors.gaon} />

            <Field id="address" label="Address / location" error={errors.address}>
              <input id="address" name="address" maxLength={300} defaultValue={v("address", item?.address)} className={inputCls} {...ariaFor(errors, "address")} />
            </Field>
            <Field id="mapsUrl" label="Google Maps link" error={errors.mapsUrl} hint="Open the place in Google Maps, tap Share, paste the link.">
              <input id="mapsUrl" name="mapsUrl" type="url" inputMode="url" defaultValue={v("mapsUrl", item?.mapsUrl)} className={inputCls} {...ariaFor(errors, "mapsUrl")} />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="phone" label="Phone *" error={errors.phone} hint="10-digit number. Needed to publish.">
              <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("phone", item?.phone)} className={inputCls} {...ariaFor(errors, "phone")} />
            </Field>
            <Field id="whatsapp" label="WhatsApp" error={errors.whatsapp}>
              <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("whatsapp", item?.whatsapp)} className={inputCls} {...ariaFor(errors, "whatsapp")} />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="openingHours" label="Opening hours" error={errors.openingHours}>
              <input id="openingHours" name="openingHours" maxLength={200} defaultValue={v("openingHours", item?.openingHours)} className={inputCls} {...ariaFor(errors, "openingHours")} />
            </Field>
            <label className="flex items-center gap-2 self-end pb-3 text-sm font-medium text-ink">
              <input type="checkbox" name="open24x7" defaultChecked={open24} className="h-4 w-4" />Open 24 hours
            </label>
          </div>

          <div>
            <ImageUploader module="health" initial={item?.images ?? []} onBusyChange={setUploading} />
            {errors.images && <p role="alert" className="mt-1 text-sm text-red-700">{errors.images}</p>}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="status" label="Status" error={errors.status}>
              <select key={status} id="status" name="status" defaultValue={status} className={inputCls}>
                <option value="draft">Draft (not visible)</option>
                <option value="published">Published (visible)</option>
              </select>
            </Field>
            <Field id="slug" label="Web address" error={errors.slug} hint={isEdit ? "Changing this breaks old links." : "Empty = created from the name."}>
              <input id="slug" name="slug" maxLength={80} defaultValue={v("slug", item?.slug)} className={inputCls} {...ariaFor(errors, "slug")} />
            </Field>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading || !kind} className={primaryBtn}>{pending ? "Saving…" : uploading ? "Uploading…" : isEdit ? "Save changes" : "Add listing"}</button>
        <Link href="/admin/health" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
