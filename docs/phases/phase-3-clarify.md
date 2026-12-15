# Phase 3 clarify gate

The builder's questions with the default it proposed, then the overseer's answers (2026-12-15).
Phase 3 is Version 3: buttons at the bottom, Undo 5, no winnability words, smoother animations. The
owner's words are in the brief (`/home/claude/briefs/solitaire-phase-3-brief.md`, not committed).

## The questions (in short)

1. Branch phase-3 from origin/main 8de7475; RELEASE { number: 3, date: the final commit's date }.
2. The tab, the sliding bar, inert and toolsOpen go. A fixed panel at the bottom, full width: a message
   line (two lines, 15 px bold), an info line (13 px muted) and a row of four equal buttons (Undo, Undo
   5, Hint, New game; a 60 px row, every button at least 44 px), on the bar's dark background. The
   message line keeps its place when empty. The felt's height is worked out again from the panel's
   fixed height, so nothing ever covers or moves a card.
3. Rows: a confirm (the question above, then "New game" in cream and "Keep playing"); after "cannot be
   won", Undo, Undo 5 and New game with Hint off, the message staying until the next move, undo or new
   game ("Close" goes); finished: New game and Statistics; while a deal waits for the list, everything
   off but Keep playing.
4. Upright under 470 px high: a one-line message (14 px), no info line, a 52 px row. Sideways: the
   panel in the right column (message, info, a 2x2 grid). The smallest upright height that works is
   worked out again and recorded.
5. New game with a move made asks "Start a new game? This deal counts as lost.", counts the deal as
   lost (saved result "gave-up", as New deal did) and deals the next game at once (no "You gave up."
   screen). With no move made it deals at once, with no question (a change from Phase 1, flagged).
   Old saves with "gave-up" still load and show "You gave up. n cards left.".
6. "New game" replaces "New deal" everywhere. The Statistics note becomes "A game left with New game
   counts as lost.".
7. Undo 5 takes back min(5, moves) in one tap: undos goes up by the number taken back, saved once; the
   score is worked out from the moves; a hint is cancelled; off with no moves and after the end. Its
   label "Undo 5", read out as "Undo the last 5 moves".
8. The "Winnable deals only" switch and its notes go, and so do the loading and list words. While the
   list loads, Play and New game are off with no words. The failure line: "The deals could not be
   loaded." with "Try again" (the message line on the game screen).
9. Random deals go: every new deal is the next from the list. Prefs stay version 1 { version,
   winnableOnly, nextIndex }; Version 3 ignores winnableOnly and writes back the value it found (true
   on a new device). A save with fromList false still loads and plays.
10. "This deal cannot be won from here." stays as the hint's answer.
11. A test fails if "winnable" or "solvable" is in words.js, index.html or licences.html, or in any
    screen's text through a scripted run. The "can-win" hook goes (a deal shows "prompt"); fromList
    stays in the save.
12. Recording: a Playwright script with the page's clock stopped and stepped 16 ms, JPEG frames at
    412x915, for a stock turn, a play revealing one card, one revealing two, undo, Undo 5 and a win;
    before (Version 2, from main) and after; a tiled frame strip (PNG) and an H.264 MP4 each, in
    docs/phases/phase-3-screens/.
13. A new file public/js/motion.js with every timing in one object, MOTION. The state and the real
    boxes change at the tap; whatever moves is a copy in the fixed #flying layer, and the real elements
    under a copy are hidden with an opacity animation for that time (the waste shows the old card
    until the new one lands; a freed card's face stays hidden until its flip ends). Only transform and
    opacity animate; a flip is scaleX 1 to 0 on the back, then 0 to 1 on the face.
14. Timings: a play 250 ms, cubic-bezier(.2,.7,.2,1); a stock turn 250 ms, flipping at its middle; a
    reveal flip 200 ms from the tap, a second card 60 ms later; undo 250 ms back, flipping face down
    where needed; Undo 5 up to five 90 ms steps one after another, newest first; the hint ring fades in
    over 150 ms; the shake stays 150 ms; a win: the last card glides, then the finished message fades
    in over 300 ms, nothing more.
15. Taps never wait: each tap finishes every running animation first, then changes the state and
    draws. A test taps ten moves of a known deal as fast as it can, with Undo 5 among them, and checks
    every move and the score.
16. Reduced motion: no movement and no fades; the no-fit outline stays.
17. z-offline-v2.spec.mjs: Version 2's own files (git archive 8de7475), then Version 3; "Version 3 is
    ready." and "Use it now"; the game, statistics, score store and prefs kept; then offline play.
18. compat.test.mjs also runs Version 2's storage code (8de7475) against Version 3's data.
19. to 24. Test edits forced by the owner's changes: the tab and bar tests go or become "the panel is
    always there and never moves a card"; the switch tests go; Give up and New deal tests become New
    game (ids #new-game and #finished-new-game, status key confirm-new-game, #close-more gone); the
    Phase 1 "under 200 ms" glide test becomes about 250 ms; the message tests keep their 12 sizes with
    the new words; the post-deploy check clicks Hint directly.
25. CLAUDE.md records the changed Phase 1 and 2 rules, the panel, the smallest height, MOTION and the
    new hooks (#undo-five, #new-game, #finished-new-game, #flying copies with data-motion, body
    data-moving).

## The overseer's answers (2026-12-15)

All 25 defaults are agreed, including 5 (no question with no move made), 8 ("The deals could not be
loaded."), 9 (prefs written back as found), 10 (keep "This deal cannot be won from here.") and the test
edits in 19 to 24, which are agreed edits forced by the owner's changes.

One addition to 15: a test also checks that a tap during the Undo 5 steps applies at once.

## Fix round after the fresh review of Version 3 (2026-12-15)

The review's verdict: merge after fixes. It stays Version 3. What was done:

1. The gliding copies are made after the turning copies, so a gliding card is always drawn above a card
   turning over (a play's leaving card, an undo's returning card). The C4 tests check the order.
2. The shape test taps and stops the pictures in one task in the page, and a step with pictures must
   have some, so it cannot pass emptily on a slow machine.
3. A stepped check (8 ms at a time) that for the waste, the stock and every slot exactly one thing is
   visible, the real element or one copy, and that a turning card shows one side. To make it true, a
   place that is empty for a moment now has a clear copy, and a turning place has none but its turning
   copy. Also a check that after quick taps and a wait #flying is empty and every card, the waste, the
   stock and the message have opacity 1.
4. 360x356 is in the shape test.
5. Every button's words on one line: no wrapping, 14 px under 400 px wide, 13 px with a 6 px gap and no
   padding under 360 (at 340 wide "New game" did not fit at 14 px, so the smallest tier starts below
   360). Tested at 320, 360, 390 and 412 in every row.
6. Undo and Undo 5 do nothing unless the row is the normal one.
7. A change of the window's size, and the sideways switch, end the pictures at once.
8. Hint is off while a deal waits for the list; asking for a hint drops a waiting deal.
9. The slim finished row has 2 px to spare in the stylesheet's own numbers (5 + 30 + 4 + 44 + 5 = 88 of
   90; the result's two lines at 13 px on 15 px lines).
10. CLAUDE.md's test hooks mark the removed keys as gone.
