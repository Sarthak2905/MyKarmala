import { AREAS } from "@/lib/constants";

/** The "which gaon" choice of a listing. Plain select, so it works inside any admin form. `key` makes React re-apply the value after a failed submit. */
export function GaonSelect({ value, error }: { value: string; error?: string }) {
  return (
    <div>
      <label htmlFor="gaon" className="mb-1.5 block text-sm font-medium text-ink">Village (गाव)</label>
      <select key={value} id="gaon" name="gaon" defaultValue={value} className="h-11 w-full rounded-lg border border-line px-3 outline-none focus:border-forest-500" aria-invalid={error ? true : undefined} aria-describedby={error ? "gaon-error" : undefined}>
        <option value="">Not chosen</option>
        {AREAS.map((a) => <option key={a.slug} value={a.slug}>{a.label}</option>)}
      </select>
      {error && <p id="gaon-error" role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
