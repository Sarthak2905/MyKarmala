import Link from "next/link";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/admin/businesses/confirm-button";

/** Small building blocks shared by every admin module so the screens look and behave the same. */

export const inputCls = "h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-forest-500";
export const areaCls = "w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-forest-500";
export const smallBtn = "rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink hover:border-forest-500 hover:text-forest-800";
export const dangerBtn = "rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50";
export const primaryBtn = "h-11 rounded-lg bg-forest-800 px-6 font-medium text-white transition-colors hover:bg-forest-700 disabled:opacity-60";
export const addLinkCls = "inline-flex h-10 items-center gap-1.5 rounded-lg bg-forest-800 px-4 text-sm font-medium text-white hover:bg-forest-700";

export const statusBadge: Record<string, string> = {
  published: "bg-forest-50 text-forest-800",
  draft: "bg-saffron-soft text-ink",
  archived: "bg-gray-100 text-ink-soft",
  active: "bg-forest-50 text-forest-800",
  paused: "bg-saffron-soft text-ink",
  expired: "bg-gray-100 text-ink-soft",
  paid: "bg-forest-50 text-forest-800",
  partial: "bg-saffron-soft text-ink",
  unpaid: "bg-red-50 text-red-700",
  available: "bg-forest-50 text-forest-800",
  rented: "bg-gray-100 text-ink-soft",
  sold: "bg-gray-100 text-ink-soft",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge[value] ?? "bg-gray-100 text-ink-soft"}`}>{label ?? value}</span>;
}

export function Field({ id, label, children, error, hint }: { id: string; label: string; children: ReactNode; error?: string; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export const ariaFor = (errors: Record<string, string>, key: string) => (errors[key] ? { "aria-invalid": true as const, "aria-describedby": `${key}-error` } : {});

const COMMON_NOTICES: Record<string, string> = {
  created: "added.", updated: "saved.", published: "published.", unpublished: "moved back to draft.", archived: "archived.", restored: "restored as a draft.", deleted: "deleted permanently.",
};
const EXTRA_NOTICES: Record<string, string> = {
  featured: "Story marked as featured.", unfeatured: "Story is no longer featured.",
  rented: "Marked as rented.", sold: "Marked as sold.", available: "Marked as available.",
  activated: "Done. It is now active.", paused: "Advertisement paused.", drafted: "Moved back to draft.", payment_removed: "Payment removed.", deactivated: "Account deactivated. The person is signed out.",
};
const ERRORS: Record<string, string> = {
  notfound: "That item no longer exists.", conflict: "That change is not allowed right now.", forbidden: "You do not have permission to do this.",
  invalid: "Please check the values and try again.", failed: "Something went wrong. Please try again.",
};

/** The green/red message at the top of a list, driven by ?notice= and ?error= codes (never free text from the address). */
export function ModuleNotice({ noun, notice, error }: { noun: string; notice?: string; error?: string }) {
  if (error && ERRORS[error]) return <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{ERRORS[error]}</p>;
  const text = notice ? EXTRA_NOTICES[notice] ?? (COMMON_NOTICES[notice] ? `${noun} ${COMMON_NOTICES[notice]}` : undefined) : undefined;
  if (text) return <p role="status" className="mt-4 rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800">{text}</p>;
  return null;
}

type Act = (formData: FormData) => void | Promise<void>;

/** Publish / unpublish / archive / restore / delete buttons for one row. */
export function StatusActions({ id, status, name, editHref, changeStatus, remove, children }: {
  id: string; status: "draft" | "published" | "archived"; name: string; editHref: string; changeStatus: Act; remove: Act; children?: ReactNode;
}) {
  const move = (to: string, text: string, extra?: Record<string, string>) => (
    <form action={changeStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className={smallBtn}>{text}</button>
    </form>
  );
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {status !== "archived" && <Link href={editHref} className={smallBtn}>Edit</Link>}
      {children}
      {status === "draft" && move("published", "Publish")}
      {status === "published" && move("draft", "Unpublish")}
      {status !== "archived" && move("archived", "Archive")}
      {status === "archived" && move("draft", "Restore", { from: "archived" })}
      {status === "archived" && (
        <form action={remove}>
          <input type="hidden" name="id" value={id} />
          <ConfirmButton message={`Delete "${name}" permanently? This cannot be undone.`} className={dangerBtn}>Delete</ConfirmButton>
        </form>
      )}
    </div>
  );
}

export function EmptyRow({ children }: { children: ReactNode }) {
  return <p className="p-10 text-center text-sm text-ink-soft">{children}</p>;
}

export function TableShell({ caption, heads, children, minWidth = 720 }: { caption: string; heads: { label: string; right?: boolean }[]; children: ReactNode; minWidth?: number }) {
  return (
    <table className="w-full text-left text-sm" style={{ minWidth }}>
      <caption className="sr-only">{caption}</caption>
      <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
        <tr>{heads.map((h) => <th key={h.label} scope="col" className={`px-4 py-3 ${h.right ? "text-right" : ""}`}>{h.label}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-line">{children}</tbody>
    </table>
  );
}

export const adminPageFirst = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
