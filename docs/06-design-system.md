# Design system

## Direction in one line

A cosy-creepy night map of Britain, lit in purple and pumpkin orange, with one soft, slightly slimy little ghost who tells you the truth about your walls.

"Soft 3D animated-film look" means rounded forms, squash and stretch, warm rim light and big readable eyes. Dewey is an **original** character. Do not copy any studio's characters, logos or title styles.

## Dewey, the Mouldergeist

- **What he is:** a droplet-shaped ghost made of condensation. Cute first, a bit damp second.
- **Shape:** teardrop body, two stubby arms, no legs, a drip that forms and falls from his chin. Large oval eyes with a single highlight.
- **Personality:** apologetic about being there. He would rather leave. He tells you how to make him leave.
- **Voice (UI copy):** short, first person, never blames. "I love a cold corner. Warm it and I shrink."

### Five states (one per index band)

| State | Mould index | Size | Colour | Face | Text equivalent |
|-------|-------------|------|--------|------|-----------------|
| Wisp | M < 1 | 40% | Pale lilac, translucent | Sleepy | "Low risk. No growth expected." |
| Damp | 1 ≤ M < 2 | 60% | Lilac with a green tinge | Curious | "Early risk. Growth only under a microscope." |
| Bloom | 2 ≤ M < 3 | 80% | Mossy purple, first spots | Awake | "Moderate risk. Growth likely in cold corners." |
| Haunt | 3 ≤ M < 4 | 100% | Dark purple, spots, drip | Wide-eyed | "High risk. Visible mould expected." |
| Infest | M ≥ 4 | 120% | Near-black purple, orange glow | Alarmed | "Severe risk. Widespread visible mould expected." |

Index band meanings must match the VTT scale in `science.md` once verified.

## Colour tokens

| Token | Hex | Use |
|-------|-----|-----|
| `--night` | `#0D0A14` | Page background |
| `--crypt` | `#1A1326` | Panels |
| `--kiro-purple` | `#7B4DFF` | Primary, links, focus ring |
| `--lilac` | `#C9B8FF` | Body text on dark, Dewey base |
| `--pumpkin` | `#FF7A1A` | Accent, warnings, one call to action per screen |
| `--moss` | `#7FA65A` | Mould spots, "building" in the cause bar |
| `--bone` | `#F4EFE6` | Headings, report paper |
| `--ink` | `#17121F` | Text on light (report) |

Check every text/background pair for AA contrast before use. The purple is a nod to Kiro's palette, not a claim of affiliation; confirm the hackathon's brand rules before using any Kiro logo.

## Type

- Display: a rounded, slightly wobbly display face for headings (pick one free-licensed font; candidates: Fraunces, Bricolage Grotesque).
- Body: a plain, highly legible sans (Inter or Atkinson Hyperlegible).
- Numbers: tabular figures for all data.

## Layout

- Map fills the screen. One side panel (right on desktop, bottom sheet on mobile).
- One orange button per screen.
- Report page is light, print-first, A4.

## Motion

| Thing | Motion | Duration | Reduced-motion fallback |
|-------|--------|----------|-------------------------|
| Dewey idle | Slow bob and breathe | 4 s loop | Still |
| State change | Squash, stretch, settle | 500 ms | Cross-fade 150 ms |
| Drip | Forms and falls | every 6–10 s | None |
| Map fly-to | Ease-out | 1.2 s | Jump cut |
| Fog layer | Parallax drift | 60 s loop | Static gradient |
| Séance | Timeline scrub | 20 s | Step chart |

Rule from the motion craft skills: animate only when it explains a change. No animation on anything the user triggers many times a minute (sliders update Dewey directly).

## Decoration budget

Pumpkins, bats and cobwebs are seasoning. Limit: one pumpkin lantern as the map's "you are here" marker, bats only in the loading state, cobweb only in the empty state. Everything else on screen is data.

## 3D (stretch)

A single three.js Dewey with soft physical shading replaces the SVG on capable devices. Ship the SVG first. The 3D version must keep the same five states and the same text equivalents, and must be skipped under reduced motion or low power.

## Logos

Use real marks only where you have the right to. No third-party trademarks in the video (hackathon rule). Credit data providers in text with their required attribution lines.

## Inspiration links supplied by the owner

Not opened or checked by the author of this kit. Browse them for ideas on motion and layout. Do not copy code, prompts or designs wholesale; check each site's licence before reusing anything.

**Motion prompt libraries**
- createmotion.io
- academy.codearia.com/en/apps/motion-prompts
- li-evan.github.io/awesome-opus-5.5-video-prompts
- motion-graphics.org
- scenes.design

**Sites that avoid the "AI look"**
- motionsites.ai and studio.motionsites.ai
- 60fps.design
- retouche.dev
- curated.design

**Landing page parts**
- jiro.build
- header.design
- landdding.com
- footer.design
- cta.gallery

How to use them: pick **one** header, **one** call-to-action pattern and **one** footer you like, note what makes each work (spacing, type size, motion timing), and write that as a rule in this file. Then build your own.

## Design skills for the agents

See `docs/12-tooling.md` §4 for install commands (Impeccable, Taste Skill, Emil Kowalski's design-engineering skill).
