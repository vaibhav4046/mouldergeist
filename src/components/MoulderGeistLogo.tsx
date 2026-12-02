"use client";

import { useId } from "react";

interface MoulderGeistLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom Victorian bookplate crest:
 * Stitched gothic gable roofline + warm carved Halloween lantern + copperplate stitch lines.
 */
export function MoulderGeistLogo({ size = 36, className = "" }: MoulderGeistLogoProps) {
  const uid = useId().replace(/:/g, "");

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label="MoulderGeist crest"
      data-testid="brand-logo"
      className={className}
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="62%" r="46%">
          <stop offset="0%" stopColor="#FFB35C" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#E86F1F" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#7E5BEF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-slate`} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#261B3A" />
          <stop offset="100%" stopColor="#120C1E" />
        </linearGradient>
      </defs>

      {/* Bookplate outer frame */}
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="14"
        fill={`url(#${uid}-slate)`}
        stroke="#D8C8B0"
        strokeOpacity="0.42"
        strokeWidth="1.5"
      />
      <rect
        x="6.5"
        y="6.5"
        width="51"
        height="51"
        rx="11"
        stroke="#7E5BEF"
        strokeOpacity="0.38"
        strokeWidth="1"
      />

      {/* Warm lantern aura behind house */}
      <circle cx="32" cy="39" r="19" fill={`url(#${uid}-glow)`} />

      {/* Tall chimney + small mist wisp */}
      <path d="M40 16H46V27H40V16Z" fill="#2A1D3D" stroke="#D8C8B0" strokeOpacity="0.5" strokeWidth="1.2" />
      <path
        d="M43 13C43 10.5 46 10.5 46 8"
        stroke="#C9BEA8"
        strokeOpacity="0.6"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Gothic pointed terraced gable roof */}
      <path
        d="M12 31L32 13L52 31"
        stroke="#F4EBDC"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 29V49H48V29"
        fill="#150E22"
        stroke="#D8C8B0"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Copperplate stitch accents across the roof ridge (Frankenstein nod) */}
      <path
        d="M25 18L27 21M37 18L35 21M32 13V17"
        stroke="#E86F1F"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Carved glowing Halloween pumpkin tucked at the Victorian hearth */}
      <ellipse cx="32" cy="40.5" rx="9.5" ry="7.2" fill="#E86F1F" stroke="#F4EBDC" strokeOpacity="0.6" strokeWidth="1.1" />
      <path d="M32 33.3C30.2 35.8 30.2 45.2 32 47.7M32 33.3C33.8 35.8 33.8 45.2 32 47.7" stroke="#9B3F09" strokeWidth="1" />
      <path d="M32 33.3C32 31 33.5 29.8 35 30" stroke="#7EB66A" strokeWidth="1.8" strokeLinecap="round" />

      {/* Jack-o'-lantern carved eyes & warm smile */}
      <polygon points="27.5,39.5 29.6,37.8 30.4,40" fill="#FFE6B8" />
      <polygon points="36.5,39.5 34.4,37.8 33.6,40" fill="#FFE6B8" />
      <path
        d="M27.8 42.6C29.4 44.3 34.6 44.3 36.2 42.6"
        stroke="#FFE6B8"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
