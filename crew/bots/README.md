# Kiro Crew bots

Create bots in the Crew app (Bots → add → start from a custom agent → paste the brief as the goal → approve milestones). See `docs/12-tooling.md` §1.

Start with **two**. Add more only if they pay for themselves in tokens.

| Order | Bot | Starts from agent | Backend | Heartbeat |
|-------|-----|-------------------|---------|-----------|
| 1 | Chief of Staff | default | Kiro CLI | every 30 min while you work; off overnight |
| 2 | Building Physicist | `building-physicist` | Kiro CLI | off; runs when given a task |
| 3 | Ghost Director | `ghost-director` | Kiro CLI or Claude Code | off |
| 4 | Gatekeeper (security + release) | default | Kiro CLI | once, Thursday noon |
| 5 | Judge Panel | default | Kiro CLI | once, Thursday evening; once, Friday noon |

Every bot gets the same three standing rules:

1. Work from `docs/07-pr-plan.md`, one PR per item, MUST first.
2. Follow `CLAUDE.md`. Report only what you ran and saw.
3. Stop and ask before anything irreversible or anything that costs money.
