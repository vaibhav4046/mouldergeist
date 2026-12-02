# Security

Scope: a small public web app with three proxy routes and optional Google sign-in. Aim for sensible and checkable, and describe it accurately. Do not write "bank-grade" or "military-grade" anywhere.

## Threats that matter here

| Threat | Control |
|--------|---------|
| API key leak | Keys only in server env vars. Nothing prefixed `NEXT_PUBLIC_` holds a secret. Secret scan before push. |
| Abuse of proxy routes | Validate inputs (postcode regex, lat/lon bounds). Rate limit per IP. Cache responses. Allow only the three upstream hosts. |
| Server-side request forgery | Routes build upstream URLs from validated parts; never accept a URL from the client. |
| Cross-site scripting | No `dangerouslySetInnerHTML`. Escape EPC text fields. Content-Security-Policy header. |
| Personal data | No addresses or postcodes logged or stored. Reports are generated in the browser. |
| Sign-in (if kept) | Auth.js, Google provider, JWT session in an httpOnly, Secure, SameSite=Lax cookie. No database. Sign-in gates nothing a judge needs. |
| Dependency risk | `npm audit` clean of high/critical or explained. Lockfile committed. |

## Headers (set in `next.config` or middleware)

- `Content-Security-Policy` - default-src 'self'; allow only the tile host, and `worker-src 'self' blob:` for MapLibre
- `Strict-Transport-Security` (Vercel serves HTTPS)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` - deny camera, microphone, geolocation unless used

## About "encryption"

Traffic is encrypted in transit by HTTPS. The app stores nothing server-side, so there is nothing at rest to encrypt. If saved homes ship, store them client-side or in the signed session; say exactly that in the README.

## Audit checklist (run for PR 12)

- [ ] `git grep -nE "(api[_-]?key|secret|token)\s*[:=]" -- . ':!*.md' ':!.env.example'` shows no real values
- [ ] A secret scanner (gitleaks or trufflehog) passes on full history
- [ ] `npm audit --omit=dev` reviewed
- [ ] Each API route rejects malformed input with 400 (tests exist)
- [ ] Rate limit returns 429 under a burst (test exists)
- [ ] CSP present on the deployed URL (`curl -I`)
- [ ] No address strings in server logs (check Vercel logs after a lookup)
- [ ] `.env.local` is in `.gitignore`; `.kiro/` is **not**
- [ ] EPC licence terms read; attribution text present
- [ ] Open-Meteo attribution link present where weather is shown

## "Cloudflare security audit"

The owner asked for one. Options, cheapest first: (a) run the checklist above and an online header scanner against the deployed URL; (b) if the domain is put behind Cloudflare's free plan, turn on its managed rules and bot protection and note it. Putting Vercel behind Cloudflare adds DNS work and a new failure point two days before a deadline; (a) is recommended for the hackathon.

## Agent permissions

Kiro Crew docs warn that a tool pre-approved in Claude Code's own settings can bypass Crew's approval flow. Review Claude Code's allowed-tools list before using it as a Crew backend, and keep the Crew sandbox on.
