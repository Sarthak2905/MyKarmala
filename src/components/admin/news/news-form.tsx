"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { NewsFormState } from "@/actions/news";
import { ImageUploader } from "@/components/admin/images/image-uploader";
import { Field, ariaFor, areaCls, inputCls, primaryBtn } from "@/components/admin/ui";
import { NEWS_CATEGORIES } from "@/lib/constants";
import type { NewsDTO } from "@/types/news";

type Props = { action: (prev: NewsFormState, data: FormData) => Promise<NewsFormState>; story?: NewsDTO };

export function NewsForm({ action, story }: Props) {
  const [state, formAction, pending] = useActionState<NewsFormState, FormData>(action, undefined);
  const [uploading, setUploading] = useState(false);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const isEdit = Boolean(story);
  const statusValue = v("status", story?.status === "published" ? "published" : "draft");
  const featured = state?.values ? state.values.isFeatured === "on" : Boolean(story?.isFeatured);

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}

      <Field id="title" label="Headline *" error={errors.title}>
        <input id="title" name="title" required maxLength={200} defaultValue={v("title", story?.title)} className={inputCls} {...ariaFor(errors, "title")} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="category" label="Category *" error={errors.category}>
          <select key={v("category", story?.category)} id="category" name="category" required defaultValue={v("category", story?.category)} className={inputCls} {...ariaFor(errors, "category")}>
            <option value="" disabled>Select a category</option>
            {NEWS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field id="authorName" label="Reporter / author" error={errors.authorName} hint="Shown under the headline. Optional.">
          <input id="authorName" name="authorName" maxLength={120} defaultValue={v("authorName", story?.authorName)} className={inputCls} {...ariaFor(errors, "authorName")} />
        </Field>
      </div>

      <Field id="summary" label="Short summary" error={errors.summary} hint="Shown in lists and search results. Up to 500 characters.">
        <textarea id="summary" name="summary" rows={3} maxLength={500} defaultValue={v("summary", story?.summary)} className={areaCls} {...ariaFor(errors, "summary")} />
      </Field>

      <Field id="body" label="Story" error={errors.body} hint="Plain text. A blank line starts a new paragraph.">
        <textarea id="body" name="body" rows={12} maxLength={50000} defaultValue={v("body", story?.body)} className={areaCls} {...ariaFor(errors, "body")} />
      </Field>

      <div>
        <ImageUploader module="news" initial={story?.images ?? []} onBusyChange={setUploading} />
        <p className="mt-1 text-xs text-ink-soft">The first picture is the cover. Up to 10.</p>
        {errors.images && <p role="alert" className="mt-1 text-sm text-red-700">{errors.images}</p>}
      </div>

      <details className="rounded-lg border border-line p-4" open={Boolean(errors.seoTitle || errors.seoDescription || errors.slug)}>
        <summary className="cursor-pointer text-sm font-medium text-ink">Search engine and web address (optional)</summary>
        <div className="mt-4 grid gap-5">
          <Field id="slug" label="Web address" error={errors.slug} hint={isEdit ? "Changing this breaks old links to the story." : "Leave empty to create it from the headline."}>
            <input id="slug" name="slug" maxLength={80} defaultValue={v("slug", story?.slug)} className={inputCls} {...ariaFor(errors, "slug")} />
          </Field>
          <Field id="seoTitle" label="Search title" error={errors.seoTitle} hint="Up to 70 characters. Empty uses the headline.">
            <input id="seoTitle" name="seoTitle" maxLength={70} defaultValue={v("seoTitle", story?.seoTitle)} className={inputCls} {...ariaFor(errors, "seoTitle")} />
          </Field>
          <Field id="seoDescription" label="Search description" error={errors.seoDescription} hint="Up to 170 characters. Empty uses the summary.">
            <textarea id="seoDescription" name="seoDescription" rows={2} maxLength={170} defaultValue={v("seoDescription", story?.seoDescription)} className={areaCls} {...ariaFor(errors, "seoDescription")} />
          </Field>
        </div>
      </details>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="status" label="Status" error={errors.status}>
          <select key={statusValue} id="status" name="status" defaultValue={statusValue} className={inputCls}>
            <option value="draft">Draft (not visible to visitors)</option>
            <option value="published">Published (visible to visitors)</option>
          </select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-3 text-sm text-ink">
          <input key={String(featured)} type="checkbox" name="isFeatured" defaultChecked={featured} className="h-4 w-4" />
          Feature on the homepage (lead story)
        </label>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading} className={primaryBtn}>{pending ? "Saving…" : uploading ? "Uploading…" : isEdit ? "Save changes" : "Add story"}</button>
        <Link href="/admin/news" className="grid h-11 place-items-center rounded-lg border border-line px-6 text-ink hover:border-forest-500">Cancel</Link>
      </div>
    </form>
  );
}
