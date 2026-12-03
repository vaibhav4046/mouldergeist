---
inclusion: fileMatch
fileMatchPattern: "src/{app,components}/**"
---

# Legal tone and wording

## The banner (use this text exactly, on every result screen and every report)

> **This is a model, not an inspection.** MoulderGeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice. For help, contact Shelter, Citizens Advice or your council's environmental health team.

## Wording rules

- UK English: mould, damp, colour, neighbour, prioritise.
- Say: estimate, model, risk, likely, indicates.
- Never say: proves, detects, diagnoses, guaranteed, 100%, your fault, their fault.
- Cause language: "The model attributes most of the risk to the building fabric", not "Your landlord is to blame."
- Under-heating: "at a lower indoor temperature", never "because you don't heat your home".
- Health: do not make health claims about an individual. Link to official guidance instead.

## Data and privacy lines

- Weather: `Weather data by Open-Meteo.com` with a link, wherever weather-derived output is shown.
- EPC: Surface public MHCLG EPC register labels honestly as open government data and keep inspection-request letters postcode-scoped by default (address opt-in only).
- Public sector data: `Contains public sector information licensed under the Open Government Licence v3.0.`

## Template letter

The evidence pack includes an editable inspection request letter (`src/lib/notice-letter.ts`). It reports what the model shows and asks calmly for an inspection, tailored to UK nation and tenure, with no legal threats.
