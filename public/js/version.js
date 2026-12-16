// The game's release number and date, in one place. Every release raises the number by one and sets
// the date of its final commit (see CLAUDE.md). The service worker reads the number from this file in
// its own cache, so a waiting new version can say which it is.
// (The pattern comes from family-chess Phase 2g, phase-2g commit b54ada9, GPL-3.0-or-later.)
export const RELEASE = { number: 5, date: "2026-12-15" };
