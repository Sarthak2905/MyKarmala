import { notFound } from "next/navigation";
import { addPaymentAction, removePaymentAction, updateAdAction } from "@/actions/advertisement";
import { AdForm } from "@/components/admin/ads/ad-form";
import { PaymentForm } from "@/components/admin/ads/payment-form";
import { ConfirmButton } from "@/components/admin/businesses/confirm-button";
import { Badge, ModuleNotice, adminPageFirst as first, dangerBtn } from "@/components/admin/ui";
import { remainingAmount } from "@/lib/ad-rules";
import { requirePermission } from "@/lib/auth/dal";
import { formatStamp, rupee } from "@/lib/format";
import { objectIdSchema } from "@/lib/validations/advertisement";
import { NotFoundError } from "@/server/errors";
import { getAdForAdmin } from "@/server/services/ad-service";

export const metadata = { title: "Edit advertisement" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePermission("advertisements:manage");
  const { id } = await params;
  const raw = await searchParams;
  if (!objectIdSchema.safeParse(id).success) notFound();
  let ad;
  try {
    ad = await getAdForAdmin(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  const remaining = remainingAmount(ad.amount, ad.paidAmount);

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <h1 className="text-2xl font-bold text-forest-900">Edit advertisement</h1>
        <ModuleNotice noun="Advertisement" notice={first(raw.notice)} error={first(raw.error)} />
      </div>
      <div className="rounded-xl border border-line bg-white p-6"><AdForm action={updateAdAction.bind(null, ad.id)} ad={ad} /></div>

      <section aria-label="Payments" className="rounded-xl border border-line bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-forest-900">Payments</h2>
          <div className="flex items-center gap-2 text-sm text-ink"><Badge value={ad.paymentStatus} />{rupee(ad.paidAmount)} paid of {rupee(ad.amount)}{remaining > 0 && <span className="text-ink-soft">· {rupee(remaining)} due</span>}</div>
        </div>

        {ad.payments.length > 0 && (
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
            {ad.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <span className="text-ink"><strong>{rupee(p.amount)}</strong> · {p.method} · {formatStamp(p.paidAt)}{p.note && <span className="text-ink-soft"> · {p.note}</span>}</span>
                <form action={removePaymentAction}>
                  <input type="hidden" name="id" value={ad.id} />
                  <input type="hidden" name="paymentId" value={p.id} />
                  <ConfirmButton message={`Remove the ${rupee(p.amount)} payment? Use this only to fix a mistake.`} className={dangerBtn}>Remove</ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5"><PaymentForm action={addPaymentAction.bind(null, ad.id)} remaining={remaining} /></div>
      </section>
    </div>
  );
}
