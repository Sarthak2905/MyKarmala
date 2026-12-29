"use client";

import { useActionState } from "react";
import type { PaymentFormState } from "@/actions/advertisement";
import { Field, ariaFor, inputCls, primaryBtn } from "@/components/admin/ui";
import { PAYMENT_METHODS } from "@/lib/constants";

const METHOD_LABELS: Record<(typeof PAYMENT_METHODS)[number], string> = { cash: "Cash", upi: "UPI", bank: "Bank transfer", other: "Other" };

export function PaymentForm({ action, remaining }: { action: (prev: PaymentFormState, data: FormData) => Promise<PaymentFormState>; remaining: number }) {
  const [state, formAction, pending] = useActionState<PaymentFormState, FormData>(action, undefined);
  const errors = state?.fieldErrors ?? {};
  const v = (key: string) => state?.values?.[key] ?? "";
  if (remaining <= 0) return <p className="text-sm text-forest-800">Fully paid. Nothing more to record.</p>;

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}
      {state?.saved && <p role="status" className="rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800">Payment recorded.</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="pay-amount" label="Amount received (₹) *" error={errors.amount} hint={`Up to ₹${remaining.toLocaleString("en-IN")} is still due.`}>
          <input id="pay-amount" name="amount" inputMode="numeric" required defaultValue={v("amount")} className={inputCls} {...ariaFor({ ...errors, "pay-amount": errors.amount ?? "" }, "pay-amount")} />
        </Field>
        <Field id="pay-method" label="Paid by *" error={errors.method}>
          <select key={v("method")} id="pay-method" name="method" defaultValue={v("method") || "cash"} className={inputCls}>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABELS[m]}</option>)}
          </select>
        </Field>
        <Field id="pay-note" label="Note" error={errors.note}>
          <input id="pay-note" name="note" maxLength={300} defaultValue={v("note")} className={inputCls} />
        </Field>
      </div>
      <div><button type="submit" disabled={pending} className={primaryBtn}>{pending ? "Saving…" : "Record payment"}</button></div>
    </form>
  );
}
