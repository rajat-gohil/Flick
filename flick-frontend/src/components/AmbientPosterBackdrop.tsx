interface AmbientPosterBackdropProps {
  className?: string;
}

/**
 * Subtle atmospheric top poster mosaic that dissolves seamlessly into the page background.
 * Decorative only — preserves typography legibility in both light and dark appearances.
 */
interface AmbientCardBackdropProps {
  src: string;
  variant?: "split" | "wide";
  objectPosition?: string;
  className?: string;
}

/**
 * Softly masked, low-opacity photographic backdrop scoped to an action card.
 * Keeps copy legible on the left while echoing the card's purpose visually.
 */
export function AmbientCardBackdrop({
  src,
  variant = "split",
  objectPosition = "object-center",
  className = "",
}: AmbientCardBackdropProps) {
  const isWide = variant === "wide";
  return (
    <div
      aria-hidden="true"
      className={`apple-poster-backdrop-layer pointer-events-none absolute inset-0 overflow-hidden z-0 select-none ${className}`}
    >
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        className={`apple-card-backdrop ${
          isWide ? "apple-card-backdrop--wide" : "apple-card-backdrop--split"
        } w-full h-full object-cover ${objectPosition} scale-[1.02] transition-transform duration-700 ease-out group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-[1.02]`}
      />
      <div
        className={
          isWide
            ? "absolute inset-0 bg-gradient-to-r from-surface-secondary/72 via-surface-secondary/86 to-surface-secondary/68"
            : "absolute inset-0 bg-gradient-to-r from-surface/90 via-surface/52 to-transparent"
        }
      />
    </div>
  );
}

export default function AmbientPosterBackdrop({
  className = "",
}: AmbientPosterBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className={`apple-poster-backdrop-layer pointer-events-none absolute inset-x-0 top-0 h-[420px] sm:h-[520px] lg:h-[580px] overflow-hidden z-0 select-none ${className}`}
    >
      <img
        src="/cinema-backdrop.jpg"
        alt=""
        loading="eager"
        decoding="async"
        className="apple-poster-backdrop w-full h-full object-cover object-top scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/45 to-background" />
    </div>
  );
}
