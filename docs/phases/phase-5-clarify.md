# Phase 5 clarify gate

The builder's questions with the default it proposed, then the overseer's answers (15 December 2026,
under the owner's standing approval). Phase 5 is Version 5: weekly levels, themes, card backs, tables,
rewards and fireworks. The owner's words are in the brief
(`/home/claude/briefs/solitaire-phase-5-brief.md`, not committed); the 16 approved card backs and the
two scripts that drew them came from `/home/claude/briefs/backs/`.

## What the builder found before asking

- origin/main is 47d2bb2 (Version 4).
- All 16 backs, drawn at 32x48 and in a 23-card fan on the felt, read clearly; each has its own white
  border, so the fan's edges show.
- With look.test's own method, the approved Teal centre #24807a gives white 4.73:1 but the quieter
  words (#e3ece4) only 3.91:1. Every other table passes everything (the lowest: Walnut, quieter words
  4.83:1).

## The questions, the proposed defaults and the answers

1. **Week number.** Whole weeks since Monday 14 December 2026 00:00 UK time (week 0). The UK calendar
   date comes from `Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London" })`; week = floor((days
   from 2026-12-14 to that date) / 7), negative before it. In `public/js/week.js`. Tests: Sunday 23:59:59
   and Monday 00:00 in winter and summer, the weeks of both clock changes, other time zones (New York,
   Tokyo, Sydney, UTC). *Agreed.*
2. **A clock moved to another week** (backwards too): that week's ticks start again; rewards kept.
   Recorded as a known case. *Agreed.*
3. **Boards.** A separate committed list: the first 3,120 easy deals (same solver, limit and easy
   rule) from deal 500,001 upwards; free play deals only from deals.json (last deal 13,479), so a board
   can never come up in free play. 260 weeks, then the list starts again. Week w: list[12 * (w mod 260)
   + 3 * (level - 1) + (board - 1)]; strictly ascending, so no repeat within a week. *Agreed.*
4. **File.** A generated ES module, `public/js/level-deals.js`, imported directly (always there, also
   offline, no loading state). `scripts/find-level-deals.mjs`, `npm run levels`, `npm run
   levels:check` in the deals CI job; a unit test re-solves a sample of 20 weeks and replays each line,
   and checks every week for repeats. *Agreed.*
5. **Level game key.** `family-solitaire:level-game` version 1 `{ version, id, week, level, board,
   deal, moves, undos, hints, result }` (result null, "won", "lost"), checked field by field and
   replayed, the deal matching the list. One level game at a time; free play and Continue unchanged.
   *Agreed.*
6. **Levels screen to a game.** A board button plays that board (or continues it). Another board while
   one has a move made asks "Start board {b} of {name}? Your game on board {b0} will end." with "Start"
   and "Keep it"; the ended game is not counted. *Agreed, the words as proposed.*
7. **Rows in a level game.** Restart (circular arrow), Hint, Undo 5, Undo. With a move made Restart asks
   "Start this board again?" with "Restart" and "Keep playing"; a restarted or left level game is not
   counted. Off with no moves. *Agreed.*
8. **Finished rows.** Won with an unwon board left in its level: "Next board" and "Levels"; lost:
   "Try again" and "Levels"; won after its week ended: "Levels" only. Back arrow: level game to Levels,
   Levels to start. *Agreed.*
9. **Reload.** A reload with a level board's screen open reopens it (a one-time sessionStorage mark,
   `family-solitaire:level-screen`); a fresh start opens as before. Update rules unchanged. *Agreed.*
10. **The week's end.** A board on screen plays to its end, counts in statistics and XP, ticks nothing.
    An unfinished level game of a closed week found later is removed quietly and counted nowhere. The
    Levels screen then says "A new week has begun, with new boards for every level." (first opening in
    a new week after a week with progress or a level game, until the player leaves the screen).
    *Agreed.*
11. **Statistics.** A level game counts only in a new "Levels" group: "Boards played", "Boards won",
    "Levels finished", "Weeks with all four levels finished". Its score adds to the XP (score store
    xp and counted ids only). A "This board" section while a level game is saved. *Agreed; Total XP
    stays where it is.*
