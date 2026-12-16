# Where the fixtures come from

- `deals.json`: deal numbers and figures worked out with this project's own deal generator and solver
  (`public/js/deal.js`, `public/js/solver.js`) on 2026-12-14, with the step limit of 1,000,000.
  `snapshots` are the shuffled cards of deals 1 and 1,000,000, so a change to the generator fails a
  test. `winnable` and `unwinnable` are deals the solver proves; the unit tests also check the
  "unwinnable" ones with a second, independent search over the rules module.
- `game-v1.json`: a saved game in version 1 of the save format, written by hand on 2026-12-14 from a
  real game of deal 6. Every later version of the game must keep loading it.
- `game-v2.json`: a saved game in version 2 of the save format (version 1 plus `fromList`), written by
  hand on 2026-12-14 after the Phase 1 fresh review. Every later version must keep loading it and
  `game-v1.json`.
- (A `game-v3.json`, version 2 plus `score`, was added during the Phase 2 build and removed in its
  fix round before release: the save stays version 2 and the score is worked out from the moves, so
  that a Version 1 page still open never throws a game away.)

## backs-sha256.json (Phase 5)

The SHA-256 of each of the 16 card backs the owner approved on 15 December 2026, worked out from the
approved files as they were handed to the builder (`/home/claude/briefs/backs/*.svg`, not committed), so
`test/unit/phase-5.test.mjs` proves `public/backs/` holds them byte for byte.
