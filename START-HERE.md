# MOULDERGEIST starter kit — start here

Kiroween 2026 · Category: **Frankenstein** · Hard deadline: **Fri 4 Dec 2026, 22:00 UK** (2:00 pm PT)

This kit is the plan, the specs, the bot briefs and the design system. It is **not** the finished app. Claude Code and your Kiro Crew bots build the app from it, one pull request at a time.

## How to use it (3 steps)

1. Unzip this folder into an empty project folder, e.g. `mouldergeist/`.
2. Open Claude Code in that folder.
3. Paste the prompt in `KICKOFF_PROMPT.md`.

## What only you can do (about 45 minutes in total)

Claude Code cannot do these for you. Do them while Phase 0 runs.

| # | Job | Why a person is needed |
|---|-----|------------------------|
| 1 | Create an empty **public** GitHub repo called `mouldergeist` | Your account, your name on the submission |
| 2 | Register for the EPC open data API and copy the key | Registration is tied to your email and its licence terms |
| 3 | Create a Google OAuth client (only if you keep sign-in) | Google Cloud console consent screen |
| 4 | Create an ElevenLabs key (voice-over) | Paid account, your voice choice |
| 5 | Link the repo to Vercel | Your Vercel account |
| 6 | Open Kiro Crew, pick the agent backend, approve bot goals | Crew asks a person to approve milestones |
| 7 | Run the Kiro spec workflow on the three seed specs | Judges score *your* Kiro use (see `docs/00-strategy.md` §3) |
| 8 | Record 30 seconds of your own screen in Kiro for the video | Proof the Kiro work is real |
| 9 | Read the final video, README and write-up, then submit | You are accountable for every claim |

Put keys in `.env.local` (copy `.env.example`). Never paste keys into chat or commit them.

## What is honest to expect

- **Nobody can guarantee a win.** Over 20,000 people registered. This kit raises your score on each of the five criteria; it cannot fix the outcome.
- **Six hours is enough for a working core, not for everything in this kit.** `docs/07-pr-plan.md` marks every PR as MUST, SHOULD or STRETCH. Ship the MUSTs first. Stop adding features on Thursday night.
- **A similar tool exists.** Mouldie (mouldie.co.uk) already checks damp risk from EPC data before you rent. Read `docs/03-novelty.md` before you write a single claim of "first".
- **Gemini through Antigravity is not a supported Crew backend** on the Kiro docs page checked on 1 Dec 2026. Use the Kiro CLI backend (default) or the Claude Code backend. See `docs/12-tooling.md`.

## Map of this kit

| Path | What it is |
|------|------------|
| `KICKOFF_PROMPT.md` | The short prompt you paste into Claude Code |
| `CLAUDE.md` | Operating rules Claude Code follows in this repo |
| `docs/00-strategy.md` | How the entry scores, criterion by criterion |
| `docs/01-judges.md` | Who the judges are and what that implies |
| `docs/02-problem-evidence.md` | The problem, with sources you can cite |
| `docs/03-novelty.md` | What already exists and how this differs |
| `docs/04-prd.md` | Functional requirements |
| `docs/05-system-design.md` | Architecture and data flow |
| `docs/06-design-system.md` | Look, feel, the mascot, motion |
| `docs/07-pr-plan.md` | The PR-by-PR build order |
| `docs/08-security.md` | Security checklist and audit steps |
| `docs/09-video-plan.md` | The 3-minute video, shot by shot |
| `docs/10-submission-checklist.md` | Everything Devpost asks for |
| `docs/11-kiro-writeup-template.md` | The "how I used Kiro" write-up, to fill in truthfully |
| `docs/12-tooling.md` | Kiro Crew, Headroom, HyperFrames, design skills |
| `.kiro/` | Steering, seed specs, hooks, custom agents |
| `crew/` | Bot briefs and judge personas for Kiro Crew |
