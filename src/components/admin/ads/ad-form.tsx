"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { AdFormState } from "@/actions/advertisement";
import { ImageUploader } from "@/components/admin/images/image-uploader";
import { Field, ariaFor, areaCls, inputCls, primaryBtn } from "@/components/admin/ui";
import { AD_PLACEMENTS, AD_PLACEMENT_LABELS } from "@/lib/constants";
import { toDateInput } from "@/lib/dates";
import type { AdvertisementDTO } from "@/types/advertisement";

type Props = { action: (prev: AdFormState, data: FormData) => Promise<AdFormState>; ad?: AdvertisementDTO };

export function AdForm({ action, ad }: Props) {
  const [state, formAction, pending] = useActionState<AdFormState, FormData>(action, undefined);
  const [uploading, setUploading] = useState(false);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(ad);
  const placement = v("placement", ad?.placement ?? "");

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="advertiserName" label="Advertiser name *" error={errors.advertiserName}>
          <input id="advertiserName" name="advertiserName" required maxLength={150} defaultValue={v("advertiserName", ad?.advertiserName)} className={inputCls} {...ariaFor(errors, "advertiserName")} />
        </Field>
        <Field id="businessName" label="Business name" error={errors.businessName} hint="Shown with the advertisement. Optional.">
          <input id="businessName" name="businessName" maxLength={150} defaultValue={v("businessName", ad?.businessName)} className={inputCls} {...ariaFor(errors, "businessName")} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="placement" label="Where it appears *" error={errors.placement}>
          <select key={placement} id="placement" name="placement" required defaultValue={placement} className={inputCls} {...ariaFor(errors, "placement")}>
            <option value="" disabled>Select a place</option>
            {AD_PLACEMENTS.map((p) => <option key={p} value={p}>{AD_PLACEMENT_LABELS[p]}</option>)}
          </select>
        </Field>
        <Field id="linkUrl" label="Link when clicked" error={errors.linkUrl} hint="Full address starting with https://. Optional.">
          <input id="linkUrl" name="linkUrl" type="url" inputMode="url" maxLength={500} defaultValue={v("linkUrl", ad?.linkUrl)} className={inputCls} {...ariaFor(errors, "linkUrl")} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Field id="startDate" label="Starts *" error={errors.startDate}>
          <input id="startDate" name="startDate" type="date" required defaultValue={v("startDate", ad ? toDateInput(ad.startDate) : "")} className={inputCls} {...ariaFor(errors, "startDate")} />
        </Field>
        <Field id="endDate" label="Ends (last day shown) *" error={errors.endDate}>
          <input id="endDate" name="endDate" type="date" required defaultValue={v("endDate", ad ? toDateInput(ad.endDate) : "")} className={inputCls} {...ariaFor(errors, "endDate")} />
        </Field>
        <Field id="amount" label="Amount agreed (₹) *" error={errors.amount} hint={ad && ad.paidAmount > 0 ? `Cannot be less than the ₹${ad.paidAmount.toLocaleString("en-IN")} already paid.` : "Whole rupees. Use 0 for a free advertisement."}>
          <input id="amount" name="amount" inputMode="numeric" required defaultValue={v("amount", ad ? String(ad.amount) : "")} className={inputCls} {...ariaFor(errors, "amount")} />
        </Field>
      </div>

      <div>
        <ImageUploader module="advertisements" initial={ad?.images ?? []} onBusyChange={setUploading} />
        <p className="mt-1 text-xs text-ink-soft">One banner picture. It is needed before the advertisement can go live.</p>
        {errors.images && <p role="alert" className="mt-1 text-sm text-red-700">{errors.images}</p>}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="contactNumber" label="Advertiser's phone" error={errors.contactNumber} hint="For you only. Never shown to visitors.">
          <input id="contactNumber" name="contactNumber" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("contactNumber", ad?.contactNumber)} className={inputCls} {...ariaFor(errors, "contactNumber")} />
        </Field>
        <Field id="notes" label="Private notes" error={errors.notes} hint="For you only. Never shown to visitors.">
          <textarea id="notes" name="notes" rows={2} maxLength={1000} defaultValue={v("notes", ad?.notes)} className={areaCls} {...ariaFor(errors, "notes")} />
        </Field>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading} className={primaryBtn}>{pending ? "Saving…" : uploading ? "Uploading…" : isEdit ? "Save changes" : "Add advertisement"}</button>
        <Link href="/admin/advertisements" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
