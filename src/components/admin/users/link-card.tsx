"use client";

import { useState } from "react";
import type { LinkResult } from "@/actions/user";
import { formatStamp } from "@/lib/format";

/** Shows a one-time setup link. It lives only in this component's state: reload the page and it is gone for good. */
export function LinkCard({ result, title }: { result: LinkResult; title: string }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(result.link);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }
  return (
    <div role="status" className="rounded-xl border border-forest-500 bg-forest-50 p-5">
      <h2 className="text-base font-bold text-forest-900">{title}</h2>
      <p className="mt-1 text-sm text-ink">Send this link to <strong>{result.email}</strong> privately (for example on WhatsApp). They choose their own password with it. It works once and expires on {formatStamp(result.expiresAt)}.</p>
      <p className="mt-1 text-sm font-medium text-red-700">It will not be shown again. Copy it now.</p>
      <input readOnly value={result.link} aria-label="Setup link" onFocus={(e) => e.currentTarget.select()} className="mt-3 h-11 w-full rounded-lg border border-line bg-white px-3 text-sm" />
      <div className="mt-3 flex items-center gap-3">
        <button type="button" onClick={copy} className="h-10 rounded-lg bg-forest-800 px-4 text-sm font-medium text-white hover:bg-forest-700">Copy link</button>
        {copied === "yes" && <span className="text-sm text-forest-800">Copied.</span>}
        {copied === "no" && <span className="text-sm text-red-700">Could not copy. Select the link and copy it by hand.</span>}
      </div>
    </div>
  );
}
