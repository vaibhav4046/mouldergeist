"use client";

interface MoulderGeistLogoProps {
  size?: number;
  className?: string;
}

/**
 * Embossed 1818 Victorian publisher's colophon seal:
 * Gothic lancet arch framing a terraced gable, lightning stitch mark, and subtle ember hearth.
 */
export function MoulderGeistLogo({ size = 36, className = "" }: MoulderGeistLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label="MoulderGeist colophon crest"
      data-testid="brand-logo"
      className={className}
    >
      {/* Double-ruled antique octagram/bookplate seal */}
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="10"
        fill="#161022"
        stroke="#F2E9D8"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <rect
        x="7"
        y="7"
        width="50"
        height="50"
        rx="7"
        stroke="#D9641A"
        strokeOpacity="0.42"
        strokeWidth="1"
      />

      {/* Gothic pointed arch framing */}
      <path
        d="M15 51V31C15 20.5 23 13 32 10.5C41 13 49 20.5 49 31V51"
        stroke="#F2E9D8"
        strokeOpacity="0.82"
        strokeWidth="1.75"
        strokeLinecap="round"
      />

      {/* Terraced roof & chimney silhouette */}
      <path
        d="M19 36L32 23L45 36"
        stroke="#F2E9D8"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M39 24V18H43.5V28.5" stroke="#BFB0E8" strokeWidth="1.6" strokeLinecap="round" />

      {/* Warm hearth lantern diamond + mullioned pane */}
      <polygon points="32,31 37,39 32,47 27,39" fill="#D9641A" fillOpacity="0.9" />
      <path d="M32 31V47M27 39H37" stroke="#161022" strokeWidth="1.2" />

      {/* Subtle stitched bolt finial at apex (Frankenstein monograph nod) */}
      <path
        d="M27.5 17.5L32 14L36.5 17.5M32 11V17"
        stroke="#BFB0E8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
