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
- `game-v3.json`: a saved game in version 3 of the save format (version 2 plus `score`), written by
  hand on 2026-12-15 for Phase 2 (the first five moves of deal 6's winning line: 10, 20, 30 and 40
  points in one run, then a turn). Every later version must keep loading it, `game-v1.json` and
  `game-v2.json`.
