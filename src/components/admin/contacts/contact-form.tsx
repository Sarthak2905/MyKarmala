"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { ContactFormState } from "@/actions/contact";
import { GaonSelect } from "@/components/admin/gaon-select";
import { Field, ariaFor, inputCls, primaryBtn } from "@/components/admin/ui";
import { CONTACT_CATEGORIES } from "@/lib/constants";
import type { ContactDTO } from "@/types/contact";

type Props = { action: (prev: ContactFormState, data: FormData) => Promise<ContactFormState>; item?: ContactDTO };

export function ContactForm({ action, item }: Props) {
  const [state, formAction, pending] = useActionState<ContactFormState, FormData>(action, undefined);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(item);
  const category = v("category", item?.category ?? "");
  const status = v("status", item?.status === "published" ? "published" : "draft");

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="category" label="Type *" error={errors.category}>
          <select key={category} id="category" name="category" required defaultValue={category} className={inputCls} {...ariaFor(errors, "category")}>
            <option value="" disabled>Select a type</option>
            {CONTACT_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </Field>
        <Field id="name" label="Name *" error={errors.name} hint="For example: पोलीस स्टेशन, जेऊर">
          <input id="name" name="name" required maxLength={150} defaultValue={v("name", item?.name)} className={inputCls} {...ariaFor(errors, "name")} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="phone" label="Phone" error={errors.phone} hint="Short numbers such as 108 are fine.">
          <input id="phone" name="phone" inputMode="tel" maxLength={20} defaultValue={v("phone", item?.phone)} className={inputCls} {...ariaFor(errors, "phone")} />
        </Field>
        <Field id="phone2" label="Second phone" error={errors.phone2}>
          <input id="phone2" name="phone2" inputMode="tel" maxLength={20} defaultValue={v("phone2", item?.phone2)} className={inputCls} {...ariaFor(errors, "phone2")} />
        </Field>
      </div>

      <GaonSelect value={v("gaon", item?.gaon ?? "")} error={errors.gaon} />

      <Field id="address" label="Address" error={errors.address}>
        <input id="address" name="address" maxLength={300} defaultValue={v("address", item?.address)} className={inputCls} {...ariaFor(errors, "address")} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="openingHours" label="Hours" error={errors.openingHours} hint="For example: सोम-शनि 10 ते 6">
          <input id="openingHours" name="openingHours" maxLength={200} defaultValue={v("openingHours", item?.openingHours)} className={inputCls} {...ariaFor(errors, "openingHours")} />
        </Field>
        <Field id="mapsUrl" label="Google Maps link" error={errors.mapsUrl}>
          <input id="mapsUrl" name="mapsUrl" maxLength={2048} defaultValue={v("mapsUrl", item?.mapsUrl)} className={inputCls} {...ariaFor(errors, "mapsUrl")} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="sortOrder" label="Order" error={errors.sortOrder} hint="Smaller numbers come first inside a type.">
          <input id="sortOrder" name="sortOrder" inputMode="numeric" maxLength={4} defaultValue={v("sortOrder", String(item?.sortOrder ?? 100))} className={inputCls} {...ariaFor(errors, "sortOrder")} />
        </Field>
        <Field id="status" label="Status" error={errors.status}>
          <select key={status} id="status" name="status" defaultValue={status} className={inputCls}>
            <option value="draft">Draft (not visible)</option>
            <option value="published">Published (visible)</option>
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={primaryBtn}>{pending ? "Saving…" : isEdit ? "Save changes" : "Add contact"}</button>
        <Link href="/admin/contacts" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
