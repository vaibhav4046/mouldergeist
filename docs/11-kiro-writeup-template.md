# How Kiro was used — template

Fill this in as you build, not at the end. Replace every `[…]` with what happened. Delete any section you did not do; a missing section is better than an invented one.

## Summary

MOULDERGEIST was built spec-first. [N] specs, [N] steering files, [N] hooks, [N] custom agents and [N] property-based tests live in `/.kiro` and `tests/`. Kiro surfaces used: [IDE / CLI / Web / Crew]. Other tools: Claude Code for [what], disclosed here for honesty.

## Kiro IDE, CLI, Web, Crew

| Surface | Used for | What was different |
|---------|----------|--------------------|
| IDE | [spec authoring, UI work] | […] |
| CLI | [headless test runs, backend for Crew sessions] | […] |
| Web | [one cloud task on the repo, if tried] | […] |
| Crew | [bots: names and standing goals] | [token use, where it helped, where it got in the way] |

## Spec-driven development

- Structure: three specs — `mould-engine`, `haunted-map`, `exorcism-pack` — each with requirements (EARS), design and tasks.
- Seed drafts were written before opening Kiro; Kiro then [refined requirements / generated design / generated tasks]. Link the commit that shows the diff: […].
- A place the spec stopped a bug: […].
- Compared with vibe coding: the [landing section] was vibe-coded on purpose. What went differently: […].

## Steering

- Files: `product.md`, `tech.md`, `structure.md`, `science.md`, `legal-tone.md`, `design.md`.
- The one that mattered most: `science.md`. Before it, Kiro [did what]; after, [did what]. Evidence: […].

## Agent hooks

| Hook | Trigger | What it does | Did it earn its keep? |
|------|---------|--------------|-----------------------|
| engine-tests-on-save | PostFileSave on `src/engine/**` | Runs unit and property tests | […] |
| cite-your-constants | PostFileSave on `src/engine/**` | Agent checks each new number has a source comment | […] |
| kiro-folder-guard | Stop | Fails if `.kiro` is ignored or LICENSE is missing | […] |

## Property-based testing

- Requirements with PBT enabled: [list IDs].
- Properties: index stays in 0–6; no growth below the critical curve; higher humidity never slows growth; parity with the reference; zero excess when indoor equals outdoor; input order does not matter.
- A counter-example it found: [the shrunk input, the bug, the fix, the commit]. If it found none, say so.

## Custom agents

| Agent | Role | Where used | Effect |
|-------|------|------------|--------|
| Building Physicist | Reviews engine changes against `science.md` | […] | […] |
| Housing Caseworker | Reviews report wording | […] | […] |
| Ghost Director | UI and motion | […] | […] |

## MCP

Servers used: [browser/Playwright for visual checks, GitHub, fetch]. What they enabled that would have been hard otherwise: […].

## Kiro powers

Powers installed: […]. What changed in the output: […]. Third-party tooling reached through them: […].

## What I would do differently

[…]
