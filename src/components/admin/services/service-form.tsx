"use client";

import Link from "next/link";
import { GaonSelect } from "@/components/admin/gaon-select";
import { useActionState, useState } from "react";
import type { ServiceFormState } from "@/actions/service";
import { ImageUploader } from "@/components/admin/images/image-uploader";
import { SERVICE_CATEGORIES } from "@/lib/constants";
import type { ServiceDTO } from "@/types/service";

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
  action: (prev: ServiceFormState, data: FormData) => Promise<ServiceFormState>;
  service?: ServiceDTO;
};

export function ServiceForm({ action, service }: Props) {
  const [state, formAction, pending] = useActionState<ServiceFormState, FormData>(action, undefined);
  const [uploading, setUploading] = useState(false);
  const errors = state?.fieldErrors ?? {};
  // After a failed submit, show what the admin typed, not the saved values.
  // Selects get a `key` of their value: React resets uncontrolled selects after a form action and would not re-apply a changed defaultValue.
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(service);
  const aria = (key: string) => (errors[key] ? { "aria-invalid": true, "aria-describedby": `${key}-error` } : {});

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="providerName" name="Provider name *" error={errors.providerName}>
          <input id="providerName" name="providerName" required maxLength={150} defaultValue={v("providerName", service?.providerName)} className={input} {...aria("providerName")} />
        </Field>
        <Field id="category" name="Service type *" error={errors.category}>
          <select key={v("category", service?.category)} id="category" name="category" required defaultValue={v("category", service?.category)} className={input} {...aria("category")}>
            <option value="" disabled>Select a service type</option>
            {SERVICE_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </Field>
      </div>

      <Field id="description" name="Description" error={errors.description} hintText="What the provider does. Up to 2000 characters.">
        <textarea id="description" name="description" rows={5} maxLength={2000} defaultValue={v("description", service?.description)}
          className="w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-forest-500" {...aria("description")} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="phone" name="Phone" error={errors.phone} hintText="10-digit mobile number. Needed to publish (or add WhatsApp).">
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("phone", service?.phone)} className={input} {...aria("phone")} />
        </Field>
        <Field id="whatsapp" name="WhatsApp" error={errors.whatsapp} hintText="10-digit number, leave empty if none">
          <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" autoComplete="off" defaultValue={v("whatsapp", service?.whatsapp)} className={input} {...aria("whatsapp")} />
        </Field>
      </div>

      <GaonSelect value={v("gaon", service?.gaon ?? "")} error={errors.gaon} />

      <Field id="address" name="Address" error={errors.address}>
        <input id="address" name="address" maxLength={300} defaultValue={v("address", service?.address)} className={input} {...aria("address")} />
      </Field>

      <Field id="serviceAreas" name="Service areas" error={errors.serviceAreas} hintText="One per line or separated by commas. For example: जेऊर, केंदूर. Up to 20.">
        <textarea id="serviceAreas" name="serviceAreas" rows={3} defaultValue={v("serviceAreas", service?.serviceAreas.join("\n"))}
          className="w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-forest-500" {...aria("serviceAreas")} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="status" name="Status" error={errors.status}>
          <select key={v("status", service?.status === "published" ? "published" : "draft")} id="status" name="status" defaultValue={v("status", service?.status === "published" ? "published" : "draft")} className={input}>
            <option value="draft">Draft (not visible to visitors)</option>
            <option value="published">Published (visible to visitors)</option>
          </select>
        </Field>
        <Field id="slug" name="Web address" error={errors.slug} hintText={isEdit ? "Changing this breaks old links to the page." : "Leave empty to create it from the name."}>
          <input id="slug" name="slug" maxLength={80} defaultValue={v("slug", service?.slug)} className={input} {...aria("slug")} />
        </Field>
      </div>

      <div>
        <ImageUploader module="services" initial={service?.images ?? []} onBusyChange={setUploading} />
        {errors.images && <p id="images-error" role="alert" className="mt-1 text-sm text-red-700">{errors.images}</p>}
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading} className="h-11 rounded-lg bg-forest-800 px-6 font-medium text-white transition-colors hover:bg-forest-700 disabled:opacity-60">
          {pending ? "Saving…" : uploading ? "Uploading…" : isEdit ? "Save changes" : "Add service"}
        </button>
        <Link href="/admin/services" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
