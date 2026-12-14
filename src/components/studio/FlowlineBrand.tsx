import { useId } from 'react';

type FlowlineMarkProps = {
  /** Mark width in px (height follows the 64:24 viewBox ratio). */
  size?: number;
  className?: string;
  /** Accessible label; omit for a purely decorative mark. */
  label?: string;
};

type FlowlineLockupProps = {
  /** Mark width in px. */
  size?: number;
  className?: string;
  /** Show the Chinese tagline under the wordmark. Default true. */
  showTagline?: boolean;
  /** Also show the English micro-copy under the tagline. Default false. */
  showEnglish?: boolean;
};

/**
 * Flowline 「海与光」 mark: one continuous flow line (smooth Bézier) passing
 * through three nodes and resolving into a play triangle at the end.
 * The line and triangle are driven by `currentColor`; the nodes carry the
 * signal amber. No external assets.
 */
export function FlowlineMark({ size = 44, className, label }: FlowlineMarkProps) {
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg
      width={size}
      height={(size * 24) / 64}
      viewBox="0 0 64 24"
      fill="none"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--studio-fjord)" />
          <stop offset="42%" stopColor="var(--studio-dusk)" />
          <stop offset="74%" stopColor="var(--studio-ember)" />
          <stop offset="100%" stopColor="var(--studio-gold)" />
        </linearGradient>
      </defs>
      {/* Continuous flow line: sea swell rising, dipping, then levelling
          into the play head. Sunset gradient: water -> dusk -> fire -> gold. */}
      <path
        d="M3 15 C10 6, 18 6, 24 12 C30 18, 38 18, 44 12 C47.5 8.5, 50.5 9, 53.5 12"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Three nodes on the line — intent, routing, settlement. */}
      <circle cx="13.9" cy="7.9" r="4.6" fill="var(--studio-dusk)" opacity="0.2" />
      <circle cx="34" cy="16.5" r="5.2" fill="var(--studio-ember)" opacity="0.2" />
      <circle cx="44" cy="12" r="4.6" fill="var(--studio-gold)" opacity="0.22" />
      <circle cx="13.9" cy="7.9" r="2.5" fill="var(--studio-dusk)" />
      <circle cx="34" cy="16.5" r="2.9" fill="var(--studio-ember)" />
      <circle cx="44" cy="12" r="2.5" fill="var(--studio-gold)" />
      {/* The line resolves into a play triangle, same colour as the line. */}
      <path d="M54 6.2 L62 12 L54 17.8 Z" fill="var(--studio-gold)" />
    </svg>
  );
}

/**
 * Full lockup: mark + ONEFLOW wordmark (0.32em tracking) + tagline.
 * Colour is inherited via `currentColor`, so callers set the text colour
 * (e.g. foam on the splash, studio text in the sidebar).
 */
export function FlowlineLockup({
  size = 46,
  className,
  showTagline = true,
  showEnglish = false,
}: FlowlineLockupProps) {
  return (
    <span className={`inline-flex items-center gap-3 ${className ?? ''}`}>
      <FlowlineMark size={size} className="shrink-0" />
      <span className="min-w-0 leading-none">
        <span
          className="block text-[0.95rem] font-bold uppercase"
          style={{ letterSpacing: '0.32em' }}
        >
          OneFlow
        </span>
        {showTagline ? (
          <span className="mt-1.5 block text-xs font-medium opacity-70">
            一句话，一条片。
          </span>
        ) : null}
        {showEnglish ? (
          <span
            className="mt-1 block font-mono text-[9px] uppercase opacity-50"
            style={{ letterSpacing: '0.22em' }}
          >
            One sentence. One film.
          </span>
        ) : null}
      </span>
    </span>
  );
}
