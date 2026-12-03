# MoulderGeist - Architecture & Data Flow

---

## Data Flow

```
Postcodes.io  ──┐
MHCLG EPC API ──┼──► /api/radar (server) ──► VTT Engine  ──┐
Open-Meteo    ──┘                            Awaab Clock  ──┼──► Obsidian UI
                                             MEES 2030    ──┘
                                                   │
                                                   ▼
                                         /api/autoresearch
                                         (Groq ratchet × 5)
                                                   │
                                                   ▼
                                         /api/briefing/audio
                                         (ElevenLabs / Web Speech)
```

---

## Module Map

| Path | Responsibility | Network | DOM | Clock |
|---|---|---|---|---|
| `src/lib/vtt-engine.ts` | U-value, ISO 13788 Tsi, Magnus RHsi, Hukka-Viitanen cubic RH_crit, VTT 0-6, Risk 0-100 | ✗ | ✗ | ✗ |
| `src/lib/awaab-clock.ts` | Working-day deadline calculator (Phase 2) + 4-nation notes | ✗ | ✗ | ✗ |
| `src/lib/mees-2030.ts` | MEES 2030 cost cap and penalty note | ✗ | ✗ | ✗ |
| `src/lib/council-triage.ts` | Street priority ranking + formula-safe RFC-4180 CSV export | ✗ | ✗ | ✗ |
| `src/lib/uk-grants.ts` | Nation-gated UK retrofit grant signposting | ✗ | ✗ | ✗ |
| `src/lib/notice-letter.ts` | Nation & tenure-aware calm editable inspection request letter | ✗ | ✗ | ✗ |
| `src/lib/connectors/postcode-client.ts` | Postcodes.io + ONS IMD/WIMD/SIMD/NIMDM + NHS ICB client | ✓ | ✗ | ✗ |
| `src/lib/connectors/epc-client.ts` | MHCLG EPC search + certificate client + assumed fabric audit | ✓ | ✗ | ✗ |
| `src/lib/connectors/weather-client.ts` | Open-Meteo 72h weather client | ✓ | ✗ | ✗ |
| `src/lib/uk-open-data.ts` | EA floods + Open-Meteo soil + NO2/PM2.5 AQ + National Grid carbon | ✓ | ✗ | ✗ |
| `src/app/api/*` | 9 rate-limited, Zod-validated server routes with `X-Request-Id` | ✓ | ✗ | ✗ |
| `src/components/RadarMap.tsx` | MapLibre GL JS Esri satellite + Three.js volumetric condensation mist | ✗ | ✓ | ✗ |
| `src/components/ExorcismDrawer.tsx` | Triage, Physics, Fix Plan, Rights & Editable Print Letter drawer | ✗ | ✓ | ✗ |
| `src/components/VoiceConciergeDock.tsx` | Multilingual full-duplex Frankenstein Archivist companion | ✓ | ✓ | ✗ |
| `src/components/HygrothermalHud.tsx` | Live outdoor telemetry + indoor warmth/moisture simulator | ✗ | ✓ | ✗ |
| `src/components/RegionalBoundaryBanner.tsx` | Scotland / Northern Ireland honest zero-EPC boundary banner | ✗ | ✓ | ✗ |

---

## API Key Ownership

All keys are server-side only. No secret appears behind `NEXT_PUBLIC_`.

| Variable | Service |
|---|---|
| `GROQ_API_KEY` | Groq `qwen/qwen3.8-27b` |
| `ELEVENLABS_API_KEY` | ElevenLabs `eleven_flash_v2_5` |
| `EPC_API_KEY` | MHCLG Beta EPC API (Bearer token) |

---

## EPC Deduplication Rule

```
records grouped by UPRN
  → sort descending by registrationDate
  → take first (latest) per group
  → fetch /api/domestic/certificate/{certificateNumber} for each
```

---

## Regional Boundary Rule

```
postcode.country ∈ { "Scotland", "Northern Ireland" }
  → show Banner
  → show Open-Meteo telemetry
  → do NOT call MHCLG EPC API
  → do NOT fabricate any fabric field
```

---

## VTT Physics Chain

```
EPC fabric strings
  + outdoor T, RH (Open-Meteo)
  + indoor T, RH (slider defaults: 18 °C, 65 %)
        │
        ▼
  U-value per element  (construction lookup table)
        │
        ▼
  Tsi = T_indoor - R_si * U * (T_indoor - T_outdoor)  [ISO 13788, R_si=0.25]
        │
        ▼
  RHsi = Magnus-Tetens at Tsi
        │
        ▼
  VTT mould index (0–6)   [VTT growth table]
        │
        ▼
  Haunt Score (0–100)     [normalised]
```

Slider change -> synchronous client-side `useMemo` recomputation (`assessVttRisk`) -> update UI & Three.js mist plumes.

---

## Autoresearch Ratchet (5 iterations)

```
best = baseline(building, weather)
for i in 1..5:
  proposal = Groq.propose(best, evidence)
  candidate = vtt_engine.evaluate(proposal, evidence)
  if candidate.index < best.index or candidate.mees < best.mees:
    best = candidate          # KEEP
    ledger[i] = { result: "KEEP", proposal, delta }
  else:
    ledger[i] = { result: "DISCARD", proposal, delta }
return { ledger, best }
```

---

## 8 Property-Based Test Invariants

| # | Invariant | Module |
|---|---|---|
| PBT-1 | `Tsi ≤ T_indoor` for all valid input ranges | `vtt-engine.ts` |
| PBT-2 | VTT index ∈ {0, 1, 2, 3, 4, 5, 6} for all `RHsi` × `Tsi` combinations | `vtt-engine.ts` |
| PBT-3 | Haunt Score ∈ [0, 100] for all VTT index values | `vtt-engine.ts` |
| PBT-4 | `RHsi ≥ RH_outdoor` when `Tsi < T_outdoor` (cold bridge condensation direction) | `vtt-engine.ts` |
| PBT-5 | Awaab emergency deadline is always ≤ significant-hazard deadline | `awaab-clock.ts` |
| PBT-6 | MEES cap is always min(£10 000, 0.10 × property_value) | `mees-2030.ts` |
| PBT-7 | Autoresearch best index is monotonically non-increasing across 5 iterations | `autoresearch route` |
| PBT-8 | Confidence score = 100 when all fabric fields are measured (no assumed values) | `epc.ts` / `vtt-engine.ts` |
