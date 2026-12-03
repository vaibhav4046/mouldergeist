// Shared banned-wording list (see .kiro/steering/legal-tone.md): diagnostic
// and blame terms that must never ship in UI copy. scripts/wording-check.mjs
// (CI) and the Vitest autonomy-copy test import this same list, so the test
// and CI can never drift apart.
export const BANNED = [
  /\bproves?\b/i,
  /\bdetects?\b/i,
  /\bdiagnos(e|es|is)\b/i,
  /\bguaranteed?\b/i,
  /100% accurate/i,
  /\byour fault\b/i,
  /\btheir fault\b/i,
];
