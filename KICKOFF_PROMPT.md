# Kickoff prompt

Paste everything in the box into Claude Code, opened in the unzipped folder.

```
You are building MOULDERGEIST for the Kiroween 2026 hackathon. The plan is in this folder.

1. Read START-HERE.md, CLAUDE.md, docs/07-pr-plan.md and docs/12-tooling.md in full.
2. Run Phase 0 from docs/07-pr-plan.md: check the tools on this machine, initialise git,
   and tell me exactly which of the human-only jobs in START-HERE.md you are waiting on.
3. Then work through the PR plan in order. One PR per item, MUST items first.
   For each PR: branch, build, run the tests, open the PR with evidence, then move on.
4. Follow CLAUDE.md at all times. In particular: never claim something is verified unless
   you ran the check, never commit secrets, and stop and ask me before anything that
   cannot be undone or that costs money.

Start now with Phase 0 and report what you found.
```

## Follow-up prompts you may need

- **Hand work to Crew bots:** `Set up the Kiro Crew bots from crew/bots/ following docs/12-tooling.md §1, then tell me what I need to approve in the Crew app.`
- **Status:** `Show the PR plan as a table: done, in review, blocked, not started. Say what is blocking each blocked item.`
- **Judge pass:** `Run the judge panel in crew/judge-personas.md against the deployed URL and the README. List the three lowest scores and the cheapest fix for each.`
- **Freeze:** `Feature freeze. Finish open PRs only, then run docs/10-submission-checklist.md and report every unchecked item.`
