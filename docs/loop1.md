# Loop 1 — Round 1 judging fixes (3 Dec 2026)

- Round 1 judging (10 personas): mean 39.4/50.
- All 22 closable gaps (B1-B22) implemented in PR #22, merged to main as e320eb7.
- Verified on the merged tree: Vitest 132/132, tsc clean, production build passes, layout E2E 2/2.
- This commit also serves as a redeploy trigger: the Loop 1 merge did not auto-deploy to Vercel, so this push tests the main to Vercel auto-deploy.
- Round 2 judging runs against the redeployed live site once /api/usage returns 200.
