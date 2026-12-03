# Requirements: exorcism pack (evidence report)

> **Status: Superseded early seed draft.** Authoritative shipped specification lives in `.kiro/specs/mouldergeist/`, `.kiro/specs/first-place-hardening/`, and `.kiro/specs/championship-50-of-50/`.

## Introduction

A printable report a renter can hand to a landlord, letting agent or council officer. It must be sober, sourced and honest about its limits. The spooky theme stops at the cover.

## Requirement 1 - Content

1. THE SYSTEM SHALL include: date generated, place at postcode-district level, the assumptions used, peak mould index, hours above the critical curve, the worst winter, the cause split, and a chart of the index over that winter.
2. THE SYSTEM SHALL include the banner text from `legal-tone.md` on the first page.
3. THE SYSTEM SHALL include a methods section naming the model, the standards and every data source with its licence line.
4. THE SYSTEM SHALL include a limits section stating what the model cannot know.
5. THE SYSTEM SHALL include an optional, editable template letter that requests an inspection and makes no legal claims.

## Requirement 2 - Privacy

1. THE SYSTEM SHALL generate the report entirely in the browser.
2. THE SYSTEM SHALL NOT include a full address or full postcode unless the user types one into an explicit field.
3. THE SYSTEM SHALL NOT send report contents to any server.

## Requirement 3 - Output

1. WHEN the user chooses to print THE SYSTEM SHALL produce a layout that fits A4 with no clipped content and with page numbers.
2. THE SYSTEM SHALL render charts in a way that remains legible in black and white.
3. THE SYSTEM SHALL give every chart a text summary.
4. THE SYSTEM SHALL use the wording rules in `legal-tone.md`; the words "proves", "detects" and "guaranteed" SHALL NOT appear.

## Property-based testing

Enable PBT for 2.2 (generated reports never contain a full-postcode pattern unless opted in) and 3.4 (banned words never appear for any result).
