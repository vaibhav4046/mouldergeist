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
| `src/lib/vtt-engine.ts` | U-value · Tsi · RHsi · VTT index · Haunt Score | ✗ | ✗ | ✗ |
| `src/lib/awaab-clock.ts` | Working-day deadline calculator (Phase 2) | ✗ | ✗ | ✗ |
| `src/lib/mees-2030.ts` | MEES 2030 cost cap and penalty note | ✗ | ✗ | ✗ |
| `src/data/geo.ts` | Postcodes.io client | ✓ | ✗ | ✗ |
| `src/data/epc.ts` | MHCLG EPC search + certificate client | ✓ | ✗ | ✗ |
| `src/data/weather.ts` | Open-Meteo 72h client | ✓ | ✗ | ✗ |
| `src/app/api/radar/route.ts` | Unified postcode payload orchestrator | ✓ | ✗ | ✗ |
| `src/app/api/autoresearch/route.ts` | Groq ratchet loop (5 iterations) | ✓ | ✗ | ✗ |
| `src/app/api/briefing/audio/route.ts` | ElevenLabs TTS proxy | ✓ | ✗ | ✗ |
| `src/app/api/epc/certificate/[certificateNumber]/route.ts` | Single certificate deep fetch | ✓ | ✗ | ✗ |
| `src/app/api/health/route.ts` | Liveness probe | ✗ | ✗ | ✗ |
| `src/components/Map.tsx` | MapLibre GL JS dark tile map | ✗ | ✓ | ✗ |
| `src/components/Dewey.tsx` | Ghost mascot (calm / warn / breach) | ✗ | ✓ | ✗ |
| `src/components/CauseBar.tsx` | Ranked cause contribution bar | ✗ | ✓ | ✗ |
| `src/components/Sliders.tsx` | Indoor temp / RH real-time sliders | ✗ | ✓ | ✗ |
| `src/components/Seance.tsx` | Voice briefing trigger + fallback | ✗ | ✓ | ✗ |
| `src/components/Banner.tsx` | Regional Boundary Honesty Banner | ✗ | ✓ | ✗ |
| `src/components/SourceLine.tsx` | Provider + licence attribution line | ✗ | ✓ | ✗ |
| `src/workers/engine.worker.ts` | Off-main-thread VTT recalculation | ✗ | ✗ | ✗ |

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
  Tsi = T_indoor - f_Rsi × (T_indoor - T_outdoor)   [ISO 13788]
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

Slider change → Web Worker → recompute from Tsi step downward → update UI.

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
