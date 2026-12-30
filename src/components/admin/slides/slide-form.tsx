"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { SlideFormState } from "@/actions/home-slide";
import { ImageUploader } from "@/components/admin/images/image-uploader";
import { Field, ariaFor, inputCls, primaryBtn } from "@/components/admin/ui";
import { MAX_SLIDES } from "@/lib/slide-limits";
import type { HomeSlideDTO } from "@/types/home-slide";

type Props = { action: (prev: SlideFormState, data: FormData) => Promise<SlideFormState>; item?: HomeSlideDTO };

export function SlideForm({ action, item }: Props) {
  const [state, formAction, pending] = useActionState<SlideFormState, FormData>(action, undefined);
  const [uploading, setUploading] = useState(false);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(item);
  const status = v("status", item?.status === "published" ? "published" : "draft");

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <Field id="title" label="Name *" error={errors.title} hint="Only for you and for screen readers. For example: करमाळ्याचे कमलाभवानी मंदिर">
        <input id="title" name="title" required maxLength={80} defaultValue={v("title", item?.title)} className={inputCls} {...ariaFor(errors, "title")} />
      </Field>

      <div>
        <ImageUploader module="slides" initial={item?.images ?? []} onBusyChange={setUploading} />
        <p className="mt-1 text-xs text-ink-soft">One wide (landscape) photo works best, for example 1280 × 720. Only the first picture is used.</p>
        {errors.images && <p role="alert" className="mt-1 text-sm text-red-700">{errors.images}</p>}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="sortOrder" label="Order" error={errors.sortOrder} hint="Smaller numbers come first.">
          <input id="sortOrder" name="sortOrder" inputMode="numeric" maxLength={4} defaultValue={v("sortOrder", String(item?.sortOrder ?? 100))} className={inputCls} {...ariaFor(errors, "sortOrder")} />
        </Field>
        <Field id="status" label="Status" error={errors.status} hint={`The slider shows at most ${MAX_SLIDES} published photos.`}>
          <select key={status} id="status" name="status" defaultValue={status} className={inputCls}>
            <option value="draft">Draft (not visible)</option>
            <option value="published">Published (visible)</option>
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading} className={primaryBtn}>{pending ? "Saving…" : uploading ? "Uploading…" : isEdit ? "Save changes" : "Add slide"}</button>
        <Link href="/admin/slides" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}