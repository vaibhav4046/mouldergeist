> **STALE IN PARTS — read before filming (2 Dec 2026).** Dewey the mascot was removed from the app (PR #7) and the pure-Three.js street world was replaced by the real satellite atlas (PR #8). The shots below that show Dewey, a "séance time-lapse", "Banish", or a Three.js street world do not match the current build. Use the corrected shot list in `docs/SUBMISSION-CHECKLIST-FINAL.md` instead. The timing, caption and music rules below are still good.

# Demo video plan

Target length **2:50**. Hard limit 3:00; judges need not watch past it. Public on YouTube. 1920×1080.

## Rules to respect

- No copyrighted music. Use music you have a licence for and keep the licence. Check the terms of any AI-generated track before using it.
- No third-party trademarks or logos you lack permission for.
- Show the project working on the device it was built for: real screen capture of the deployed URL, not mock-ups.

## Tools

- **Screen capture:** OBS or the OS recorder, 60 fps, browser at 1920×1080, cursor highlighted.
- **Motion graphics and captions:** HyperFrames (open source, HTML → MP4). See `docs/12-tooling.md` §3.
- **Voice-over:** your own voice is the most credible. If you use ElevenLabs, pick a stock or your own cloned voice, never someone else's, and say in the description that the narration is synthetic.
- **Captions:** word-by-word highlight, bottom third, white on a `--crypt` pill, current word in `--pumpkin`. Keep them inside title-safe margins.

## Shot list

| Time | Picture | Words (about 380 in total) |
|------|---------|----------------------------|
| 0:00–0:12 | Black. A phone notification slides in: "This is condensation caused by your lifestyle." Dewey peeks from the corner. | "Every winter, renters across Britain get this message." |
| 0:12–0:30 | Three numbers land one by one, each with its source in small type. | "One in nine private renters in England lives with damp. It's invisible in September and all over the wall by January. And nobody can say whose fault it is." |
| 0:30–0:40 | Title: MOULDERGEIST. Map of Britain fades up, fog drifting. | "So I built a ghost that can." |
| 0:40–1:05 | **Live capture.** Type a Liverpool postcode. Map flies. Panel opens. Dewey appears at "Haunt". | "Type a postcode. Mouldergeist pulls ten winters of hourly weather and the building's energy certificate, and runs a mould-growth model from Finnish wood science, hour by hour." |
| 1:05–1:25 | **Live.** Séance time-lapse: Dewey swells through a winter. Cause bar fills: weather, building, habits. | "This is one winter in twenty seconds. And this is the answer nobody had: how much is the weather, how much is the building, how much is you." |
| 1:25–1:45 | **Live.** Sliders: dry clothes outside (small change), +2 °C (some), insulate wall (Dewey collapses to a wisp). | "Then starve him. Some fixes are yours. Some are your landlord's. Now you can see which." |
| 1:45–2:00 | **Live.** Click Banish. Evidence pack scrolls: assumptions, chart, sources, banner. | "One click makes the evidence pack. It states its assumptions and its limits. It's a model, not an inspection, and it says so." |
| 2:00–2:35 | **Live capture of Kiro.** Spec requirement → generated task → hook firing on save → a property test failing with a counter-example → fix. Crew bot thread in a corner. | "I built it spec-first in Kiro. Requirements in plain English became tasks. A hook runs the physics tests on every save. A property-based test caught [the real bug] that my unit tests missed. Crew bots handled [what they really handled]." |
| 2:35–2:50 | Dewey waves, shrinks to a wisp, drips once. URL and repo. | "Mould isn't a lifestyle. Now you can show your working. Mouldergeist." |

Fill the two bracketed parts with what really happened. If no property test caught a bug, do not say one did; show the invariants passing instead.

## Build order on Friday

1. Record all live captures in one sitting, two takes each.
2. Record or generate the voice-over; time it. Cut words until it is under 2:45.
3. Assemble in HyperFrames: captures as video clips, titles and numbers as HTML scenes, captions from the transcript.
4. Watch it once with sound off (captions must carry it) and once with eyes closed (voice must carry it).
5. Upload public, add chapters, paste the link into Devpost.

## Checks before upload

- [ ] Under 3:00
- [ ] Every number on screen matches `docs/02-problem-evidence.md` and shows its source
- [ ] The banner is visible at least once
- [ ] Kiro section shows the real `.kiro` folder of this repo
- [ ] Music licence saved in `docs/licences/`
