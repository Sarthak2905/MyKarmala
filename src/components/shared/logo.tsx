import { site } from "@/lib/site";

/** The MyKarmala mark: a house with a leaf, and an orange swoosh underneath. Drawn as SVG so it stays sharp at any size and costs no extra download. */
export function LogoMark({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <path d="M7 38c-1-11 5-22 17-26 1 11-4 21-17 26Z" fill="#2e7d32" />
      <path d="M15 40c0-9 5-17 14-21 1 9-3 17-14 21Z" fill="#66bb6a" />
      <path d="M26 31 40 18l16 13" fill="none" stroke="#ee7a1c" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M31 30v13h18V30" fill="none" stroke="#ee7a1c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="37" y="34" width="5" height="5" rx="1" fill="#2e7d32" />
      <path d="M4 52c14 5 34 5 56-9-8 14-30 22-56 9Z" fill="#f59e0b" />
    </svg>
  );
}

/** Mark + Marathi name + the place. `compact` drops the place line for tight spaces. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark className={compact ? "h-9 w-9" : "h-12 w-12 sm:h-14 sm:w-14"} />
      <span className="flex flex-col leading-none">
        <span className={`font-extrabold text-forest-800 ${compact ? "text-xl" : "text-2xl sm:text-3xl"}`}>माय</span>
        <span className={`font-extrabold text-leaf-800 ${compact ? "text-xl" : "text-3xl sm:text-4xl"}`}>करमाळा</span>
        {!compact && <span className="mt-1 text-[11px] font-medium text-ink-soft">📍 {site.place}</span>}
      </span>
    </span>
  );
}