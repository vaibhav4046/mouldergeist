# Product requirements

## Users

| User | Situation | Job to be done |
|------|-----------|----------------|
| **Asha, student renter** (primary) | Viewing flats in September; or living with mould in January | "Tell me if this place will go mouldy, and help me prove it is not just me." |
| Housing adviser (secondary) | Students' union or council officer | "Give me something objective to start the conversation." |
| Hackathon judge | Has four minutes | "Show me it works and that Kiro built it." |

## The core loop

1. **Find** - land on a dark UK map. Search a postcode or click a place.
2. **Meet the ghost** - Dewey appears, sized by the ten-winter mould index for that place and building type.
3. **See the cause** - a three-part bar: weather, building, habits.
4. **Starve it** - move sliders (heat, ventilate, dry clothes outside, insulate). The ghost shrinks or does not.
5. **Banish** - download the evidence pack.

## Functional requirements

Priority: M = must, S = should, X = stretch. Detailed EARS versions live in `.kiro/specs/`.

| ID | Requirement | Pri |
|----|-------------|-----|
| F1 | Show a UK map that pans and zooms, keyboard included | M |
| F2 | Colour English local authorities by modelled damp rate, with a legend and source | M |
| F3 | Search by postcode; fly the map there | M |
| F4 | On selecting a place, fetch hourly outdoor temperature and RH for the last 10 heating seasons (Oct–Mar) | M |
| F5 | Estimate indoor surface conditions from a chosen building profile and occupancy scenario | M |
| F6 | Run the mould index hourly and report peak index, growth hours and worst winter | M |
| F7 | Show Dewey in one of 5 states mapped to index bands, with a text equivalent | M |
| F8 | Show the cause split (weather / building / habits) with the method one click away | M |
| F9 | What-if sliders that re-run the model in under 200 ms | M |
| F10 | Generate a printable evidence pack with assumptions, charts, sources and the banner | M |
| F11 | Show the "model, not inspection" banner on results and reports | M |
| F12 | Look up EPC traits by postcode (age band, wall description, rating) to pre-fill the building profile | S |
| F13 | Séance: replay a winter as a time-lapse, pausable | S |
| F14 | Compare two homes side by side | S |
| F15 | Upload a CSV from a hygrometer to replace the indoor assumptions | X |
| F16 | Sign in with Google to save homes | X |
| F17 | 3D Dewey | X |

## Non-functional requirements

| ID | Requirement |
|----|-------------|
| N1 | First load under 3 s on a mid-range laptop; map interactive under 5 s |
| N2 | Works without sign-in. Judges must reach every MUST feature with no account |
| N3 | WCAG 2.2 AA: contrast, focus, keyboard, reduced motion, text alternatives |
| N4 | No address or postcode stored server-side. Server routes proxy and forget |
| N5 | API keys never reach the browser |
| N6 | Every data panel shows its source and licence line |
| N7 | Engine parity with the reference implementation within 1e-9 on shared fixtures |
| N8 | Scotland and Northern Ireland get weather-based results and a clear note that EPC and damp layers do not cover them |

## Out of scope

Diagnosis, legal advice, landlord accounts, native apps, payment, notifications.

## Copy rules

UK English. Say "damp" and "mould". Say "model" and "estimate", never "detects" or "proves". Never blame the renter; under-heating is often about money.
