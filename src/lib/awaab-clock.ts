import type { AwaabDeadlines } from "@/lib/types";

export const ENGLAND_WALES_BANK_HOLIDAYS_2026_2027: Set<string> = new Set([
  // 2026 England & Wales
  "2026-01-01", // New Year's Day
  "2026-04-03", // Good Friday
  "2026-04-06", // Easter Monday
  "2026-05-04", // Early May bank holiday
  "2026-05-25", // Spring bank holiday
  "2026-08-31", // Summer bank holiday
  "2026-12-25", // Christmas Day
  "2026-12-28", // Boxing Day (substitute)
  // 2027 England & Wales
  "2027-01-01", // New Year's Day
  "2027-03-26", // Good Friday
  "2027-03-29", // Easter Monday
  "2027-05-03", // Early May bank holiday
  "2027-05-31", // Spring bank holiday
  "2027-08-30", // Summer bank holiday
  "2027-12-27", // Christmas Day (substitute)
  "2027-12-28", // Boxing Day (substitute)
]);

export function addWorkingDays(startDate: Date, workingDays: number, holidays?: Set<string>): Date {
  const h = holidays ?? ENGLAND_WALES_BANK_HOLIDAYS_2026_2027;
  let current = new Date(startDate);
  let added = 0;
  while (added < workingDays) {
    current = new Date(current.getTime() + 24 * 60 * 60 * 1000);
    const day = current.getUTCDay(); // 0=Sun, 6=Sat
    if (day === 0 || day === 6) continue;
    const dateStr = current.toISOString().slice(0, 10);
    if (h.has(dateStr)) continue;
    added++;
  }
  return current;
}

export function computeAwaabDeadlines(
  reportedAtIso: string,
  holidays?: Set<string>,
  // Awaab's Law applies to social housing in England only. Pass false for
  // Scotland, Wales and Northern Ireland: the returned dates are then empty
  // strings and the note explains which regime applies instead, so the API
  // never presents English statutory deadlines for a home outside England.
  // Wales note: repairing duties there sit under the Renting Homes (Wales)
  // Act 2016, not Awaab's Law. Scotland note: the Scottish repairing
  // standard applies instead.
  appliesInEngland = true,
  country = "England",
): AwaabDeadlines {
  const reported = new Date(reportedAtIso);

  if (!appliesInEngland) {
    const empty = "";
    const note =
      country === "Scotland"
        ? "Awaab's Law does not apply in Scotland: it is England social-housing law. Scottish homes are covered by the Scottish Repairing Standard instead, so no Awaab deadlines are shown here."
        : country === "Wales"
          ? "Awaab's Law does not apply in Wales: it is England social-housing law. Welsh homes are covered by landlord repairing duties under the Renting Homes (Wales) Act 2016 instead, so no Awaab deadlines are shown here."
          : country === "Northern Ireland"
            ? "Awaab's Law does not apply in Northern Ireland: it is England social-housing law. Northern Ireland tenancies are covered by the Private Tenancies Act (Northern Ireland) 2022 and local council Environmental Health teams."
            : "Awaab's Law does not apply here: it is England social-housing law, so no Awaab deadlines are shown for this postcode.";
    return {
      reportedAtIso: reported.toISOString(),
      emergency24hIso: empty,
      investigation10wdIso: empty,
      writtenSummary3wdIso: empty,
      safetyWork5wdIso: empty,
      preventativeStart5wdIso: empty,
      preventativeBackstop12wIso: empty,
      statutoryStatusNote: note,
      appliesInEngland: false,
    };
  }

  // Emergency: +24 continuous hours
  const emergency24h = new Date(reported.getTime() + 24 * 60 * 60 * 1000);

  // Investigation: +10 working days
  const investigation10wd = addWorkingDays(reported, 10, holidays);

  // After investigation:
  const writtenSummary3wd = addWorkingDays(investigation10wd, 3, holidays);
  const safetyWork5wd = addWorkingDays(investigation10wd, 5, holidays);
  const preventativeStart5wd = addWorkingDays(investigation10wd, 5, holidays);

  // Preventative backstop: +84 calendar days (12 weeks) from reportedAt
  const preventativeBackstop12w = new Date(reported.getTime() + 84 * 24 * 60 * 60 * 1000);

  const statutoryStatusNote =
    "Awaab's Law Phase 2 is in force for England social housing from 30 November 2026. " +
    "Private rented sector consultation closes 18 December 2026. " +
    "Councils may fine private landlords up to £7,000 for Category 1 hazards (in force since 22 June 2026).";

  return {
    reportedAtIso: reported.toISOString(),
    emergency24hIso: emergency24h.toISOString(),
    investigation10wdIso: investigation10wd.toISOString(),
    writtenSummary3wdIso: writtenSummary3wd.toISOString(),
    safetyWork5wdIso: safetyWork5wd.toISOString(),
    preventativeStart5wdIso: preventativeStart5wd.toISOString(),
    preventativeBackstop12wIso: preventativeBackstop12w.toISOString(),
    statutoryStatusNote,
    appliesInEngland: true,
  };
}
