---
inclusion: always
---

# Tech

- Next.js (App Router), TypeScript strict, Tailwind, MapLibre GL JS.
- Tests: Vitest, fast-check for property-based tests, Playwright for end to end.
- The engine in `src/engine/` is pure: no network, no DOM, no dates from the system clock. Inputs in, numbers out.
- The engine runs in a Web Worker in the browser.
- Server routes exist only to hide keys, orchestrate live reasoning, and cache upstream calls: `/api/geo`, `/api/epc`, `/api/weather`, `/api/autoresearch`, `/api/health`. They validate input, rate limit, and log nothing about the query.
- `/api/autoresearch` uses Groq (`GROQ_API_KEY`, `GROQ_MODEL`) as the main Qwen reasoner/orchestrator running a `karpathy/autoresearch`-style propose → evaluate against the deterministic VTT engine → keep/discard ratchet loop over live building/weather evidence; `src/engine/` stays strictly pure TypeScript.
- Production scaling: `Dockerfile` (Next.js standalone) and `k8s/` manifests (Deployment, ClusterIP Service, HPA) support multi-user horizontal scaling alongside final Vercel deployment.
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
