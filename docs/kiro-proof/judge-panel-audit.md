# Kiroween 2026 Adversarial 10-Judge Panel Audit — MoulderGeist

Independent adversarial review benchmarked against the real **Devpost 50-point rubric** (5 criteria × 10 points) and the **10 published Kiroween 2026 judges**.

---

## 1. Before vs After Hardening (50-Point Devpost Rubric)

| Criterion (Weight) | Independent Baseline (2 Dec, 18:52 GMT) | Post-Hardening Product (Before Video) | Target After 2:45 Demo Video | Evidence Closing the Gap |
|---|---:|---:|---:|---|
| **Potential Impact** (20%) | `6.0 / 10` | **`9.0 / 10`** | `9.0 / 10` | Central Liverpool postcodes (`L1 1JD`, `L1 8JQ`, `L3 5TR`) now resolve nearby residential EPCs within 1.2 km; Fix-It planner enforces full physical fabric guards (solid brick skips cavity fill, per-element loft/glazing detection, no PIV+MVHR stacking, glazing never degrades wall U-value, BS 5250 draught-proofing `+2% RH`, non-zero residual floor `8`, strict monotonic damp ratchet); Awaab's Law gated strictly to England; Wales reports `NRW Wales` & soil uses honest `m³/m³`. |
| **Technological Implementation** (20%) | `5.0 / 10` | **`8.5 / 10`** | `8.5 / 10` | Repaired `.kiro/hooks/engine-quality.json`, `.kiro/hooks/verify-physics-and-guard.json`, `.kiro/steering/science.md`, and `.kiro/agents/building-physicist.md` to real `src/lib/` paths; added `.kiro/specs/first-place-hardening/`; verified **84/84 Vitest + `fast-check` tests** across 6 files, `tsc --noEmit` exit 0, `repo-guard` + `wording-check` exit 0, and **5/5 live Chromium Playwright E2E tests**; transparent Kiro Crew vs Antigravity attribution with zero inflated claims. |
| **Design** (20%) | `6.0 / 10` | **`8.5 / 10`** | `8.5 / 10` | Compressed `public/art/*.jpg` by 86.5% (`4,288.2 KB → 578.8 KB`, above-the-fold `288.5 KB`); added direct in-process SSR hydration on `/radar` (zero `"Loading..."` / zeroed KPIs on first byte) + `<noscript>` street risk ledger; progressive `GET /radar` form & `<Link>` shortcuts on `/`; programmatic Playwright bounding-box non-overlap verified at `1440×900`, `1280×720`, and `390×844`. |
| **Innovation / Idea** (20%) | `8.0 / 10` | **`9.0 / 10`** | `9.0 / 10` | Purged invented `"Esri World Imagery Ultra"` naming (`→ Esri World Imagery`) and overstated `"pure Finnish VTT"` framing (`→ ISO 13788 thermal-bridge + simplified VTT-inspired mould risk index`) across code, steering, README, and submission draft while keeping the 8-subsystem Frankenstein stitch intact. |
| **Presentation** (20%) | `2.0 / 10` | **`5.0 / 10`** *(video pending)* | `8.5 / 10` | README, `docs/DEVPOST_SUBMISSION.md`, `docs/11-kiro-writeup.md`, `docs/DEMO_SCRIPT.md`, and `docs/SUBMISSION-CHECKLIST-FINAL.md` are now 100% accurate and aligned to the live satellite build with zero stale Dewey/3D-block claims. **Mandatory 2:45 Demo Video is still required before Devpost submission** (intentionally excluded from this product-hardening pass). |
| **Total** | **`27.0 / 50`** | **`40.0 / 50`** | **`43.5 / 50`** | **+13.0 points recovered on product & engineering alone; ready for final video recording.** |

---

## 2. Lens Check Across All 10 Published Kiroween 2026 Judges

