# Strategy: how this entry scores

Researched 1 Dec 2026. Scores in this file are the author's judgement, not measurements.

## 1. The one-sentence position

> MOULDERGEIST is the only damp tool that runs a building-physics mould model hour by hour over real weather, tells a renter whether the cause is the weather, the building or their habits, and prints the evidence, with a ghost that *is* the chart.

Do **not** claim "first damp checker for renters". Mouldie already does EPC-based checks (see `03-novelty.md`).

## 2. The five criteria

Check the Rules tab for weights. Treat them as equal until you confirm otherwise.

| Criterion | What judges ask | What earns the marks here | Biggest risk |
|-----------|-----------------|---------------------------|--------------|
| Potential Impact | Real problem, real audience, would someone use it? | Official figure: 11% of private renters in England have a damp problem. A named user (a student renter). A free tool that needs no hardware. | Over-claiming accuracy. Keep the "model, not inspection" banner. |
| Technological Implementation | How thoroughly and skilfully is Kiro used? | Three specs with EARS requirements, steering that pins the science, hooks that run tests on save, property-based tests on physics invariants, custom agents, MCP, Crew bots. One real bug caught by a property test, shown on screen. | Kiro used as a wrapper. Fix: run the spec workflow in Kiro yourself. |
| Design | Complete, coherent, polished product? | One loop: find a home → meet the ghost → see the cause → starve it → print the pack. One palette, one mascot, one motion language. | Too many effects. A slow 3D scene loses more than it wins. |
| Innovation | Novel? Unusual tech or public data combined? | A 1999 Finnish wood-science model + British condensation standard + EPC register + English Housing Survey + 10 winters of reanalysis weather, stitched into a haunted map. That is the Frankenstein. | Looking like "Mouldie with a ghost". Lead with the physics and the cause verdict. |
| Presentation | Video shows it working end to end? Clear problem, audience, why? | Cold open on "it's your lifestyle", 20-second time-lapse of the ghost through a winter, the slider that starves it, the pack, 30 seconds of real Kiro. | Running over 3:00. Judges may stop watching. |

Ties are broken on Presentation, and Best Demo is its own prize. The video is worth a full day.

## 3. Making the Kiro use real

The seed specs in `.kiro/specs/` were drafted outside Kiro. That is fine as a starting brief, but judges score what **Kiro** did. So:

1. Open each seed spec in Kiro and run the spec workflow: let Kiro refine requirements, generate the design, and generate tasks. Keep the diff. The diff is your evidence.
2. Execute tasks from Kiro (IDE, CLI or Crew sessions on the Kiro CLI backend).
3. Let the hooks fire. Screenshot one firing.
4. Turn on property-based testing for the engine spec. Save the first counter-example it finds.
5. In the write-up, say plainly which parts were Kiro, which were Claude Code, and which were you.

## 4. Fit score (author's estimate, out of 10)

| Criterion | Now, on paper | If MUST PRs ship and the video is good |
|-----------|---------------|----------------------------------------|
| Potential Impact | 8 | 8 |
| Technological Implementation | 5 | 8 |
| Design | 4 | 7–8 |
| Innovation | 7 | 7–8 |
| Presentation | 0 | 7–9 |

Honest reading: a realistic shot at Best Frankenstein or Best Student Project (Frankenstein), an outside shot at the top three. Not a certainty.

## 5. Bonus prizes to stack

| Prize | Action |
|-------|--------|
| Best Student Project: Frankenstein | LinkedIn, student email, year and degree, school name. Keep proof of enrolment ready. |
| Best Demo | No extra step. |
| Bonus Blog | Public post on dev.to, Medium or Hashnode, saying it is written for Kiroween 2026. Add the URL. |
| Social Blitz | Post that **starts** with `#KiroweenHackathon26`, about your favourite Kiro thing. Add the URL. |
| Best Kiro Crew App | Needs a **separate** repo for an app built as a Crew app. Stretch only. |
| Ghost of Kiroween Past | Only if you registered for Kiroween 2025. |
| Best Startup | Only if you are a real founder. Skip. |

## 6. What to cut first if time runs short

1. Google sign-in and saved homes
2. 3D mascot (keep the SVG one)
3. CSV upload
4. Side-by-side compare
5. Crew bonus app

Never cut: the engine tests, the banner, the evidence pack, the video.
