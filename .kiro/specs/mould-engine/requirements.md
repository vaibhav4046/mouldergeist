# Requirements: mould engine

> **Status: Superseded early seed draft.** Authoritative shipped specification lives in `.kiro/specs/mouldergeist/`, `.kiro/specs/first-place-hardening/`, and `.kiro/specs/championship-50-of-50/`.

## Introduction

A pure TypeScript engine that turns hourly outdoor weather, a building profile and an occupancy scenario into a mould index time series, summary figures and a cause split.

## Requirement 1 - Psychrometrics

**User story:** As the engine, I need consistent humidity maths so that every later step agrees.

1. WHEN given a temperature in °C THE SYSTEM SHALL return saturation vapour pressure in Pa using the formula in `science.md`.
2. WHEN given temperature and relative humidity THE SYSTEM SHALL return vapour pressure such that converting back yields the same relative humidity within 1e-9.
3. IF relative humidity input is outside 0–100 THEN THE SYSTEM SHALL reject the row with a typed error.
4. THE SYSTEM SHALL return a saturation pressure that strictly increases with temperature across −30 to 50 °C.

## Requirement 2 - Mould index

**User story:** As a renter, I want the model stepped hour by hour so that damp nights are not hidden by dry days.

1. THE SYSTEM SHALL keep the mould index within 0 to 6 for any input series.
2. WHILE surface relative humidity is below the critical curve THE SYSTEM SHALL NOT increase the mould index.
3. WHEN two series differ only in that one has higher relative humidity at every hour THE SYSTEM SHALL produce a final index for it that is greater than or equal to the other.
4. THE SYSTEM SHALL match the reference implementation within 1e-9 on every fixture in `tests/fixtures/`.
5. WHEN the input rows are shuffled and then sorted by timestamp THE SYSTEM SHALL produce the same result as for the original order.
6. IF timestamps are not hourly or contain gaps longer than 3 hours THEN THE SYSTEM SHALL report the gap and stop, rather than interpolate silently.

## Requirement 3 - Indoor estimate

**User story:** As a renter with no sensor, I want indoor surface conditions estimated from stated assumptions so that I can still get a result.

1. WHEN the occupancy excess is zero and indoor temperature equals outdoor THE SYSTEM SHALL return indoor vapour pressure equal to outdoor.
2. WHEN the temperature factor increases with all else equal THE SYSTEM SHALL return a surface relative humidity that is lower or equal.
3. THE SYSTEM SHALL cap surface relative humidity at 100.
4. THE SYSTEM SHALL return, with every result, the profile and scenario values it used.

## Requirement 4 - Summary and cause split

**User story:** As a renter, I want to know how much is weather, building and habits so that I know who can fix what.

1. THE SYSTEM SHALL report peak index, hours above the critical curve and the worst winter of those supplied.
2. THE SYSTEM SHALL compute three counterfactual runs (building, habits, weather) as defined in the design and report each reduction in peak index.
3. THE SYSTEM SHALL report shares that are each within 0–1 and sum to 1, or all zero when the base peak index is zero.
4. THE SYSTEM SHALL complete a ten-winter run with attribution in under 200 ms on the reference laptop.

## Property-based testing

Enable PBT for 1.2, 1.4, 2.1, 2.2, 2.3, 2.5, 3.1, 3.2, 3.3 and 4.3.
