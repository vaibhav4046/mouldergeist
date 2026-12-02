# Final Submission Checklist — MoulderGeist (Kiroween 2026, Frankenstein)

**Deadline: Friday 4 December 2026, 22:00 GMT** (2:00 pm PT). No extensions. Target: submit by 18:00 GMT.
**App:** https://mouldergeist.vercel.app · **Repo:** https://github.com/vaibhav4046/mouldergeist
**Written:** 2 Dec 2026 ~19:15 GMT. This file is the final, corrected checklist — it supersedes the shot list in `docs/09-video-plan.md` and the script in `docs/DEMO_SCRIPT.md`, both of which still describe features removed from the app (see "Stale docs" below).

---

## Part 1 — Steps, in order (Vaibhav)

### 1. Record the demo video (BLOCKER — nothing can be submitted without it)
- Record at **1920×1080**, browser full-screen, cursor highlighted. Target **2:45**, hard limit **3:00** (judges need not watch past 3:00).
- Use the corrected shot list in Part 2 below — **do not** follow `docs/09-video-plan.md` / `docs/DEMO_SCRIPT.md` literally (they film Dewey and a pure-Three.js street world that no longer exist).
- No copyrighted music, no third-party trademarks/logos you lack permission for. Your own voice is the most credible narration; if you use ElevenLabs, say in the video description that the narration is synthetic.
- Watch it once with sound off (captions must carry it) and once with eyes closed (voice must carry it).

### 2. Upload to YouTube, public
- Upload as **public** (not unlisted), add chapters, paste the link into the Devpost form (step 4). Keep the video live through judging (16 Dec 2026 – 29 Jan 2027).

### 3. Save a Devpost draft early
- Go to https://kiroween.devpost.com → "Enter a Submission". Save a **draft** as soon as the video link exists; drafts can be edited until the deadline. Do not wait until Friday evening to create it.

### 4. Paste into the Devpost form
- **Description:** paste `docs/DEVPOST_SUBMISSION.md` (the full draft — it now matches the live satellite-atlas build).
- **Kiro write-up:** paste `docs/11-kiro-writeup.md` (renamed from `11-kiro-writeup-template.md`; content is filled in).
- **App URL:** https://mouldergeist.vercel.app
- **Repo URL:** https://github.com/vaibhav4046/mouldergeist
- **Category:** Frankenstein.
- **Pre-existing-code disclosure:** paste the disclosure from the README / `docs/DEVPOST_SUBMISSION.md` ("Pre-Existing Code Disclosure" section).

### 5. Student details (Best Student Project — Frankenstein, $1,500 + 1-year Kiro Pro Max)
- LinkedIn profile, student email **V.Lalwani@liverpool.ac.uk**, year and degree (**MSc Advanced Data Science & AI**), school name (**University of Liverpool**).

### 6. Optional bonuses (only if time allows — do not let them delay the core submission)
- **Bonus Blog (2,000 Kiro credits):** public blog post on a third-party platform, published during the Submission Period, mentioning it is written as part of Kiroween 2026; add its URL to the form.
- **Social Blitz (3-month Kiro Pro+):** public post starting with **#KiroweenHackathon26** during the Submission Period; add its URL to the form.
- **Best Demo ($1,000):** no tick needed — highest Presentation score among the top 10% overall. Depends entirely on the video.
- **Best Kiro Crew App ($1,000):** needs a *separate* GitHub repo for the Kiro Crew app (GitHub account must match). The `crew/` folder inside the main repo does not count. Only pursue if a standalone crew repo is created and linked.

