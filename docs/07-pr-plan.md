# PR plan

One pull request per row. MUST rows first, in order. Times are rough guesses for an agent-assisted solo build, not promises.

## Phase 0 - setup (no PR)

1. Check tools: `node -v` (20+), `git --version`, `gh auth status`, `kiro-cli --version`, `kirocrew doctor`, `vercel --version`.
2. `git init`, add `LICENSE` (MIT), `.gitignore`, `README.md` from `README.template.md`. Confirm `.kiro/` is tracked.
3. Create the public GitHub repo (owner does this) and push `main`.
4. Protect `main`: PRs only.
5. Report which human-only jobs from `START-HERE.md` are still open.

## Phase 1 - MUST (the submission works without anything below this phase)

| PR | Title | Spec task | Done when | Est. |
|----|-------|-----------|-----------|------|
| 1 | Scaffold Next.js, Tailwind, Vitest, fast-check, Playwright, CI, Docker, Kubernetes | N/A | `npm test` and `npm run build` pass in CI; `Dockerfile` + `k8s/` manifests ready | 30 m |
| 2 | Kiro steering, hooks and agents wired; spec workflow run in Kiro | all | Hooks fire on save; Kiro-refined specs committed with the diff | 45 m (owner + Kiro) |
| 3 | Engine: psychrometrics (`psychro.ts`) | mould-engine 1 | Unit + property tests pass | 30 m |
| 4 | Engine: VTT mould index (`vtt.ts`) with reference parity | mould-engine 2 | Parity within 1e-9 on fixtures; PBT invariants pass | 60 m |
| 5 | Engine: indoor estimate and attribution | mould-engine 3–4 | Property tests pass; worker wrapper in place | 45 m |
| 5b | Groq Qwen + Karpathy `autoresearch` live evidence & remediation ratchet loop (`/api/autoresearch`) | mould-engine / haunted-map | Propose → VTT evaluate → keep/discard loop verified; server-side `GROQ_API_KEY` | 45 m |
| 6 | Weather route with cache + demo fixtures | haunted-map 1 | Ten winters for Liverpool load in under 2 s warm | 30 m |
| 7 | Map with LA damp layer, legend, postcode search | haunted-map 2–3 | Keyboard pan/zoom, source lines shown | 60 m |
| 8 | Home panel: Dewey (SVG, 5 states), cause bar, banner | haunted-map 4 | States match index bands; text equivalents read by a screen reader | 60 m |
| 9 | What-if sliders | haunted-map 5 | Re-run under 200 ms, Dewey updates | 30 m |
| 10 | Evidence pack (print page) | exorcism-pack 1–3 | A4 PDF prints cleanly with assumptions and sources | 45 m |
| 11 | Final Vercel deploy (once product is 100% complete & verified), env vars, smoke test | N/A | Public URL passes the e2e smoke test | 20 m |
| 12 | Security pass | N/A | `docs/08-security.md` checklist all ticked or explained | 30 m |

Phase 1 is roughly seven to eight hours of focused work. It will not fit in six with zero attention.

## Phase 2 - SHOULD

| PR | Title | Done when |
|----|-------|-----------|
| 13 | EPC lookup route, traits pre-fill | Key stays server-side; no addresses rendered |
| 14 | Séance time-lapse | 20 s replay, pausable, step-chart fallback |
| 15 | Landing section and onboarding copy | First-time user reaches a result in under 60 s |
| 16 | Accessibility audit fixes | Axe run clean on the three main screens |
| 17 | README, Kiro write-up, architecture diagram | Every claim traceable to a commit or a screenshot |

## Phase 3 - STRETCH (only after the video is recorded)

| PR | Title |
|----|-------|
| 18 | Compare two homes |
| 19 | CSV upload from a hygrometer |
| 20 | Google sign-in, saved homes (must not gate any MUST feature) |
| 21 | 3D Dewey |
| 22 | Separate Kiro Crew app repo for the Crew bonus |

## Calendar (UK time)

| When | Goal |
|------|------|
| Tue night | Phase 0, PRs 1–2 |
| Wed | PRs 3–9 |
| Thu morning | PRs 10–12, deployed |
| Thu afternoon | PRs 13–17. **Feature freeze 20:00** |
| Fri morning | Record screen, build the video, blog and social post |
| Fri 15:00 | Submission checklist |
| **Fri 18:00** | **Submit.** Hard deadline is 22:00; leave the margin |

## Rules for agents working this plan

- Never start a SHOULD while a MUST is red.
- If a PR takes over twice its estimate, stop and report: what is blocking, the smallest version that still meets "done when", and what to cut.
- Each PR description includes test output or a screenshot. No evidence, no merge.
