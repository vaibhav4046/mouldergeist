"use client";

import { useId } from "react";

/**
 * Hand-engraved 1818 woodcut-style friendly Frankenstein weather keeper.
 * Clear, approachable ink lines for readers of every age.
 */
export function FrankieWoodcut({ className = "h-28 w-28" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-label="Frankie the stitched house keeper illustration"
      className={className}
    >
      <defs>
        <radialGradient id={`${uid}-halo`} cx="50%" cy="50%" r="48%">
          <stop offset="0%" stopColor="#7E5BEF" stopOpacity="0.28" />
          <stop offset="65%" stopColor="#E86F1F" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#0F0B16" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="60" cy="60" r="54" fill={`url(#${uid}-halo)`} />

      {/* Neck bolts */}
      <rect x="24" y="72" width="11" height="7" rx="2" fill="#C9BEA8" stroke="#0F0B16" strokeWidth="1.5" />
      <rect x="85" y="72" width="11" height="7" rx="2" fill="#C9BEA8" stroke="#0F0B16" strokeWidth="1.5" />

      {/* Victorian coat collar */}
      <path
        d="M27 106C31 87 42 82 60 82C78 82 89 87 93 106"
        fill="#1E162B"
        stroke="#D8C8B0"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M46 83L60 98L74 83" stroke="#E86F1F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

      {/* Flat-topped engraved head in sage parchment patina */}
      <path
        d="M35 30C35 24 41 21 60 21C79 21 85 24 85 30V65C85 78 74 86 60 86C46 86 35 78 35 65V30Z"
        fill="#7EB66A"
        stroke="#F4EBDC"
        strokeWidth="2"
      />

      {/* Hairline ink woodcut hatch */}
      <path
        d="M35 33L42 26L48 33L55 25L61 33L67 25L74 33L80 27L85 33V23C85 20 75 18 60 18C45 18 35 20 35 23V33Z"
        fill="#150F21"
        stroke="#F4EBDC"
        strokeWidth="1.4"
      />

      {/* Scar stitches (friendly copperplate detail) */}
      <path d="M42 40L54 37" stroke="#150F21" strokeWidth="2" strokeLinecap="round" />
      <path d="M45 36.5L46 42.5M50 35.5L51 41.5" stroke="#150F21" strokeWidth="1.6" strokeLinecap="round" />

      {/* Expressive ink eyes with warm highlights */}
      <ellipse cx="48" cy="54" rx="5.5" ry="6" fill="#F4EBDC" stroke="#150F21" strokeWidth="1.6" />
      <ellipse cx="72" cy="54" rx="5.5" ry="6" fill="#F4EBDC" stroke="#150F21" strokeWidth="1.6" />
      <circle cx="49" cy="54" r="2.6" fill="#150F21" />
      <circle cx="73" cy="54" r="2.6" fill="#150F21" />
      <circle cx="50" cy="52.5" r="0.9" fill="#FFFFFF" />
      <circle cx="74" cy="52.5" r="0.9" fill="#FFFFFF" />

      {/* Warm friendly stitched smile */}
      <path
        d="M47 69C53 74 67 74 73 69"
        stroke="#150F21"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M52 70V74M60 71.5V75.5M68 70V74" stroke="#150F21" strokeWidth="1.4" strokeLinecap="round" />

      {/* Woodcut shadow hatching along cheek */}
      <path
        d="M78 48H82M77 53H82M77 58H82M75 63H81"
        stroke="#150F21"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Engraved autumn jack-o'-lantern SVG for chapter headers and empty states.
 */
export function StorybookPumpkin({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <path d="M32 17C32 12 35 9 39 9" stroke="#7EB66A" strokeWidth="3.2" strokeLinecap="round" />
      <ellipse cx="32" cy="36" rx="22" ry="18" fill="#E86F1F" stroke="#F4EBDC" strokeOpacity="0.7" strokeWidth="1.6" />
      <ellipse cx="32" cy="36" rx="13" ry="18" fill="#D55C12" fillOpacity="0.45" stroke="#9B3F09" strokeWidth="1.2" />
      <ellipse cx="32" cy="36" rx="5.5" ry="18" stroke="#9B3F09" strokeWidth="1.2" />
      <polygon points="21,31 26,26.5 27.5,32" fill="#FFE6B8" />
      <polygon points="43,31 38,26.5 36.5,32" fill="#FFE6B8" />
      <path
        d="M21 41C25 46 39 46 43 41"
        stroke="#FFE6B8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Antique cartographer compass rose watermark for the 3D UK street atlas.
 */
export function CompassRoseSvg({ className = "h-16 w-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" aria-hidden="true" className={className}>
      <circle cx="40" cy="40" r="32" stroke="#D8C8B0" strokeOpacity="0.32" strokeWidth="1" strokeDasharray="2 3" />
      <circle cx="40" cy="40" r="24" stroke="#D8C8B0" strokeOpacity="0.22" strokeWidth="1" />
      <polygon points="40,8 45,35 40,40 35,35" fill="#E86F1F" fillOpacity="0.85" />
      <polygon points="40,72 45,45 40,40 35,45" fill="#C9BEA8" fillOpacity="0.45" />
      <polygon points="8,40 35,35 40,40 35,45" fill="#C9BEA8" fillOpacity="0.45" />
      <polygon points="72,40 45,35 40,40 45,45" fill="#C9BEA8" fillOpacity="0.45" />
      <text x="36.5" y="7" fill="#F4EBDC" fillOpacity="0.65" fontSize="7" fontFamily="serif">
        N
      </text>
    </svg>
  );
}
