# Phase 6 clarify gate

The builder's questions with the default it proposed, then the overseer's answers (16 December 2026,
under the owner's standing approval). Phase 6 is Version 6: a fourth board per level (the level board),
the level's score carried across its boards, peak bonuses shown, one tap to choose a back, a table or a
deck, and smoother cards. The owner's words are in the brief
(`/home/claude/briefs/solitaire-phase-6-brief.md`, not committed).

## What the builder found before asking

- main is f9665b8 (Version 5).
- The flip today squashes each face with scaleX and swaps faces halfway; a play glides with translate
  and scale (motion.js).

## The questions, the proposed defaults and the answers

All defaults were agreed (Q1 to Q30). The overseer's notes are in italics.

1. **Boards.** Boards 1 to 3 of each level stay Version 5's (LEVEL_DEALS[12 x (w mod 260) + 3 x (l - 1)
   + (b - 1)], from 500,001), so this week's Version 5 ticks and a Version 5 level game still name the
   same deals. The level boards come from a second list: the first 1,040 easy deals from 600,001
   upwards, LEVEL_BOARD_DEALS[4 x (w mod 260) + (l - 1)], in `level-deals.js` (npm run levels,
   levels:check). No repeat in a week, never a free play deal; a unit test re-solves a sample.
2. **Progress key.** `family-solitaire:levels-2` version 1, 16 ticks and 16 scores, every other field as
   Version 5's. Version 5's `family-solitaire:levels` is never written or removed by Version 6. At the
   first start with no new key it is built in memory from Version 5's (rewards, games, counted carried;
   this week's ticks mapped board for board), written only when something changes. *Agreed; record in
   CLAUDE.md as known: a Version 5 tab still open afterwards writes only the old key.*
3. **Level game key.** `family-solitaire:level-game-2` version 1, board 1 to 4 (Version 5's checker
   removes a board 4 game from its key). A Version 5 level game in progress is copied at the first
   start; the old key is left as it is. *Agreed.*
4. **A week begun under Version 5.** A level Version 5 finished counts as finished (its level board
   shown as won, no score); a level part-way keeps its ticks; no reward paid twice.
5. **Unlocks.** Three boards won: the level's back is unlocked at once and the level board opens. The
   level board won: the level is finished (5,000 XP, 10,000 more for the week, the level-complete
   screen, the level's fireworks, the next level opens). Levels finished counts level boards.
6. **The level board's back.** Played with the level's back of the current theme, that board only,
   unless the player chose a picture back; the saved choice never changes.
7. **Milestones.** 20,000, 40,000, 60,000 and 80,000 after boards 1 to 4; "Levels reaching 80,000",
   "Best level total" (four boards), both from Version 6, with "Level totals from Version 6 count four
   boards."; no 80,000 score band. *Agreed, including starting the four-board figures again.*
8. **Levels screen.** Each row: picture, name, status, then 1, 2, 3 and a wider "Spring board" button
   (the back's miniature), locked with "Win boards 1, 2 and 3 to open the Spring board." until the three
   are won; wraps on narrow screens; measured.
9. **Words.** "Level 1: Spring board" for the level board's game; the third board's finished screen adds
   "The Spring board is open." with "Play the Spring board" and "Levels"; the board's fireworks for the
   third board, the level's for the level board.
10. **Level total.** The other boards' best winning scores this week plus this board's score as it goes.
11. **Header.** "Level: 41,300" over "Board: 18,200" (16 px; 14 under 380; 13 under 340) in a level game;
    free play keeps "Score: n". *Agreed. If it cannot fit at 320 wide with 9,999,999 XP, say so with
    measurements rather than going below 13 px.*
12. **Finished screen.** "... Score for this board: 18,200. Level total: 59,500."
13. **Peak line.** The message line says "Peak cleared: 500." (1,000, 5,000) for 1.5 s, fading over its
    last 500 ms, read out once, free play and levels; reduced motion: no fade; replaced at once by a later
    move, a hint or a question. *Agreed.*
14. **Streak points** per card not shown.
15. **Tests:** the bonus is in the header's score at the tap that plays a top card, both kinds of game.
16. **Level-complete screen:** "Use this card back" / "Using this card back", "Use this table" / "Using
    this table", one tap, saved in the style key.
17. **"Card backs"** on the Levels screen opens Settings at the back group; Settings' back arrow returns.
18. **One tap in Settings** for every unlocked back, each table and both decks (tested).
19. **Measurement**, before and after, 412x915 touch, CPU 4x and 6x: rAF frame times (dropped, longest),
    the card's box frame by frame (jumps, the curve), and stepped strips; JPEGs and phase-6-motion.log.
20. **The flip:** rotateY 0 to 180 with 900 px perspective, faces with backface-visibility hidden, a lift
    to 1.06 and a shadow by opacity.
21. **Timings:** play 300 ms, flip 320 ms ease-out (60 ms between freed cards), the stock turn's 250 ms
    slide turned the same 3D way, undo 300 ms, Undo 5 90 ms a step; all in MOTION.
22. **No work in the frames:** copies built before the first frame, will-change, pictures decoded at the
    start and on a change, drawings cloned; Phase 3's rules kept and tested.
23. **Agreed edits** to the Phase 3 timing tests, each listed. *Q20 to Q23 agreed. Keep the motion
    honest: measure before and after with the same method and report the numbers plainly, including if
    a 6x throttle still drops frames.*
24. **Version 6**; z-offline-v5.spec.mjs from f9665b8; z-offline-v4 serves 47d2bb2 then f9665b8.
25. **compat-6.test** with Versions 1 to 5's storage code.
26. **Words** as listed in the gate.
27. **Statistics:** "This board" names the level board.
28. **Checks and screenshots** as usual (small JPEGs).
29. **Ports** 4183 and 4199 only; only the builder's own processes are stopped.
30. **Flag.** *Keep the default: a level Version 5 finished counts as finished this week, with no level
    board for it, so no reward can be paid twice. Say it in CLAUDE.md as known, and on the Levels screen
    show such a level as "Finished" exactly as other finished levels, with nothing extra said.*

## The owner's correction (16 December 2026)

The owner first wrote "The scoring doesn't carry to the fourth board", then corrected it: "I mean I
don't want it to carry to the fourth board." So, replacing Q7 and Q10 to Q12 where they differ:

- The level total is boards 1 to 3 only. On boards 1 to 3 the header shows "Level: n" over "Board: n"
  (the best winning scores of the level's other two boards this week plus this board's score as it
  goes).
- The level board stands alone: its header shows only its own score, as free play does ("Score: n"),
  and its score is never added to the level total. Its finished screen says its own score only.
- The level-complete screen shows "Level total: n." for boards 1 to 3 and, as its own line, "Score for
  the {name} board: n." (the builder's words).
- Milestones stay the owner's: 20,000, 40,000 and 60,000 after boards 1, 2 and 3. No 80,000. "Levels
  reaching 60,000" and "Best level total" stay as Version 5 defined them (three boards), so Version 5's
  figures stay valid and carry over; there is no line "Level totals from Version 6 count four boards."
  and no "Levels reaching 80,000" row.
- Test (fail-first): play boards 1 to 3 and the level board; the header carries across boards 1 to 3,
  the level board shows only its own score, and the level total on every screen never includes the
  level board.
