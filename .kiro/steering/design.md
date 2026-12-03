---
inclusion: fileMatch
fileMatchPattern: "src/{app,components}/**"
---

# Design System (1818 Cloth-and-Vellum Gothic Book Atlas)

## Aesthetic Direction

- **Landing page (`/`):** Clothbound dark-ink cover hero (`#120D1A`) transitioning into warm Georgian vellum study plates (`#F2E9D8` / `#FAF4E8`) with copperplate illustrations (`public/art/*.jpg`), high-contrast ink (`#191321`), and accessible ember accents (`#A3430C` on vellum, `#E87A2E` / `#FFB37A` on dark ink).
- **Atlas workspace (`/radar`):** Real-time Esri Clarity / World Imagery satellite + MapLibre GL JS + unified Three.js condensation mist custom layer, framed by translucent gothic ink glass panels (`kiro-glass`, `#120D1A`), crisp `#F2E9D8` parchment text, and non-overlapping HUD anchors.
- **Typography:** Fraunces (`--font-display`), Cormorant Garamond (`--font-editorial`), Newsreader (`--font-book`), Satoshi (`font-sans`), and IBM Plex Mono (`--font-mono` with `tabular-nums`).

## Canonical Risk Encoding (Shared Across Every Surface)

- **Low Risk (`0-34`):** Sage `#5EA876` / `#94C79E`
- **Watch (`35-69`):** Lantern Ember `#E87A2E` / `#FFB37A`
- **High Damp Risk (`70-100`):** Crimson `#E85D75` / `#F08CA2`

## Accessibility & Print Rules

- WCAG AA contrast (`>= 4.5:1`) on both dark ink and warm vellum surfaces.
- Full keyboard navigation: visible `:focus-visible` outlines, WAI-ARIA `tablist`/`tab`/`tabpanel`, `Escape` dismiss on dialogs, `aria-live="polite"` on voice transcripts and status notes, and `prefers-reduced-motion` honoured everywhere (zero `essential: true` MapLibre overrides).
- `@media print` renders `.print-panel` and `.print-letter` in crisp dark ink (`#111827`) on white A4 paper (`#ffffff`) with `.no-print` chrome hidden.
