# Design: exorcism pack

Seed draft. Let Kiro regenerate from the refined requirements.

## Approach

A `/report` page rendered from the same `Result` object the panel uses, passed through client state (not the URL, to avoid leaking a place in links). A print stylesheet produces the PDF via the browser's own "Save as PDF". No PDF library.

## Sections

1. Cover: title, date, postcode district, small Dewey, banner.
2. Summary: four figures and one sentence in plain words.
3. The winter: index chart with the visible-growth line marked; text summary beneath.
4. Likely cause: the split bar, the indicative note, what each party can usually change.
5. Assumptions: building profile, scenario, where each came from (certificate or chosen).
6. Methods and sources: model, standards, datasets, licence lines.
7. Limits.
8. Template letter (optional, editable before printing).

## Pure function for testing

`buildReportModel(result, options): ReportModel` returns plain strings and numbers. Property tests run on this, not on the DOM.

## Print CSS

`@page { size: A4; margin: 18mm }`, light background, `--ink` text, charts with patterns as well as colour, `break-inside: avoid` on figures.

## Tests

- Unit: every section present; banner text exact.
- Property: no full-postcode regex match unless `options.includeAddress`; banned words absent.
- Playwright: print to PDF on fixture data and assert page count is within range.
