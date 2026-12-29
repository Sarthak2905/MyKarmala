"use client";

import { useActionState } from "react";
import type { RateFormState } from "@/actions/rate";
import { Field, ariaFor, areaCls, inputCls, primaryBtn } from "@/components/admin/ui";
import type { GoldRateDTO } from "@/types/rate";

/** One screen, one click, every morning. Pre-filled with the last rates so only changed numbers are typed. */
export function RateForm({ action, last }: { action: (prev: RateFormState, data: FormData) => Promise<RateFormState>; last: GoldRateDTO | null }) {
  const [state, formAction, pending] = useActionState<RateFormState, FormData>(action, undefined);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string, fallback = "") => state?.values?.[key] ?? fallback;
  const needsConfirm = Boolean(errors.confirmLargeChange);

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}
      {state?.saved && <p role="status" className="rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800">Rates saved. They are now live on the website.</p>}

      <div className="grid gap-5 sm:grid-cols-3">
        <Field id="gold24" label="Gold 24 carat (₹ per 10 g) *" error={errors.gold24}>
          <input id="gold24" name="gold24" inputMode="decimal" required defaultValue={v("gold24", last ? String(last.gold24) : "")} className={inputCls} {...ariaFor(errors, "gold24")} />
        </Field>
        <Field id="gold22" label="Gold 22 carat (₹ per 10 g) *" error={errors.gold22}>
          <input id="gold22" name="gold22" inputMode="decimal" required defaultValue={v("gold22", last ? String(last.gold22) : "")} className={inputCls} {...ariaFor(errors, "gold22")} />
        </Field>
        <Field id="silverPerKg" label="Silver (₹ per kg) *" error={errors.silverPerKg}>
          <input id="silverPerKg" name="silverPerKg" inputMode="decimal" required defaultValue={v("silverPerKg", last ? String(last.silverPerKg) : "")} className={inputCls} {...ariaFor(errors, "silverPerKg")} />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="effectiveAt" label="Rate time (India time)" error={errors.effectiveAt} hint="Leave empty to use the current time.">
          <input id="effectiveAt" name="effectiveAt" type="datetime-local" defaultValue={v("effectiveAt")} className={inputCls} {...ariaFor(errors, "effectiveAt")} />
        </Field>
        <Field id="note" label="Note (optional)" error={errors.note}>
          <textarea id="note" name="note" rows={1} maxLength={300} defaultValue={v("note")} className={areaCls} {...ariaFor(errors, "note")} />
        </Field>
      </div>

      {needsConfirm && (
        <label className="flex items-start gap-2 rounded-lg border border-saffron-300 bg-saffron-soft p-3 text-sm text-ink">
          <input type="checkbox" name="confirmLargeChange" className="mt-0.5 h-4 w-4" />
          <span>{errors.confirmLargeChange}</span>
        </label>
      )}

      <div><button type="submit" disabled={pending} className={primaryBtn}>{pending ? "Saving…" : "Save today's rates"}</button></div>
    </form>
  );
}
