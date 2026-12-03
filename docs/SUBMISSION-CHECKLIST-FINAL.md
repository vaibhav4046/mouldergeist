# Final Submission Checklist - MoulderGeist (Kiroween 2026, Frankenstein)

**Deadline: Friday 4 December 2026, 22:00 GMT** (2:00 pm PT). No extensions. Target: submit by 18:00 GMT.
**App:** https://mouldergeist.vercel.app · **Repo:** https://github.com/vaibhav4046/mouldergeist
**Written:** 2–3 Dec 2026. This file is the final, updated submission checklist aligned with `docs/DEMO_SCRIPT.md`, `docs/DEVPOST_SUBMISSION.md`, and the hardened live satellite-atlas build (`104/104` Vitest + `13` `fast-check` PBTs + `5/5` Playwright Chromium E2E).

---

## Part 1 - Steps, in order (Vaibhav)

### 1. Demo Video (Ready to Upload)
- Record or upload at **1920×1080**, target **2:45**, hard limit **3:00** (judges need not watch past 3:00).
- Use the updated shot list in Part 2 below and `docs/DEMO_SCRIPT.md` (do **not** follow the deprecated `docs/09-video-plan.md`, which referenced the removed Dewey mascot).
- No copyrighted music, no third-party trademarks/logos you lack permission for. Your own voice is the most credible narration; if you use ElevenLabs, say in the video description that the narration is synthetic.
- Watch it once with sound off (captions must carry it) and once with eyes closed (voice must carry it).

### 2. Upload to YouTube, public
- Upload as **public** (not unlisted), add chapters, paste the link into the Devpost form (step 4). Keep the video live through judging (16 Dec 2026 – 29 Jan 2027).

### 3. Save a Devpost draft early
- Go to https://kiroween.devpost.com → "Enter a Submission". Save a **draft** as soon as the video link exists; drafts can be edited until the deadline. Do not wait until Friday evening to create it.

### 4. Paste into the Devpost form
- **Description:** paste `docs/DEVPOST_SUBMISSION.md` (the full draft - it now matches the live satellite-atlas build).
- **Kiro write-up:** paste `docs/11-kiro-writeup.md` (renamed from `11-kiro-writeup-template.md`; content is filled in).
- **App URL:** https://mouldergeist.vercel.app
- **Repo URL:** https://github.com/vaibhav4046/mouldergeist
- **Category:** Frankenstein.
- **Pre-existing-code disclosure:** paste the disclosure from the README / `docs/DEVPOST_SUBMISSION.md` ("Pre-Existing Code Disclosure" section).

### 5. Student details (Best Student Project - Frankenstein, $1,500 + 1-year Kiro Pro Max)
- LinkedIn profile, student email **V.Lalwani@liverpool.ac.uk**, year and degree (**MSc Advanced Data Science & AI**), school name (**University of Liverpool**).

### 6. Optional bonuses (only if time allows - do not let them delay the core submission)
- **Bonus Blog (2,000 Kiro credits):** public blog post on a third-party platform, published during the Submission Period, mentioning it is written as part of Kiroween 2026; add its URL to the form.
- **Social Blitz (3-month Kiro Pro+):** public post starting with **#KiroweenHackathon26** during the Submission Period; add its URL to the form.
- **Best Demo ($1,000):** no tick needed - highest Presentation score among the top 10% overall. Depends entirely on the video.
- **Best Kiro Crew App ($1,000):** needs a *separate* GitHub repo for the Kiro Crew app (GitHub account must match). The `crew/` folder inside the main repo does not count. Only pursue if a standalone crew repo is created and linked.

