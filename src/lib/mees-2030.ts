import type { Mees2030Assessment } from "@/lib/types";

export function assessMees2030(
  currentScore: number,
  currentBand: string,
  propertyValueGBP = 200000,
  priorSpendSinceOct2025GBP = 0,
): Mees2030Assessment {
  // NOTE — single-metric threshold, indicative only. EPC C (score >= 69)
  // is the threshold in the current MEES consultation proposal for the
  // 1 October 2030 private-rented-sector deadline. The confirmed
  // direction of travel is a DUAL-metric standard under the Home Energy
  // Model (fabric + heating system), and the legislation to enact it is
  // still awaited — so "compliant2030" here means "meets the proposed
  // single-metric EPC-C check", not a guarantee of legal compliance.
  // Do not present this as a settled legal test in user-facing copy.
  const targetScore = 69;
  const compliant2030 = currentScore >= targetScore;
  const effectiveCapGBP = Math.min(10000, Math.max(0, 0.1 * propertyValueGBP));
  const remainingCapGBP = Math.max(0, effectiveCapGBP - Math.max(0, priorSpendSinceOct2025GBP));

  const exemptionNote = compliant2030
    ? "Meets the proposed EPC C check (score ≥ 69) ahead of the 1 October 2030 deadline. Indicative only: the confirmed regime is dual-metric under the Home Energy Model and legislation is still awaited."
    : `Below EPC C on the proposed single-metric check (target ≥ 69). Remaining cap £${Math.round(remainingCapGBP).toLocaleString("en-GB")} of £${Math.round(effectiveCapGBP).toLocaleString("en-GB")} (qualifying spend since 1 Oct 2025 counts toward high-cost exemption). Indicative only: the confirmed regime is dual-metric under the Home Energy Model and legislation is still awaited.`;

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
