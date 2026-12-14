# Phase 1 clarify gate

The builder's questions with the default it proposed, then the overseer's answers (2026-12-14).
Everything not mentioned in the answers was agreed as proposed.

## What was checked before asking

The sister project family-chess was read on origin/main (f094c9e, Phase 2f merged) and its Phase 2g
work on the local branch `phase-2g` at commit b54ada9 ("test: bring three Phase 2e tests to the
owner's new mate words"). The Phase 2g patterns reused here (fixed geometry from 100vw and 100svh,
the version line from one file, the release number in the service worker and "Version {n} is
ready.") were taken from that commit. If Phase 2g changes after its review, the two projects are
aligned in a later phase.

Measured with throwaway scripts (no files written), with the generator of Q6 and the solver of Q7:

- Deals 1 to 1000, step limit 2,000,000: 973 winnable (97.3 per cent), 27 not, none undecided.
  Steps to find a win: median 463, 99th percentile 245,300, most 459,959. Steps to prove a loss:
  median 399,270, most 588,241.
- 3,330 mid-game positions from 400 deals, limit 1,000,000: 1,874 still winnable, 1,456 not, none
  undecided; most steps 294,281 (win) and 588,241 (loss). About 2.3 million steps a second.
- A "play whenever you can" player, 200 seeded games per winnable deal: median share won 36.5 per
  cent, lowest tenth 2 per cent, top tenth 83.5 per cent. Share 50 per cent or more: 363 of deals 1
  to 1000.

## The questions (as sent, in short)

1. First commit on main (README and LICENSE), pushed once, then branch phase-1; trailer as
   family-chess.
2. Licence: GPL-3.0-or-later, copying and adapting family-chess's tested code.
3. Reuse the Phase 2g patterns from the unmerged local branch.
4. Stack as family-chess: Node 22, Playwright 1.65.2 with Chromium, the fonts as exact
   devDependencies vendored by `npm run vendor`, gitleaks 8.30.1, pinned Actions, Dependabot. No
   third-party runtime code.
5. Headers in vercel.json mirrored by serve.mjs; a stricter CSP (no wasm, no unsafe-inline, no data:
   images); a manual post-deploy check.
6. Deal generator: card id suit*13 + rank (clubs, diamonds, hearts, spades; ace 0 to king 12);
   mulberry32 seeded by the deal number and a Fisher-Yates shuffle from 51 down; shuffled[0..27]
   the peak slots (row 1 left to right, then rows 2, 3, 4), [28] the first waste card, [29..51] the
   stock, top first; deal numbers 1 to 1,000,000.
7. Solver: depth-first search over (cleared, turned, waste rank), each state once, typed-array hash
   table; fixed order (peak slots by number, the stock last); won with its line, lost, or unknown;
   one limit everywhere, 1,000,000 states; "ways to win" estimated by the playout share, not counted.
8. Easy rule: proved winnable and the seeded "play whenever you can" player wins at least 100 of 200.
9. Ahead-of-time file `public/data/deals.json`, the first 5,000 easy deal numbers; a unit test
   rechecks a sample of 100; `npm run deals:check` regenerates it all in its own CI job.
10. Winnable only on: next number in the list per device, wrapping; off: random 1 to 1,000,000.
11. Fixtures: hand-built layouts, known winnable and unwinnable deals, an independent brute-force
    check of some "lost" answers, a tiny limit for "unknown", a wrapped Worker in the browser.
12. Rules as the brief; flip at once; won at once; "No more moves" by itself; no dragging.
13. Undo one action, unlimited, counted; none after the end.
14. Hint in a Web Worker: "Looking for a hint...", a ring and "Play the 7 of hearts." or "Turn the
    next card.", "This deal can no longer be won." with New deal and Undo, "No hint found."; every
    press counts; the game never checks by itself.
15. "This deal can be won." on list deals?
16. A deal counts once a move is made; Give up and New deal mid-game always confirm and count as
    lost with a move made; finished screen words; New deal and Statistics.
17. Moves to win: plays and turns in the final record.
18. `family-solitaire:game` version 1 { version, id, deal, moves, undos, hints, result }, checked and
    replayed; a committed version 1 fixture must always load.
19. `family-solitaire:prefs` and `family-solitaire:stats` (with lastCounted); never trimmed.
20. Reload opens the game in progress or the finished game; the back arrow keeps the game; Play reads
    "Continue".
21. Start screen; the name "TriPeaks"?
22. Game screen in one column with fixed heights.
23. Geometry: pitch floor((min(100vw, 744px) - 12px) / 10), capped by the height; card pitch - 2
    wide, 1.4 times as tall; stock and waste 1.5 times (1.2 on a computer); a 150 ms move by a copy.
24. Peak cards cannot be 44 px wide (ten need 440 px on a 412 px screen): their target is the whole
    card (38x53 at 412, 32x45 at 360), above WCAG 2.2 AA's 24x24.
25. Big index: rank 0.56 and suit 0.44 of the card width; at 360 the rank glyph at least 12 px high,
    the suit at least 13x13, "10" fitting with 2 px each side; suits drawn as SVG.
26. Colours; four-colour deck later.
27. Test hooks as listed.
28. Words in `public/js/words.js`, textContent only; index.html has no visible words; licences.html
    exempt from the templates test, not from the names test.
29. Names test bans Microsoft, "Solitaire Collection", "Daily Challenge", "Star Club", "Premium
    Edition", Xbox.
30. Version from `public/js/version.js`, "Version 1, {date}", "Version {n} is ready.".
31. Offline as Phase 2f; a start switch only when the start screen opens with no game in progress.
32. Licences page: Inter, Fraunces and this project.

## The overseer's answers (2026-12-14)

1. Yes. One first commit on main (README and LICENSE), pushed once, then the phase-1 branch. Same
   trailer as family-chess's commits.
2. GPL-3.0-or-later, the same as family-chess. Copy and adapt its tested code (sw.js, build-sw,
   updates, serve, build-icons, safe storage, load-and-check, mulberry32). Each copied file says
   where it came from.
3. Yes. Reuse the Phase 2g patterns from the local branch. Name the commit taken from in this file
   (done above: b54ada9). If 2g changes after its review, align in a later phase.
4. Agreed.
5. Agreed, including the stricter CSP. Also add the manual post-deploy check workflow. The Vercel
   project family-solitaire already exists (AI Potential team) and deploys main.
6. Agreed.
7. Agreed. The estimate is acceptable: the easy rule (Q8) decides "easy", not a count of ways to win.
8. Agreed: proved winnable, and the playout player wins at least 100 of 200.
9. Agreed, including the deals:check CI job.
10. Agreed.
11. Agreed.
12. Agreed.
13. Agreed.
14. Agreed.
15. Yes, show "This deal can be won." on list deals. Show nothing on others.
16. Agreed.
17. Agreed.
18. Agreed.
19. Agreed.
20. Agreed.
21. Keep "TriPeaks".
22. Agreed.
23. Agreed.
24. Accepted: peak cards keep their whole card as the target (at least 32 x 45 at 360 wide), never
    overlapping. Everything else is 44 x 44 or more. Record the exception, dated, in CLAUDE.md.
25. Agreed.
26. Agreed. The four-colour deck comes later.
27. Agreed.
28. Agreed.
29. Agreed. Also ban "Microsoft Solitaire".
30. Agreed.
31. Agreed.
32. Agreed.

Not planned stays not planned: playing the same deal again, choosing a deal number, dragging, sound,
any count of days in a row.

## After the fresh review (2026-12-14)

The fresh review's verdict was "merge after fixes". The overseer's decisions, and what was done:

Real bugs:

1. Short or sideways screens shrank the cards to nothing (915x412 gave 19x27, 800x330 3x4, 1280x300
   0x0). Now the height's share never takes a peak card below 32x45, and a screen under 540 px high
   and at least 560 wide puts the table on the left and the header, message card and buttons on the
   right. Still from the screen size only. C6 sizes 915x412 and 800x360 added (the same steady-box
   checks). Not fixed: the width can still make cards smaller (320 wide upright: 28x39; sideways under
   about 612 wide).
2. A false sentence when `data/deals.json` failed to load. With the switch on, a deal now never comes
   from outside the list: Play tries the fetch again; if it still fails nothing is dealt and the start
   screen says "The list of winnable deals could not be loaded." with Try again.
3. Pull-to-refresh: `overscroll-behavior: none` on html, body and every scrolling box.
4. Two quick taps on Play could skip a deal: Play is ignored and off while a deal waits for the list,
   and each try at the list has 10 seconds of visible time, then the message of 2.
5. Statistics are read from storage again before a game is added (and when the screen opens).
6. The hint's worker is made when a game opens. CLAUDE.md says its message format must stay
   compatible, as the save format must.

Nits:

7. "This deal can no longer be won." became "This deal cannot be won from here.".
8. "This deal can be won." only for a deal picked from the list: saved as `fromList` in save version 2;
   a version 1 save loads as it was and counts as not from the list.
9. Chosen: keep the hint. After "This deal cannot be won from here.", Back then Continue show the same
   message and row (Undo, New deal, Close); the More row and confirms close on leaving.
10. The message card is 168 px high under 380 px wide; every long message with the info line fits at
    all eight sizes tested (412x915, 390x844, 360x740, 360x640, 320x568, 915x412, 800x360, and
    1280x800). Longer words show "Scroll down for more." until scrolled to the end.
11. The start screen's header is 56 px high.
12. `public/LICENSE.txt` (the same text as `LICENSE`) is shipped and linked from the Licences page.
    Inline text links may stay under 44 px (WCAG 2.2, 2.5.8 exempts them); noted in CLAUDE.md.
13. A start switch also sets the start-screen mark.
14. CLAUDE.md says a deal undone back to no moves is not counted.
15. `scripts/post-deploy-check.mjs` also checks a vendored LICENSE is served as text.
16. The solver refuses a limit above half its set's size (2^20).

Tests:

17. The card-move test waits for `#flying` to be empty with expect, no sleep.
18. The late-hint test holds the solver's answer until released, no sleeps.
19. Removed the unit test that read app.js and the worker's source with regular expressions; the
    browser tests in `test/browser/hint.spec.mjs` cover the behaviour (a proved win, a proved loss,
    "No hint found." for unknown, a worker error and a worker that cannot start).
20. The index-size test checks `document.fonts.check` for Inter first.
21. A unit test builds the cover table from `SLOT_PLACE` and compares it with `COVERED_BY`.

The table stays in the middle of its room; the owner will decide after trying it.

## After the targeted re-check (second fix round, 2026-12-14)

Verdict: merge after fixing A.

- A (fixed). Keep playing did not cancel a New deal waiting for the list, so the game was later given
  up and a new deal opened; and Try again beside Continue could give a game up with no confirm. Each
  waiting deal now has a ticket; Keep playing, Continue, any move, Undo, Back and the switch cancel it,
  and it goes on only if its ticket is still current. While it waits on the game screen the message
  card says "Getting the list of winnable deals..." and the confirm button is off (Keep playing stays on,
  since it is what cancels). Try again is offered only when no game is in progress; Continue clears the
  failure's words. Two browser tests.
- B (fixed). At 360x500 the parts overlapped by a few pixels. Under 530 px high and under 560 wide the
  message card is 128 px and the piles 1.4 times a peak card (1.2 made the stock 38 px wide, under the
  44 px rule), so the cards keep 32x45. 360x500 is in the shape test, which now also checks that the
  header, table, piles, message card and buttons never overlap.
- C (recorded). The computer-window jump at 540 px high is noted in CLAUDE.md as known.
- D (fixed). With storage blocked or full, the page's own statistics are used (the copy with more games
  played), so counting goes on for the session. Browser tests for both.
- E (recorded). fromList is trusted from the save; only a hand-edited save could make the claim false.
