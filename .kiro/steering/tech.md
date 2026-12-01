---
inclusion: always
---

# Tech

- Next.js (App Router), TypeScript strict, Tailwind, MapLibre GL JS.
- Tests: Vitest, fast-check for property-based tests, Playwright for end to end.
- The engine in `src/engine/` is pure: no network, no DOM, no dates from the system clock. Inputs in, numbers out.
- The engine runs in a Web Worker in the browser.
- Server routes exist only to hide keys and cache upstream calls: `/api/geo`, `/api/epc`, `/api/weather`. They validate input, rate limit, and log nothing about the query.
- No database. No address or postcode is stored.
- Secrets only in server environment variables. Nothing secret behind `NEXT_PUBLIC_`.
- Every data panel renders a `<SourceLine>` with provider and licence text.
- Accessibility: keyboard, visible focus, `prefers-reduced-motion`, AA contrast, text equivalent for every ghost state.

## Commands

```
npm run dev      # local server
npm test         # unit + property tests
npm run e2e      # Playwright
npm run build    # production build
```

## Dependencies

Prefer the platform. Add a dependency only if it removes more risk than it adds. No paid services without the owner's say-so.
