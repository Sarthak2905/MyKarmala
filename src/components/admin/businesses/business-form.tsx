"use client";

import Link from "next/link";
import { GaonSelect } from "@/components/admin/gaon-select";
import { useActionState, useState } from "react";
import type { BusinessFormState } from "@/actions/business";
import { ImageUploader } from "@/components/admin/images/image-uploader";
import type { BusinessDTO, CategoryDTO } from "@/types/business";

const input = "h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-forest-500";
const label = "mb-1.5 block text-sm font-medium text-ink";
const hint = "mt-1 text-xs text-ink-soft";

function Field({ id, name, children, error, hintText }: { id: string; name: string; children: React.ReactNode; error?: string; hintText?: string }) {
  return (
    <div>
      <label htmlFor={id} className={label}>{name}</label>
      {children}
      {hintText && !error && <p className={hint} id={`${id}-hint`}>{hintText}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

type Props = {
  action: (prev: BusinessFormState, data: FormData) => Promise<BusinessFormState>;
  categories: CategoryDTO[];
  business?: BusinessDTO;
};

export function BusinessForm({ action, categories, business }: Props) {
  const [state, formAction, pending] = useActionState<BusinessFormState, FormData>(action, undefined);
  const [uploading, setUploading] = useState(false);
  const errors = state?.fieldErrors ?? {};
  // After a failed submit, show what the admin typed, not the saved values.
  // Selects and the checkbox get a `key` of their value: React resets uncontrolled fields after a form action and would not re-apply a changed default.
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(business);
  const aria = (key: string) => (errors[key] ? { "aria-invalid": true, "aria-describedby": `${key}-error` } : {});

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" name="Business name *" error={errors.name}>
          <input id="name" name="name" required maxLength={150} defaultValue={v("name", business?.name)} className={input} {...aria("name")} />
        </Field>
        <Field id="categoryId" name="Category *" error={errors.categoryId}>
          <select key={v("categoryId", business?.categoryId)} id="categoryId" name="categoryId" required defaultValue={v("categoryId", business?.categoryId)} className={input} {...aria("categoryId")}>
            <option value="" disabled>Select a category</option>
            {categories.filter((c) => c.isActive || c.id === business?.categoryId).map((c) => <option key={c.id} value={c.id}>{c.name}{c.isActive ? "" : " (hidden)"}</option>)}
          </select>
        </Field>
      </div>

      <GaonSelect value={v("gaon", business?.gaon ?? "")} error={errors.gaon} />

      <Field id="description" name="Description" error={errors.description} hintText="Shown on the business page. Up to 2000 characters.">
        <textarea id="description" name="description" rows={5} maxLength={2000} defaultValue={v("description", business?.description)}
          className="w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-forest-500" {...aria("description")} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="ownerName" name="Owner name" error={errors.ownerName}>
          <input id="ownerName" name="ownerName" maxLength={120} defaultValue={v("ownerName", business?.ownerName)} className={input} {...aria("ownerName")} />
        </Field>
        <Field id="area" name="Area / locality" error={errors.area} hintText="For example: Main road, Jeur">
          <input id="area" name="area" maxLength={120} defaultValue={v("area", business?.area)} className={input} {...aria("area")} />
        </Field>
      </div>

      <Field id="address" name="Full address" error={errors.address}>
        <input id="address" name="address" maxLength={300} defaultValue={v("address", business?.address)} className={input} {...aria("address")} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="phone" name="Phone" error={errors.phone} hintText="10-digit mobile number">
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("phone", business?.phone)} className={input} {...aria("phone")} />
        </Field>
        <Field id="whatsapp" name="WhatsApp" error={errors.whatsapp} hintText="10-digit number, leave empty if none">
          <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("whatsapp", business?.whatsapp)} className={input} {...aria("whatsapp")} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="openingHours" name="Opening hours" error={errors.openingHours} hintText="For example: सकाळी ९ ते रात्री ८">
          <input id="openingHours" name="openingHours" maxLength={200} defaultValue={v("openingHours", business?.openingHours)} className={input} {...aria("openingHours")} />
        </Field>
        <Field id="mapsUrl" name="Google Maps link" error={errors.mapsUrl} hintText="Paste the Share link from Google Maps (https://…)">
          <input id="mapsUrl" name="mapsUrl" type="url" inputMode="url" defaultValue={v("mapsUrl", business?.mapsUrl)} className={input} {...aria("mapsUrl")} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="status" name="Status" error={errors.status}>
          <select key={v("status", business?.status === "published" ? "published" : "draft")} id="status" name="status" defaultValue={v("status", business?.status === "published" ? "published" : "draft")} className={input}>
            <option value="draft">Draft (not visible to visitors)</option>
            <option value="published">Published (visible to visitors)</option>
          </select>
        </Field>
        <Field id="slug" name="Web address" error={errors.slug} hintText={isEdit ? "Changing this breaks old links to the page." : "Leave empty to create it from the name."}>
          <input id="slug" name="slug" maxLength={80} defaultValue={v("slug", business?.slug)} className={input} {...aria("slug")} />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-sm text-ink">
        <input key={String(state?.values ? state.values.isFeatured === "on" : (business?.isFeatured ?? false))} type="checkbox" name="isFeatured" defaultChecked={state?.values ? state.values.isFeatured === "on" : (business?.isFeatured ?? false)} className="size-4 accent-forest-800" />
        Show as a featured business (listed first)
      </label>

      <div>
        <ImageUploader module="businesses" initial={business?.images ?? []} onBusyChange={setUploading} />
        {errors.images && <p id="images-error" role="alert" className="mt-1 text-sm text-red-700">{errors.images}</p>}
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading} className="h-11 rounded-lg bg-forest-800 px-6 font-medium text-white transition-colors hover:bg-forest-700 disabled:opacity-60">
          {pending ? "Saving…" : uploading ? "Uploading…" : isEdit ? "Save changes" : "Add business"}
        </button>
        <Link href="/admin/businesses" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
