const palettes = [
  ["#c24e08", "#f6b987"],
  ["#17245a", "#ee7a1c"],
  ["#a64106", "#fbd9bb"],
  ["#2b3a7a", "#f6b987"],
];

/** Demo placeholder. Swap for next/image with Cloudinary URLs in Phase 4. */
export function PlaceholderImage({ tone = 0, className = "" }: { tone?: number; className?: string }) {
  const [a, b] = palettes[tone % palettes.length];
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} role="img" aria-label="नमुना चित्र">
      <svg className="absolute inset-0 h-full w-full opacity-20" viewBox="0 0 200 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 95 Q40 60 80 90 T160 80 T200 90 V120 H0Z" fill="#fff" />
        <path d="M0 108 Q50 82 100 104 T200 100 V120 H0Z" fill="#fff" opacity=".6" />
      </svg>
    </div>
  );
}
