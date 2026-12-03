# MoulderGeist - Requirements

EARS notation: `WHEN <trigger> THE SYSTEM SHALL <behaviour>`.

---

## REQ-1  Live Radar

WHEN a user submits a valid UK postcode
THE SYSTEM SHALL query Postcodes.io for latitude, longitude, and admin district.

WHEN Postcodes.io returns coordinates
THE SYSTEM SHALL query Open-Meteo for current conditions and a 72-hour hourly forecast
(temperature_2m, relative_humidity_2m, apparent_temperature, precipitation).

WHEN Postcodes.io returns coordinates for a postcode in England or Wales
THE SYSTEM SHALL query the GOV.UK MHCLG Beta EPC API endpoint `/api/domestic/search`
with the postcode and retrieve all matching records.

WHEN the MHCLG EPC search returns multiple records for the same UPRN
THE SYSTEM SHALL deduplicate by selecting the record with the latest `registrationDate`
per UPRN, discarding all older records for that UPRN.

WHEN deduplication is complete
THE SYSTEM SHALL query `/api/domestic/certificate/{certificateNumber}` for each
retained certificate to obtain the full fabric detail payload.

WHEN all upstream data is assembled
THE SYSTEM SHALL return a unified JSON payload from `/api/radar` containing
Postcodes.io metadata, Open-Meteo 72-hour telemetry, deduplicated EPC records,
VTT physics output, Awaab clock output, and MEES 2030 output.

---

## REQ-2  Regional Boundary Honesty

WHEN a postcode resolves to Scotland or Northern Ireland
THE SYSTEM SHALL display a Regional Boundary Honesty Banner stating that
EPC data shown is from the England and Wales MHCLG register only
and that no EPC record is available for this postcode.

WHEN a postcode resolves to Scotland or Northern Ireland
THE SYSTEM SHALL display live Open-Meteo weather telemetry for the resolved coordinates.

WHEN a postcode resolves to Scotland or Northern Ireland
THE SYSTEM SHALL NOT fabricate, infer, or display any EPC record or fabric field.

---

## REQ-3  Assumed Fabric Audit

WHEN an EPC fabric string contains any of the values
`"assumed"`, `"no insulation"`, `"solid brick"`, `"single glazed"`, or `"system built"`
(case-insensitive substring match)
THE SYSTEM SHALL mark that field as an assumed value.

WHEN one or more fabric fields are marked assumed
THE SYSTEM SHALL display an Assumed Fabric audit badge adjacent to every figure
derived from those fields.

WHEN the Assumed Fabric badge is displayed
THE SYSTEM SHALL compute and display a confidence score (0–100) representing
the proportion of fabric fields that are measured rather than assumed,
using the formula: `round(100 × measured_fields / total_fields)`.

---

## REQ-4  Deterministic VTT Physics

WHEN building fabric data and outdoor weather data are available
THE SYSTEM SHALL compute, in `src/lib/vtt-engine.ts`, with no network calls and
no access to the system clock:

- **U-value** (W/m²K) for each fabric element using the EPC-reported construction type.
- **ISO 13788 corner surface temperature** `Tsi` (°C) using the formula
  `Tsi = T_indoor - R_si * U * (T_indoor - T_outdoor)` (equivalently `T_outdoor + f_Rsi * (T_indoor - T_outdoor)`),
  where `f_Rsi = 1 - R_si * U` and `R_si = 0.25 m²K/W`.
- **Magnus-Tetens surface relative humidity** `RHsi` (%) at `Tsi`.
- **VTT mould index** (0–6) mapping `RHsi` and `Tsi` to the VTT growth table.
- **Haunt Score** (0–100) normalised from the VTT index and exposure duration.

WHEN the user adjusts the indoor temperature or relative humidity slider
THE SYSTEM SHALL recompute all VTT outputs in real time without a network request.

---

## REQ-5  Awaab's Law Phase 2 Clock

WHEN a property is social housing in England and an assessment date is provided
THE SYSTEM SHALL compute working-day deadlines from that date using
England and Wales public holidays, applying the following obligations:

| Obligation | Deadline |
|---|---|
| Emergency hazard: investigation and safety work | 24 hours |
| Significant hazard: investigation | 10 working days |
| Written summary to tenant | 3 working days after investigation completes |
| Safety work completion | 5 working days after investigation completes |
| Start of supplementary preventative work | 5 working days (max 12 calendar weeks) |

WHEN a computed deadline has already passed relative to the assessment date
THE SYSTEM SHALL flag that deadline as overdue.

---

## REQ-6  2030 EPC-C MEES

WHEN a rented property in England or Wales has an EPC rating below C
THE SYSTEM SHALL compute MEES 2030 exposure in `src/lib/mees-2030.ts`, with no
network calls, as follows:

- Compliance deadline: **1 October 2030**.
- Maximum landlord cost cap: **£10,000** or 10 % of property value, whichever is lower.
- Qualifying spend start date: **1 October 2025** (earlier spend does not count).
- Proposed maximum penalty: **£30,000** (Energy Independence Bill, November 2026).

WHEN the system displays MEES output
THE SYSTEM SHALL label the £30,000 penalty figure as a proposed penalty, not
a currently enacted one.

---

## REQ-7  Karpathy Autoresearch Ratchet

WHEN the autoresearch endpoint `/api/autoresearch` is called with a building + weather payload
THE SYSTEM SHALL run exactly 5 ratchet iterations.

WHEN each iteration begins
THE SYSTEM SHALL send the current best solution and the evidence payload to
Groq `qwen/qwen3-27b` (model identifier `qwen/qwen3.8-27b`) and request one
proposed intervention.

WHEN Groq returns a proposed intervention
THE SYSTEM SHALL evaluate it using the deterministic VTT engine and MEES 2030
calculator in `src/lib/` with the live building and weather evidence.

WHEN the evaluation produces a lower VTT mould index or lower MEES penalty
than the current best solution
THE SYSTEM SHALL KEEP the proposed intervention and update the current best solution.

WHEN the evaluation produces an equal or higher VTT mould index and equal or higher
MEES penalty
THE SYSTEM SHALL DISCARD the proposed intervention and retain the current best solution.

WHEN all 5 iterations are complete
THE SYSTEM SHALL return the KEEP/DISCARD ledger and the final best solution.

---

## REQ-8  ElevenLabs Voice Briefing

WHEN a user requests a voice briefing for a postcode result
THE SYSTEM SHALL call the ElevenLabs API with model `eleven_flash_v2_5` and
a role-tailored script matched to the detected persona (Tenant, Landlord, or
Council / Housing Officer).

WHEN the ElevenLabs API is unavailable or returns an error
THE SYSTEM SHALL fall back to the browser Web Speech API (`window.speechSynthesis`)
with the same script.

WHEN the VTT Damp Risk Score is 0-34
THE SYSTEM SHALL set the Archivist state to `calm` (Low Risk).

WHEN the VTT Damp Risk Score is 35-69
THE SYSTEM SHALL set the Archivist state to `warn` (Watch).

WHEN the VTT Damp Risk Score is 70-100
THE SYSTEM SHALL set the Archivist state to `breach` (High Damp Risk).