12. **Game line.** "Level 2: Valley, board 1 of 3"; 13 px under 380 wide if it does not fit on one
    line (measured, tested). *Agreed, with the measured fallback.*
13. **Levels screen.** Theme name, week lines, four rows (the theme's back for the level as picture,
    dimmed with a lock mark until unlocked; "Level 1: Foothills"; "Open", "Finished" or "Opens when
    Foothills is finished."; three 44x44 board buttons 1, 2, 3, a tick when won, the next unwon board
    cream). Scrolls on short screens. *Agreed.*
14. **Week words** (UK time, no clock): "Open until the end of Sunday, UK time."; Monday to Saturday
    "{n} days left, counting today."; Sunday "Today is the last day of this week's levels."; all four
    done "All four levels finished this week." Worked out on opening, on coming back into view and on a
    60 s check that redraws only when the UK date changed. *Agreed.*
15. **Choices key.** `family-solitaire:style` version 1 `{ version, theme, back, table }`, written only
    when the player chooses, read tolerantly. *Agreed, the tolerant reading: a value Version 5 does not
    know, or a locked back or table, shows the default and the store is left exactly as it is, never
    removed and never rewritten with defaults. CLAUDE.md records that later versions may add values to
    this key because Version 5 keeps what it cannot read (the look store's own rule is unchanged).*
16. **Progress key.** `family-solitaire:levels` version 1 `{ version, week, boards, backs, weeks,
    levels, games, counted }`; a level's reward is given in the same write that ticks its third board,
    only if that board was not ticked already; its XP then goes to the score store. *Agreed.*
17. **compat.test** runs Versions 1 to 4's storage code against every Version 5 store. *Agreed.*
18. **Back files.** Copied byte for byte to `public/backs/`; `styles.py` and `all16.py` to
    `assets/backs/` for the record; a unit test of their SHA-256 and that nothing can run or fetch.
    *Agreed.*
19. **Drawing a back.** An `<image>` in our 100 by 150 SVG (our blue back unchanged); the fan's edges
    by per-back CSS rules; the motion copies use the same drawBack(); tests of loading, no CSP
    violation, not blank, differing from the felt; screenshots of all 16. *Agreed.*
20. **Tables.** `html[data-table]` sets the three felt colours; Walnut's grain lines only darker;
    look.test over all six; the theme-color meta follows the table's edge colour (flagged). *Agreed.*
21. **Teal's contrast.** *The alternative: Teal's centre is darkened just enough that every word
    colour, the quieter #e3ece4 included, reaches 4.5:1 on look.test's method, with a small margin; the
    middle and edge colours stay as approved; one text colour system on every table. Recorded in
    CLAUDE.md as a change from the approved design page, made for contrast.*
22. **Settings.** Theme (four), Card back ("Blue", then rows Level 1 to 4 with that level's back from
    each theme; a locked row dimmed with a lock and "Finish level {n} in any week to unlock these
    four."), Table (Classic green then the five; "Finish all four levels in a week to unlock the next
    table."; "Every table is unlocked."). *Agreed.*
23. **XP.** 250 a level, 500 more for all four in a week, added once, shown on the level-complete
    screen. *Agreed.*
24. **Level-complete screen.** As proposed (the back large, first-time and later words, XP, "Next
    level" / "Back to levels"; after level 4 the week's words and the table). *Agreed.*
25. **Fireworks.** Canvas, seeded, pure function of time; warm colours, never pure white; a capture
    pointerdown ends them and the tap goes on; 1.2 s (2 bursts), 2.5 s (5), 5 s (10); bursts 400 ms
    apart or more, sparks fade over 300 ms or more. *Agreed.*
26. **Flash measurement.** Every frame at 60 fps at 412x915 and 1280x800; mean relative luminance in
    each 341x256 window; WCAG general flashes; at most 3 in any second; no frame more than 5 per cent
    near-white; no saturated red. *Agreed.*
27. **Reduced motion.** A soft gold halo, 400 ms in, 400 ms held, 700 ms out (1.5 s), for all three
    sizes; an agreed exception to Phase 3's "nothing fades". *Agreed.*
28. **Start screen and words.** Play/Continue, Levels, Statistics, Settings (2x2 sideways); every word
    in words.js. *Agreed.*
29. **Names.** *Agreed: ban "Achievements"; a test that no screen says "challenge"; "event", "badge"
    and "quest" are not used anywhere the player reads.*
30. **Version 5 and the update test from 47d2bb2.** *Agreed.*

## Agreed test edits

(a) `z-offline-v3.spec.mjs` serves Version 4's own files (47d2bb2) for its "after" side. (b) Tests
that list the start screen's buttons or check its fit gain Levels. (c) The Phase 1 out-of-scope items
"playing the same deal again" and "levels" change in CLAUDE.md (level boards can be replayed; free play
still cannot). (d) The screens that scroll gain Levels and the level-complete screen. (e) Release or
version tests that pin 4 move to 5. Each edit made is listed exactly in CLAUDE.md and the report.

## Addendum 1: the owner's new scoring, streaks and milestones (15 December 2026)

The owner asked, through the overseer: "find out MS scoring and replicate", streaks rewarded the same
way, and score milestones of 20,000, 40,000 and 60,000, "just a mental milestone, would be nice to
include in statistics". The overseer's points and the builder's choices where it was asked to propose:

1. **Scoring from Version 5** (the well-known TriPeaks scoring; rules of scoring are nobody's art or
   names): the k-th card of a streak scores 100 + 200 x (k - 1), so a streak of n cards scores
   100 x n x n; turning a stock card ends the streak; clearing a peak (its top card, slot 0, 1 or 2)
   scores 500 for the first peak cleared in the game, 1,000 for the second and 5,000 for the third; no
   bonus for stock cards left; no penalties. The most a deal can score is 84,900. In `SCORE` in
   `score.js`, still worked out from the moves only.
2. **The stores.** `family-solitaire:score` stays exactly as Version 4 reads it: the XP keeps adding
   (now bigger numbers); its free play best, total and count stay as they were and are no longer shown.
   The new scale has a new key, `family-solitaire:scoring` version 1 `{ version, best, total, scored,
   streak, bands, counted }` (best score, total and games scored for the average, the longest streak
   ever, the games in each band, and the last 20 game ids), checked field by field, the newest copy
   (more games scored) wins. Free play and level games both count in it. Statistics shows it in a group
   of its own, "Scores", with the muted line "Scores from Version 5 use the new scoring."
3. **Streaks** are rewarded by the rising points. "Longest streak" is on Statistics (free play and
   levels together). No new animation, pop-up or message; the header does not show the current streak
   (the default, agreed).
4. **Level milestones.** A level's total is the sum of its three boards' best winning scores this week;
   the milestones 20,000 after board 1, 40,000 after boards 1 and 2, 60,000 after all three. The levels
   store gets `scores` (each ticked board's best winning score this week), `bestTotal` and `reached`
   (levels whose total reached 60,000, counted once a level a week). Statistics' Levels group shows
   "Best level total", "Levels reaching 60,000", this week's total of each level ("{name} this week"),
   and the muted line "Milestones: 20,000 after board 1, 40,000 after boards 1 and 2, 60,000 after all
   three." The level-complete screen says "Level total: {n}." Never needed to open or unlock anything;
   nothing is said when one is missed.
5. **XP rewards** scale with the new points: 5,000 XP a level and 10,000 more for all four in a week.
6. **Tests** as listed; earlier tests that pin the old SCORE values or the old store's free play
   updates are changed only as agreed edits, listed in CLAUDE.md.

## Addendum 2: won, lost and score bands on Statistics (15 December 2026)

The owner: "stats should include how many games won/lost and how many hit 20k, 40k, 60k."

1. Free play keeps Played, Won, Lost. The Levels group shows "Boards played", "Boards won" and "Boards
   lost" (a lost board ended "No more moves"; restarted or left boards are not counted).
2. In `family-solitaire:scoring` (`bands`), from Version 5 on, free play and level games together:
   "Games scoring 20,000 or more", "Games scoring 40,000 or more", "Games scoring 60,000 or more" (a
   game counts in every band it reaches, won or lost).
3. The level milestones stay: "Levels reaching 60,000" and "Best level total".