### 7. Before hitting Submit
- Re-read the Rules tab once (https://kiroween.devpost.com/rules).
- Truth-check every public sentence: no "first", "only", "100% accurate", "proves", "detects", "diagnoses", "guaranteed".
- Confirm the video is public and under 3:00, and that it shows the **live deployed app**, not mock-ups.

### 8. After submitting
- Open the public Devpost page in a private window and click every link (app, repo, video).
- Keep the app and the repo live, public and free through the Judging Period (16 Dec 2026 – 29 Jan 2027).

---

## Part 2 - Corrected video shot list (record this, ~2:45)

All captures are the **live deployed app** at https://mouldergeist.vercel.app. Open each URL exactly as listed.

| Time | Show (live URL) | Say / do |
|---|---|---|
| 0:00–0:15 | **Cold open** (https://mouldergeist.vercel.app) the gothic landing page, postcode launcher visible. | "Every winter, UK renters reporting black mould hear the same excuse: open a window." |
| 0:15–0:35 | **The problem, with sources on screen** - English Housing Survey 2024–25: damp in 6% of homes (~1.4M households); 11% of private renters. | "One in nine private renters in England lives with damp. It's invisible in September and all over the wall by January." |
| 0:35–1:00 | **Live atlas** - type `L15 3JA` on the landing page → https://mouldergeist.vercel.app/radar?postcode=L15%203JA - map flies to real satellite rooftops; click the first property pin (331 Smithdown Road) → drawer opens with Haunt Score, VTT index, real EPC certificate. | "Type a postcode. Mouldergeist pulls the building's real energy certificate and live weather, and runs a mould-growth model from Finnish wood science, hour by hour." |
| 1:00–1:20 | **Live simulator** - drag the indoor warmth slider from 19 °C to 14 °C; watch the score rise; point to the thermal wall cross-section and the 72-hour sparkline. | "When heating becomes unaffordable and the room drops to 14 degrees, constant moisture hits cold solid-brick corners, and the risk jumps instantly, in the browser." |
| 1:20–1:40 | **Awaab's Law + evidence** - open the Rights & Letter tab: Awaab's Law Phase 2 deadlines (24h / 10 / 3 / 5 working days); click Download Evidence (.md). | "One click makes the evidence pack. It states its assumptions and its limits. It's a model, not an inspection, and it says so." |
| 1:40–2:00 | **Voice** - open the voice dock, type "Drop temp to 16 degrees", show the Archivist replying; play a Voice Brief. | "Ask the Archivist out loud, and it answers from the same physics - then reads the briefing back to you." |
| 2:00–2:15 | **Honesty** - click the Edinburgh chip → https://mouldergeist.vercel.app/radar?postcode=EH1%201YZ - Regional Boundary Honesty Banner, zero fabricated EPCs. | "Outside England and Wales the EPC register stops, so Mouldergeist says so, instead of inventing data." |
| 2:15–2:35 | **Kiro proof** - terminal / editor showing the real `.kiro/` folder (specs, steering, hooks, agents) and the `fast-check` property test that caught the real condensation-clamping bug (Property #4). | "Built spec-first in Kiro. A hook runs the physics tests on every save, and a property-based test caught a bug my unit tests missed." |
| 2:35–2:45 | **End card** - Mouldergeist logo + https://mouldergeist.vercel.app + https://github.com/vaibhav4046/mouldergeist. | "Mould isn't a lifestyle. Now you can show your working. Mouldergeist." |

### Do NOT film
- **Dewey the mascot** - removed from the app (PR #7, 2 Dec 2026). He does not exist on screen any more.
- **The pure-Three.js street world / "Press E" / crimson spires** - replaced by the real satellite atlas (PR #8). The current `/radar` is MapLibre + Esri satellite + an embedded Three.js mist layer.
- **Any claim that risk drops to absolute zero** - the hardened Fix-It planner now enforces `RESIDUAL_HAUNT_FLOOR = 8` and drops honestly (e.g. `47 -> 8`), never fake zero.

---

## Part 3 - Screenshot set

All in `docs/screenshots/` (13 files committed, plus curated 9-shot Devpost gallery):

| File | Shows |
|---|---|
| `landing-hero.png` | Landing hero, desktop 1440×900 |
| `landing-full-atlas.png` | Full-page landing capture |
| `desktop-radar.png` | Radar satellite atlas with inspector drawer open (L15 3JA) |
| `desktop-radar-dusk.png` | Gothic Dusk satellite mode |
| `desktop-zoom-3droofs.png` | 3D Roofs at ultra-zoom |
| `desktop-autoresearch.png` | Fix-It (£10k) planner ledger |
| `desktop-legal.png` | Awaab's Law deadlines + letter-export tab |
| `desktop-scotland-boundary.png` | Scotland Regional Boundary Honesty Banner (EH1 1YZ) |
| `desktop-guided-tour.png` | Guided tour modal, 1280×720 |
| `desktop-gta-roam.png` | "Explore Next Street" pan-to-stream control (file name is stale - there is no GTA 3D world any more; it shows the nearby-street streaming control) |
| `laptop-1280x720.png` | 1280×720 layout, no HUD overlap |
| `mobile-radar.png` | Mobile radar view, 390×844 |

**Missing - a judge would want these (capture before submitting if time allows):**
1. **Letter export itself** - `desktop-legal.png` shows the tab, but there is no shot of the downloaded evidence `.md` file or a printed letter. Capture the downloaded file open in an editor.
2. **Voice dock conversation close-up** - no shot of the Archivist transcript / voice dock in use.
3. **Dew-point / warmth slider close-up** - no tight shot of the simulator (slider + thermal wall cross-section + sparkline).
4. **Mobile Scotland banner** - `mobile-radar.png` covers mobile radar, but there is no mobile shot of the EH1 1YZ honesty banner.
5. **Mobile drawer (letter/Awaab tab on a phone)** - the drawer is full-screen on mobile; no mobile shot of it exists.

**Present, contrary to the earlier gap list:** the mobile 390×844 radar view (`mobile-radar.png`) and the Scotland banner (`desktop-scotland-boundary.png`) both exist - only the letter-export download, voice dock, slider close-up and mobile banner shots are genuinely missing.

---

## Part 4 - Deprecated docs

- `docs/09-video-plan.md` is an early archive draft referencing Dewey and the pure-Three.js street world; do not follow it. Use `docs/DEMO_SCRIPT.md` and this file.
- `docs/10-submission-checklist.md` is the repo's working checklist; this file is the final ordered version.

## Part 5 - Resolution of Known Issues (Updated Through PR #21 Championship Polish)

All six defects from the 2 Dec live review AND every P0/P1 finding from the 5-panel adversarial Kiroween 2026 judge audit have been resolved and verified in code, tests (`104/104` Vitest including `13` `fast-check` PBTs + `5/5` Playwright Chromium E2E), and production:
1. **Fix-It planner & Physics (FIXED):** Canonical `RISK_THRESHOLDS` across all surfaces, Hukka & Viitanen (1999) cubic `RH_crit`, fixed `"uninsulated"` / sandstone U-value (`2.1 W/m2K`), per-element loft/glazing guards, `humidistat-extractor-fans` + damp-drop-per-pound ranking + outdoor `NO2`/`PM2.5` weighting, and `<8` residual floor enforcement.
2. **Ground-data strip & 4-Nation Honesty (FIXED):** Volumetric `m³/m³` soil moisture, England-only EA queries (`NRW Wales` / `SEPA Scotland` / `NI Direct`), `GB grid only` for Northern Ireland, and unlocked Scotland/NI Rights, Grants & Wall Sandbox drawer.
3. **Central-Liverpool empty atlas (FIXED):** `L1 8JQ`, `L1 1JD`, and `L3 5TR` expand transparently up to `1.2 km` to nearest residential EPCs with an explicit `radiusExpansionNote`.
4. **Awaab & Tenure gating (FIXED):** `computeAwaabDeadlines` gates England social housing vs England PRS vs Wales vs Scotland vs Northern Ireland (`Private Tenancies Act (NI) 2022`), paired with editable dark-on-white A4 printable inspection letters (`src/lib/notice-letter.ts`).
5. **Multilingual Natural Frankenstein Companion Voice (FIXED):** 99+ language Whisper `verbose_json` auto-recognition, Unicode `\p{L}\p{M}\p{N}` echo suppression, adaptive mid-thought pause tolerance, `action: null` companion replies without regex UI hijacks, and warm 1818 Mary Shelley Archivist persona.
6. **Security, Production Deploy & Live Browser Verification (FIXED):** CSP/HSTS/COOP headers, per-route rate limits + body size limits + `X-Request-Id`, `Dockerfile` `public/` fix, bounded caches, and live Chromium verification across `1440×900`, `1280×720`, and `390×844` (`5/5` Playwright green).
