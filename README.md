# MOULDERGEIST

**Something is growing in your walls. Meet the ghost, see who is feeding him, and print the evidence.**

Kiroween 2026 · Frankenstein · [Live app](TODO) · [3-minute demo](TODO)

> **This is a model, not an inspection.** Mouldergeist estimates mould risk from public weather and building data and the assumptions shown. It cannot see inside a home. It is information, not legal or professional advice.

## The problem

[Three sentences, each with a linked source from `docs/02-problem-evidence.md`.]

## What it does

1. **Find** a home on a map of the UK.
2. **Meet Dewey**, a ghost sized by a mould-growth model run hour by hour over ten winters of weather.
3. **See the likely cause**: weather, building or habits.
4. **Starve him** with what-if controls.
5. **Print the evidence pack.**

[Screenshot or GIF]

## Why it is a Frankenstein

| Part | From |
|------|------|
| Mould growth model | Finnish wood science, 1999 (Hukka & Viitanen) |
| Moisture classes | British and international condensation standards |
| Weather | Open-Meteo historical reanalysis |
| Building traits | Energy Performance Certificate register, England and Wales |
| Damp rates | English Housing Survey local authority modelling |
| Face | A slightly slimy ghost |

## How we derived the problem and checked it

See `docs/02-problem-evidence.md` (sources) and `docs/03-novelty.md` (what already exists, including Mouldie, and how this differs).

## How Kiro was used

Summary here; full write-up in `docs/11-kiro-writeup-template.md` (rename when filled).

- Specs: `.kiro/specs/` — [what Kiro generated or refined]
- Steering: `.kiro/steering/` — [which file mattered most and why]
- Hooks: `.kiro/hooks/` — [what fired, what it caught]
- Property-based tests: `tests/engine/*.property.test.ts` — [a counter-example, if one was found]
- Custom agents: `.kiro/agents/`
- Kiro Crew bots: `crew/bots/` — [what they did]
- Other tools, disclosed: [Claude Code for …; planning documents drafted with Claude before the build]

## Run it

```bash
npm install
cp .env.example .env.local   # add keys; the app runs on demo data without them
npm run dev
npm test
```

## Architecture

[Diagram. See `docs/05-system-design.md`.]

## Limits

- Fitted on timber; indicative for plaster and paint.
- Indoor conditions are assumed from stated scenarios unless readings are uploaded.
- Damp layer: England only. Building data: England and Wales only.
- Cause shares interact and are indicative.

## Data, licences and credits

| Source | Licence / attribution |
|--------|-----------------------|
| Open-Meteo | CC BY 4.0 — Weather data by Open-Meteo.com |
| EPC open data | [required attribution and copyright text] |
| English Housing Survey LA modelling 2024 | Open Government Licence v3.0 |
| ONS boundaries | [required attribution] |
| VTT model | Hukka, A. & Viitanen, H. (1999) |
| Pre-existing code | [the VTT port, its licence, what was reused] |
| Map tiles | [provider and terms] |
| Fonts, music | [licences] |

## Licence

MIT. See `LICENSE`.

## Help with damp

Shelter · Citizens Advice · your council's environmental health team.
