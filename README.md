# MoulderGeist

**Real-Time UK Building Energy, Damp/Mould Physics & Statutory Compliance Radar**
*Built for Kiroween 2026 (Frankenstein Category) · Antigravity + Kiro Crew MCP Dual-Agent Architecture*

> **This is a model, not an inspection.** Mouldergeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice. For help, contact Shelter, Citizens Advice or your council's environmental health team.

---

## Frankenstein + Dual-Agent Architecture

MoulderGeist stitches live UK government EPC certificates, postcode geolocation, real-time hygrothermal weather telemetry, Finnish VTT wood-science physics, ISO 13788 thermal-bridge math, statutory England & Wales working-day calendars, a Karpathy-style `autoresearch` ratchet optimizer powered by Groq `qwen/qwen3.8-27b`, ElevenLabs voice briefings, and an **Antigravity ↔ Kiro Crew MCP** engineering cockpit:

```mermaid
flowchart LR
  Landing["Kiroween Landing (/) + HeroThreeScene + Voice Intro"] -->|Postcode / Role| RadarUI["/radar — Three.js 3D Haunted Street World + Geo 3D Map Toggle"]
  Voice["Voice Concierge (Whisper STT + Groq Qwen Intent + ElevenLabs TTS Lip-Sync)"] --> RadarUI
  RadarUI --> Radar["GET /api/radar & /api/radar/nearby (Redis Cache + Live Chunk Stream)"]
  Radar --> Postcodes["Postcodes.io (Forward + Reverse Geocode Blocks)"]
  Radar --> Weather["Open-Meteo (Live + 72h T, RH, Dew Pt)"]
  Radar --> EPC["GOV.UK MHCLG Beta EPC API (UPRN Dedup + Assumed Audit)"]
  Postcodes -->|Outside England & Wales| Honesty["Regional Boundary Honesty Banner (Zero Fake EPCs)"]
  Weather --> VTT["Pure VTT + ISO 13788 Engine (<5ms client recalculation)"]
  EPC --> VTT
  VTT --> RadarUI
  RadarUI --> Auto["POST /api/autoresearch -> Groq qwen/qwen3.8-27b (KEEP/DISCARD Fix-It Plan)"]
  Auto --> VTT
  RadarUI --> Audio["POST /api/briefing/audio -> ElevenLabs eleven_flash_v2_5 (Web Speech fallback)"]

  AG["Antigravity (Architect & UI Lead)"] <-->|stdio MCP: kiro_run_task| KC["Kiro Crew Conductor + Workers (v0.14.0)"]
  KC -->|Specs, Physics, Autoresearch, Cache, Voice AI, Audit| Repo[".kiro/ + src/lib/ + src/app/api/"]
```

---

## Grounded 2026 UK Statutory Context

- **Awaab's Law Phase 2 (England social housing, in force 30 November 2026):**
  - Emergency hazard investigation & safety work: **24 hours**
  - Significant hazard investigation: **10 working days** (skipping England & Wales bank holidays)
  - Written summary to tenant: **+3 working days** after investigation
  - Safety work completion: **+5 working days** after investigation
  - Preventative work start: **+5 working days** (12-week hard backstop)
  - Private rented sector consultation closes **18 December 2026**; councils can fine private landlords up to **£7,000** for Category 1 hazards (in force since 22 June 2026).
- **2030 EPC-C PRS MEES (England & Wales):**
  - Single compliance deadline: **1 October 2030** (score ≥ 69)
  - Cost cap: **£10,000** (or 10% of property value, whichever is lower); qualifying spend since **1 October 2025** counts toward the cap
  - Energy Independence Bill (Nov 2026 factsheet) proposes up to **£30,000** maximum penalty.

---

## Honest Scope & Data Caveats

- **England & Wales EPC Register Only:** `api.get-energy-performance-data.communities.gov.uk` covers England & Wales domestic certificates. Searching Scotland (`EH1 1YZ`) or Northern Ireland displays a **Regional Boundary Honesty Notice** with live Open-Meteo outdoor telemetry and **zero fabricated EPC records**.
- **Assumed Fabric Transparency:** Missing EPC fields marked `(assumed)` in official certificates are parsed and surfaced with an **Assumed Fabric** audit badge and confidence score.
- **Pin Placement:** When UPRN-level coordinates are absent, pins are deterministically jittered around the postcode centroid (clearly noted in the inspector).
- **No Database / Zero Query Logging:** Secrets stay server-side in `.env.local` / environment variables; no addresses or queries are persisted.

---

## Local Setup

```bash
npm install
cp .env.example .env.local
# Fill in EPC_API_KEY (Bearer token), GROQ_API_KEY, GROQ_MODEL=qwen/qwen3.8-27b, ELEVENLABS_API_KEY
npm test
npm run build
npm run start
```

### Verification Commands

```bash
npx tsc --noEmit
npm test
npm run build
npm run e2e
node scripts/repo-guard.mjs
node scripts/wording-check.mjs
```

---

## Production Scaling (Docker & Kubernetes)

Multi-stage standalone container and autoscaling Kubernetes manifests are included:

```bash
# Docker Compose (App + Redis 7 Cache)
docker compose up --build

# Kubernetes (Redis + Deployment + ClusterIP Service + HPA 2-10 replicas)
kubectl apply -f k8s/redis.yaml -f k8s/deployment.yaml -f k8s/service.yaml -f k8s/hpa.yaml
```
