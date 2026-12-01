# Design: haunted map

Seed draft. Let Kiro regenerate from the refined requirements.

## Components

| Component | Responsibility |
|-----------|----------------|
| `Map` | MapLibre instance, dark style, LA fill layer, keyboard handlers, fog overlay |
| `SearchBox` | Postcode input, validation, calls `/api/geo` |
| `HomePanel` | Orchestrates fetch → worker → render; holds assumptions state |
| `Dewey` | SVG character; props: `state`, `reducedMotion`; renders `aria-live` text |
| `CauseBar` | Three segments with labels and percentages |
| `Sliders` | Indoor temperature, moisture scenario, building profile; "you" / "landlord" tags |
| `Seance` | Timeline replay of one winter |
| `Banner`, `SourceLine` | Fixed copy from steering |

## Server routes

| Route | Input | Validation | Upstream | Cache |
|-------|-------|------------|----------|-------|
| `/api/geo` | `postcode` | UK postcode regex | postcode lookup service | 24 h |
| `/api/weather` | `lat`, `lon` | UK bounding box; round to 0.1° | Open-Meteo archive | 7 d |
| `/api/epc` | `postcode` | as above | EPC API with server-side key | 24 h; strip address fields before returning |

All routes: per-IP rate limit, 400 on bad input, no query logging.

## State

`place` → `weather` → `assumptions {profile, scenario}` → `result`. The worker receives `(weather, assumptions)` and posts `result`. Slider changes update `assumptions` only; weather is not refetched.

## Data files

- `public/data/la-damp.json`: `{ code, name, dampPct }[]` built by a script from the housing survey spreadsheet; the script and the source URL are committed.
- `public/data/la-boundaries.json`: simplified geometry with matching `code`.

## Dewey states

Bands and labels come from `docs/06-design-system.md`. The mapping function lives beside the engine types so tests can cover it.

## Accessibility

- Map container has a text summary and a "skip to results" link.
- Arrow keys pan, plus/minus zoom when the map has focus.
- State changes announced with `aria-live="polite"`.
- All motion gated on `prefers-reduced-motion`.

## Tests

- Component tests for band mapping and banner presence.
- Route tests for validation, rate limit and address stripping.
- Playwright: search a postcode on fixture data, see Dewey, move a slider, open the report.
