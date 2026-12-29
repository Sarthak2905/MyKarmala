import { formatDate } from "@/lib/format";

export function TopStrip() {
  return (
    <div className="border-b border-line bg-forest-50 text-sm text-ink-soft">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-start gap-x-6 gap-y-1 px-4 py-1.5 sm:px-6 lg:px-8">
        <span>{formatDate(new Date().toISOString())}</span>
      </div>
    </div>
  );
}