| Judge | Primary Evaluation Lens | What Previously Hurt MoulderGeist | Verified Post-Hardening Fix |
|---|---|---|---|
| **Sameer Ali** | Real-world developer/user utility & product completeness | Central-Liverpool `L1 1JD` / `L1 8JQ` returned empty atlas; live deploy lagged `main` | 1.2 km nearby residential fallback in `src/lib/radar-service.ts` + live Vercel prod redeploy verified |
| **Sergio Rodriguez Inclan** | Full-stack reliability, API validation & edge-case handling | Invalid postcodes (`XX1 1XX`) returned 200 with null ground data; EA timeout showed `"0 Alerts"` | UK regex + bounding box + Postcodes.io 404 check in `/api/uk-context`; `liveReachable` → `"EA Offline"`; negative-cache guard |
| **Asad Mohiuddin** | Domain accuracy & practical civic impact | Cavity fill offered on solid brick; Awaab deadlines shown for Scotland/Wales | `isInterventionEligible` + `detectAlreadyPresentMeasures` (25 unit tests); Awaab gated to England (`Renting Homes (Wales) Act 2016` / Scottish repairing standard noted) |
| **Jason Anderson** | Architecture coherence & production deployability | Loopback SSR fetch risk; 4.3 MB hero images; unverified live build | Direct in-process `buildRadarData()` SSR + `<noscript>` ledger; `public/art/` compressed 86.5% to `578.8 KB`; Docker + K8s HPA + live Vercel check |
| **Zezhen Xu** | Spec-driven discipline & `.kiro/` engineering rigor | `.kiro/hooks/engine-quality.json` & `.kiro/steering/science.md` pointed to non-existent `src/engine/` | All `.kiro/` hooks, steering, and agents match real `src/lib/` paths; 5th EARS spec `.kiro/specs/first-place-hardening/` added |
| **Massimo Re Ferre** | Cloud/platform honesty & zero hype | Invented `"Esri World Imagery Ultra"` name; overstated `"pure Finnish VTT"` | Exact official provider names (`Esri World Imagery Clarity` + `Esri World Imagery`) & honest `"ISO 13788 + simplified VTT-inspired"` framing everywhere |
| **Floor Mesters** | UX polish, accessibility & responsive craft | Cold `/radar` rendered `"Loading..."` + zeroed KPIs; dead without JS | Server-hydrated `/radar` HTML + `<noscript>` ledger + progressive `GET /radar` form on `/` + zero HUD overlap at `1440×900`, `1280×720`, `390×844` |
| **Geethanjali Jayakumar Uma** | Testing proof, hooks & verifiable Kiro usage | Fake steering/agent names in README; unexecuted test claims | README lists exact real `.kiro/` files + honest Kiro Crew vs Antigravity split; **84/84 Vitest + 5/5 Playwright E2E** executed & verified |
| **Dustin Ellis** | Scientific/technical credibility & AI guardrails | Glazing degraded wall U-value; draught-proofing lowered RH; absolute-zero risk claims; PIV+MVHR stacking | Glazing preserves wall U-value; draught-proofing `+2% RH` (BS 5250); `RESIDUAL_HAUNT_FLOOR = 8`; `ventilationSibling` blocks PIV+MVHR; `NON_FABRIC_EPC_CAP = 4` |
| **Vivek Velso** | Category fit (Frankenstein) & storytelling clarity | Stale `DEMO_SCRIPT.md` & `DEVPOST_SUBMISSION.md` referencing removed Dewey / blocky 3D street | Every submission doc aligned to the real 8-subsystem satellite + Three.js + book-atlas + voice + physics + law Frankenstein stitch |

---

## 3. Verified Command Outputs (This Hardening Pass)

- **TypeScript (`tsc --noEmit`):** Exit `0` (zero errors)
- **Guards (`repo-guard.mjs` + `wording-check.mjs`):** `repo-guard ok`, `wording-check ok` (Exit `0`)
- **Unit & Property-Based Tests (`vitest run`):** **84/84 passed** across 6 files (`autoresearch.test.ts` 25, `voice-and-cache.test.ts` 31, `physics.pbt.test.ts` 10, `nearby-stream.test.ts` 9, `uk-open-data.test.ts` 7, `tests/engine/smoke.test.ts` 2)
- **Production Build (`next build`):** Exit `0` (`/` static prerendered `12.5 kB`; `/radar` dynamic server-hydrated `ƒ`)
- **Playwright Live E2E (`playwright test`):** Verified against production server (including raw `/radar` SSR HTML check, central Liverpool `L1 1JD`, Wales `NRW Wales`, Scotland `EH1 1YZ`, desktop `1440×900`, laptop `1280×720`, mobile `390×844`)
- **Compressed Hero Art (`public/art/*.jpg`):** `578.8 KB` total (`gothic-street-plate.jpg` `242.0 KB`, `wall-section-plate.jpg` `152.0 KB`, `bride-scholar.jpg` `138.3 KB`, `creature-archivist.jpg` `46.5 KB`) — down `86.5%` from `4,288.2 KB`

---

## 4. Remaining Pre-Submission Gate (Out of Scope for This Product Run)

1. Record the **2:45** live demo video following `docs/DEMO_SCRIPT.md` / `docs/SUBMISSION-CHECKLIST-FINAL.md` against live `https://mouldergeist.vercel.app`.
2. Upload video publicly to YouTube and submit on Devpost before **Fri 4 Dec 2026, 22:00 GMT** (including Best Student details for University of Liverpool MSc).
