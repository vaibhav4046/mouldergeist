---
inclusion: always
---

# MoulderGeist — Real-Time UK Building Energy, Damp/Mould Physics & Statutory Compliance Radar

*Kiroween 2026 Frankenstein · Best Kiro Crew App*

**MoulderGeist** is a free web app that models mould and damp risk for a UK home in real time, using live outdoor weather, public EPC building fabric data, and psychrometric physics. It explains the likely cause, maps statutory compliance deadlines, and produces a printable evidence pack. A small ghost called Dewey shows the risk level.

## Personas

| Persona | Primary need | Tone notes |
|---|---|---|
| **Tenant / Renter** | Understand their risk and their rights, without being blamed | Neutral on indoor temperature — low heating is often a fuel-poverty signal, not negligence |
| **Landlord** | Know their compliance exposure under Awaab's Law and 2030 MEES | Factual; names obligations, not blame |
| **Council / Housing Officer** | Triage Category 1 hazards and evidence timelines | Evidence-led; statutory language |

**Non-blaming neutral language rule.** A low indoor temperature reading is described as a condition, never as the occupant's choice. Fuel poverty context is surfaced when indoor temperature falls below 18 °C. The app never implies the occupant caused the mould.

**Honest wording rule.** Use: *estimate*, *model*, *risk*, *indicates*. Never use: *proves*, *detects*, *diagnoses*, *guaranteed*.

## The loop

Find a home → meet Dewey → see the cause → starve him → print the pack.

## Principles

1. **Never blame the renter by default.** Low indoor temperature is often about money. Describe conditions neutrally.
2. **Show the assumption next to the answer.** Every result names the building profile and scenario it used.
3. **The ghost is the chart.** Decoration that carries no information is cut.
4. **Honest words.** "Model", "estimate", "risk", "indicates". Never "detects", "proves", "diagnoses", "guaranteed".
5. **No account needed** for any core feature.

## UK Statutory Context (2026)

### Awaab's Law Phase 2 — England social housing (in force 30 November 2026)

| Obligation | Deadline |
|---|---|
| Emergency hazard: investigation & safety work | 24 hours |
| Significant hazard: investigation | 10 working days |
| Written summary to tenant | 3 working days after investigation |
| Safety work completion | 5 working days after investigation |
| Start of supplementary preventative work | 5 working days (max 12 weeks) |

Private rented sector consultation closes **18 December 2026**. Councils may fine private landlords up to **£7,000** for Category 1 hazards (in force since 22 June 2026).

### 2030 EPC-C Private Rented Sector MEES (England & Wales)

- Single compliance deadline: **1 October 2030**
- Cost cap: **£10,000** (or 10% of property value, whichever is lower)
- Qualifying spend from **1 October 2025** counts toward the cap
- Energy Independence Bill (November 2026 factsheet) proposes a maximum penalty of up to **£30,000**

## Data Honesty Rules

- **Scotland / Northern Ireland postcodes** must display a **Regional Boundary Honesty Banner**: the EPC register used is England & Wales MHCLG only; outdoor weather is live Open-Meteo telemetry. The banner appears whenever a postcode resolves outside England & Wales.
- **Assumed EPC fabric strings** (fields missing from the register, filled by archetype defaults) must be visibly flagged with an **Assumed Fabric audit badge** next to every derived figure.

## Not in scope

Legal advice, diagnosis, landlord tooling, payments, native apps.