### 7. Before hitting Submit
- Re-read the Rules tab once (https://kiroween.devpost.com/rules).
- Truth-check every public sentence: no "first", "only", "100% accurate", "proves", "detects", "diagnoses", "guaranteed".
- Confirm the video is public and under 3:00, and that it shows the **live deployed app**, not mock-ups.

### 8. After submitting
- Open the public Devpost page in a private window and click every link (app, repo, video).
- Keep the app and the repo live, public and free through the Judging Period (16 Dec 2026 – 29 Jan 2027).

---

## Part 2 — Corrected video shot list (record this, ~2:45)

All captures are the **live deployed app** at https://mouldergeist.vercel.app. Open each URL exactly as listed.

| Time | Show (live URL) | Say / do |
|---|---|---|
| 0:00–0:15 | **Cold open** — https://mouldergeist.vercel.app — the gothic landing page, postcode launcher visible. | "Every winter, UK renters reporting black mould hear the same excuse: open a window." |
| 0:15–0:35 | **The problem, with sources on screen** — English Housing Survey 2024–25: damp in 6% of homes (~1.4M households); 11% of private renters. | "One in nine private renters in England lives with damp. It's invisible in September and all over the wall by January." |
| 0:35–1:00 | **Live atlas** — type `L15 3JA` on the landing page → https://mouldergeist.vercel.app/radar?postcode=L15%203JA — map flies to real satellite rooftops; click the first property pin (331 Smithdown Road) → drawer opens with Haunt Score, VTT index, real EPC certificate. | "Type a postcode. Mouldergeist pulls the building's real energy certificate and live weather, and runs a mould-growth model from Finnish wood science, hour by hour." |
| 1:00–1:20 | **Live simulator** — drag the indoor warmth slider from 19 °C to 14 °C; watch the score rise; point to the thermal wall cross-section and the 72-hour sparkline. | "When heating becomes unaffordable and the room drops to 14 degrees, constant moisture hits cold solid-brick corners — and the risk jumps instantly, in the browser." |
| 1:20–1:40 | **Awaab's Law + evidence** — open the Rights & Letter tab: Awaab's Law Phase 2 deadlines (24h / 10 / 3 / 5 working days); click Download Evidence (.md). | "One click makes the evidence pack. It states its assumptions and its limits. It's a model, not an inspection, and it says so." |
| 1:40–2:00 | **Voice** — open the voice dock, type "Drop temp to 16 degrees", show the Archivist replying; play a Voice Brief. | "Ask the Archivist out loud, and it answers from the same physics — then reads the briefing back to you." |
| 2:00–2:15 | **Honesty** — click the Edinburgh chip → https://mouldergeist.vercel.app/radar?postcode=EH1%201YZ — Regional Boundary Honesty Banner, zero fabricated EPCs. | "Outside England and Wales the EPC register stops — so Mouldergeist says so, instead of inventing data." |
| 2:15–2:35 | **Kiro proof** — terminal / editor showing the real `.kiro/` folder (specs, steering, hooks, agents) and the `fast-check` property test that caught the real condensation-clamping bug (Property #4). | "Built spec-first in Kiro. A hook runs the physics tests on every save, and a property-based test caught a bug my unit tests missed." |
| 2:35–2:45 | **End card** — Mouldergeist logo + https://mouldergeist.vercel.app + https://github.com/vaibhav4046/mouldergeist. | "Mould isn't a lifestyle. Now you can show your working. Mouldergeist." |

### Do NOT film
- **Dewey the mascot** — removed from the app (PR #7, 2 Dec 2026). He does not exist on screen any more.
- **The pure-Three.js street world / "Press E" / crimson spires** — replaced by the real satellite atlas (PR #8). The current `/radar` is MapLibre + Esri satellite + an embedded Three.js mist layer.
- **The Fix-It planner claiming risk goes to zero** — the live review (2 Dec 2026) found the planner can show Haunt Score falling to absolute 0 from one ventilation measure, which is not physically credible. Either skip the Fix-It tab on camera or show it only briefly and **do not narrate any "risk to zero" claim**.
- **Postcode L1 8JQ** — returns an empty atlas (0 properties) on the live API. Demo with **L15 3JA** (24 properties) only.
- **The uk-context ground strip ("Dry ground, 0% soil moisture")** — the live review found it shows identical values for every postcode. Do not linger on it on camera.

---

## Part 3 — Screenshot set (what exists, what is missing)

All in `docs/screenshots/` (12 files, all present in the repo at HEAD 3277a74):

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
| `desktop-gta-roam.png` | "Explore Next Street" pan-to-stream control (file name is stale — there is no GTA 3D world any more; it shows the nearby-street streaming control) |
| `laptop-1280x720.png` | 1280×720 layout, no HUD overlap |
| `mobile-radar.png` | Mobile radar view, 390×844 |

**Missing — a judge would want these (capture before submitting if time allows):**
1. **Letter export itself** — `desktop-legal.png` shows the tab, but there is no shot of the downloaded evidence `.md` file or a printed letter. Capture the downloaded file open in an editor.
2. **Voice dock conversation close-up** — no shot of the Archivist transcript / voice dock in use.
3. **Dew-point / warmth slider close-up** — no tight shot of the simulator (slider + thermal wall cross-section + sparkline).
4. **Mobile Scotland banner** — `mobile-radar.png` covers mobile radar, but there is no mobile shot of the EH1 1YZ honesty banner.
5. **Mobile drawer (letter/Awaab tab on a phone)** — the drawer is full-screen on mobile; no mobile shot of it exists.

**Present, contrary to the earlier gap list:** the mobile 390×844 radar view (`mobile-radar.png`) and the Scotland banner (`desktop-scotland-boundary.png`) both exist — only the letter-export download, voice dock, slider close-up and mobile banner shots are genuinely missing.

---

## Part 4 — Stale docs (do not follow literally)

- `docs/09-video-plan.md` and `docs/DEMO_SCRIPT.md` still describe **Dewey**, the pure-Three.js street world, "Press E near a crimson spire", and a "100 → 0" Fix-It result. All four are gone or should not be claimed. Both files now carry a dated warning banner at the top pointing here.
- `docs/10-submission-checklist.md` is the repo's working checklist; this file is the final ordered version. Its Kiro write-up reference has been updated to `docs/11-kiro-writeup.md`.

## Part 5 — Resolution of Known Issues from the 2 Dec Live Review (Updated After PR #12–#14)

All six defects logged during the 2 Dec 2026 (~18:52 GMT) live review have now been resolved and verified in code, tests (`84/84` Vitest + `5/5` Playwright Chromium E2E), and the live production deployment:
1. **Fix-It planner (FIXED):** Per-element loft/glazing detection, solid-brick cavity exclusion, PIV/MVHR mutual exclusion, non-zero residual risk floor (`RESIDUAL_HAUNT_FLOOR = 8`), glazing wall-U preservation, honest BS 5250 draught-proofing (`+2% RH`), and strict monotonic damp ratchet (`25` unit tests).
2. **Ground-data strip (FIXED):** Volumetric `m³/m³` soil moisture (`Dry < 0.20`, `Moist 0.20–0.43`, `Waterlogged > 0.43`, `Unavailable` when offline — never cached as zero), England-only EA queries (`NRW Wales` / `SEPA` outside England), and `EA Offline` on timeout (`7` unit tests).
3. **Central-Liverpool empty atlas (FIXED):** `L1 8JQ`, `L1 1JD`, and `L3 5TR` expand transparently up to `1.2 km` to nearest residential EPCs with an explicit `radiusExpansionNote`.
4. **Awaab gating (FIXED):** `computeAwaabDeadlines` disables English deadlines outside England and cites the Scottish repairing standard / Renting Homes (Wales) Act 2016.
5. **Production deploy parity (FIXED):** Latest hardened `main` deployed and smoke-verified live on `https://mouldergeist.vercel.app`.
6. **Live browser verification (FIXED):** Verified in real Chromium across desktop `1440×900`, laptop `1280×720`, and mobile `390×844` (`5/5` Playwright tests + bounding-box non-overlap checks).
