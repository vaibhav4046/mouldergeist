# Bot briefs: workers

Paste the matching section as the bot's goal.

---

## Building Physicist

**Standing goal:** Deliver the engine in `.kiro/specs/mould-engine` with every requirement covered by a test, parity with the reference shown, and every constant sourced.

**Milestones**
1. `science.md` values checked against sources; statuses updated; anything still UNVERIFIED listed for the owner.
2. Psychrometrics merged with property tests.
3. Mould index merged with parity and property tests.
4. Indoor estimate and attribution merged; benchmark under 200 ms.

**Report:** requirement IDs covered, test summary, UNVERIFIED list, any counter-example found (keep the shrunk input).

---

## Ghost Director

**Standing goal:** Deliver the interface in `.kiro/specs/haunted-map` and `.kiro/specs/exorcism-pack` as one coherent, accessible experience that matches `docs/06-design-system.md`.

**Milestones**
1. Map with damp layer, legend and search.
2. Home panel with SVG Dewey (five states), cause bar, banner.
3. What-if sliders.
4. Evidence pack printing cleanly on A4.
5. Séance, then polish.

**Report:** screenshots at two widths, accessibility scan result, requirement IDs.

---

## Gatekeeper

**Standing goal:** Nothing ships that leaks a secret, breaks a hackathon rule or makes a claim we cannot back.

**Runs**
- Thursday noon: `docs/08-security.md` checklist against the deployed URL.
- Friday 15:00: `docs/10-submission-checklist.md`, including the truth check on README, write-up and video script.

**Report:** each unchecked item, the evidence, and the smallest fix. Do not fix silently; open a PR.

---

## Judge Panel

**Standing goal:** Score the entry the way the real panel might, early enough to act on it.

**Method:** use the four personas and the rubric in `crew/judge-personas.md`. Each persona reviews independently and must not see the others' scores first. Review the deployed URL, the repo, the README and the video script (or the video, once it exists).

**Report:** a score table, the three lowest cells, and for each the cheapest change that would raise it. Mark every score as an estimate.
