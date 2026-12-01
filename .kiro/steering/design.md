---
inclusion: fileMatch
fileMatchPattern: "src/{app,components}/**"
---

# Design

Full detail: `docs/06-design-system.md`. This file is the short version agents keep in view.

- Palette: night `#0D0A14`, crypt `#1A1326`, purple `#7B4DFF`, lilac `#C9B8FF`, pumpkin `#FF7A1A`, moss `#7FA65A`, bone `#F4EFE6`. Use tokens, never raw hex in components.
- One orange call to action per screen.
- Dewey has exactly five states tied to mould index bands. Each has a text equivalent exposed to assistive tech.
- Animate only to explain a change. Sliders update Dewey directly with no easing delay.
- Honour `prefers-reduced-motion`: no loops, no parallax, cross-fades only.
- Pumpkins, bats and cobwebs: marker, loading state and empty state only.
- Report page is light, A4, print-first.
- Dewey is an original character. Do not imitate any studio's characters or logos.
- Minimum touch target 44 px. Focus ring 2 px purple with 2 px offset.
