import type { Mees2030Assessment } from "@/lib/types";

export function assessMees2030(
  currentScore: number,
  currentBand: string,
  propertyValueGBP = 200000,
  priorSpendSinceOct2025GBP = 0,
): Mees2030Assessment {
  const targetScore = 69;
  const compliant2030 = currentScore >= targetScore;
  const effectiveCapGBP = Math.min(10000, Math.max(0, 0.1 * propertyValueGBP));
  const remainingCapGBP = Math.max(0, effectiveCapGBP - Math.max(0, priorSpendSinceOct2025GBP));

  const exemptionNote = compliant2030
    ? "Meets EPC C threshold (score ≥ 69) ahead of the 1 October 2030 compliance deadline."
    : `Below EPC C (target ≥ 69). Remaining cap £${Math.round(remainingCapGBP).toLocaleString("en-GB")} of £${Math.round(effectiveCapGBP).toLocaleString("en-GB")} (qualifying spend since 1 Oct 2025 counts toward high-cost exemption).`;

  return {
    currentBand,
    currentScore,
    targetScore,
    compliant2030,
    effectiveCapGBP,
    priorSpendSinceOct2025GBP,
    remainingCapGBP,
    deadlineDate: "2030-10-01",
    maxProposedPenaltyGBP: 30000,
    exemptionNote,
  };
}
