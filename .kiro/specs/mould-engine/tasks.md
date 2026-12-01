# Tasks: mould engine

Seed draft. Let Kiro regenerate, then keep the numbering stable so PRs can reference it.

- [ ] 1. Psychrometrics
  - [ ] 1.1 Implement `satVpPa`, `vpPa`, `rhFromVp` with cited constants (Req 1.1–1.3)
  - [ ] 1.2 Unit tests at known points
  - [ ] 1.3 Property tests: round trip and monotonicity (Req 1.2, 1.4)
- [ ] 2. Mould index
  - [ ] 2.1 Verify the VTT equations in `science.md` against the paper; update statuses
  - [ ] 2.2 Vendor or port the model; record licence and decision
  - [ ] 2.3 Generate parity fixtures from the reference; commit the script
  - [ ] 2.4 Parity test within 1e-9 (Req 2.4)
  - [ ] 2.5 Property tests: bounds, no growth below critical, monotone in RH, order independence (Req 2.1–2.3, 2.5)
  - [ ] 2.6 Gap detection with typed error (Req 2.6)
- [ ] 3. Indoor estimate
  - [ ] 3.1 Verify moisture classes and temperature factors; update `science.md`
  - [ ] 3.2 Implement `excessPa` and `surfaceState` (Req 3.1–3.4)
  - [ ] 3.3 Property tests: identity case, monotone in fRsi, cap at 100
- [ ] 4. Summary and attribution
  - [ ] 4.1 Implement summary figures (Req 4.1)
  - [ ] 4.2 Implement three counterfactual runs and shares (Req 4.2–4.3)
  - [ ] 4.3 Property test: shares in range and summing to 1 or all zero
  - [ ] 4.4 Web Worker wrapper and benchmark (Req 4.4)
