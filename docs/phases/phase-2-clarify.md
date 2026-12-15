# Phase 2 clarify gate

The builder's questions with the default it proposed, then the overseer's answers (2026-12-15).
The owner's guide screenshot (a well-known TriPeaks game) was looked at for its layout only; it is
never committed and none of its artwork, names or marks is used.

## What was measured in the guide

At 412 CSS px wide: cards about 37 px wide and 1.55 times as tall; rows overlapping by half a card;
the bottom row nearly the full width; a band about 64 px high holding the waste and the stock at the
peak cards' size, the waste at the screen's centre and the stock fanned to its right (22 edges about
3.7 px apart); the peaks' bottom row ending at about 56 per cent of the screen's height.

## The questions (as sent, in short)

1. Branch phase-2 from origin/main 89f94bb; Version 2, dated by the final commit.
2. Cards 1.5 times as tall as wide (Phase 1: 1.4); the floor becomes 32x48 (pitch 34); the tap-target
   exception reads "at least 32x48".
3. Width rule unchanged; rows overlap by half a card.
4. The waste and the stock the size of a peak card, in a full-width darker band (the card's height
   plus 8 px above and below); the waste centred, the stock fanned to its right after a gap of 0.4
   card widths: the next card in full, then one edge per further card, step max(3 px, round(0.1 x
   card width)); the stock's box (and tap target) fixed at card + 22 steps (98x48 at 360 wide, 126x56
   at 412), with a faint outline when empty; Phase 1's "{n} left" note removed (the stock's
   aria-label keeps the number).
5. Upright layout from the screen size only: header strip 56, second line 30, the message banner, the
   peaks and the band as one block whose middle sits at 58 per cent of the felt below the second line,
   empty felt below it at least as high as the open tools bar (100 px), the 44 px tools tab; under
   530 px high the banner drops to 2 lines and the floor still holds.
6. Sideways and computer as in Phase 1: the strips full width; the peaks and band on the left; the
   banner and the tools (always open, no tab) on the right; on a computer the column centred, the
   strips full width with their contents centred.
7. Card faces: white, rounded, soft shadow; corner index (rank top left in Inter 700, small suit top
   right); number cards one large suit in the middle; the ace a larger suit; Jack, Queen and King a
   big letter (Fraunces 600) above a medium suit inside a thin frame line in the suit's colour.
   Minimum at a 32 px card: rank capital 12 px, corner suit 8x8, centre suit 16x16, "10" and its
   corner suit inside the card with 1 px each side ("10" at -0.06em letter-spacing).
8. Card back: deep blue #1f4e9c, a fine diamond lattice in lighter blue, a white inset border, drawn
   as lines in each back's SVG.
9. Messages in a fixed banner in the felt between the second line and the peaks (dark translucent,
   white words, 3 lines, 2 on short screens; invisible but keeping its place when empty), with Phase
   1's "Scroll down for more."; the info line moves into the tools bar.
10. Header strip: a square back button (48x48), a dark pill with our badge and "{n} XP", "Score: {n}"
    on the right (22 px, 20 under 380 wide); en-GB thousands separators; one line each, cut with an
    ellipsis if ever too long. Start screen: the pill only; Statistics: back and pill; game and
    finished: all three.
11. Second line: "Deal {n}" left, "Cards left: {n}" right (the peak cards still on the table).
12. Tools: a 44x44 up-arrow tab at the bottom centre opens a bar sliding up over the empty felt (200
    ms, none with reduced motion) that never covers or moves a card: Undo, Hint, New deal, Give up
    (no More row) and the info line; confirms put their question in the banner and their buttons in
    the bar; the hint-lost row there too; the bar stays open until the tab is tapped, and closes by
    itself after Hint, New deal and confirms; inert while closed. Finished screen: the bar open with
    New deal and Statistics, no tab.
13. The hint ring white with a thin dark outline.
14. Felt: a radial gradient from #2a7339 in the middle to #17431f at the edges (white on the lightest
    is 5.82:1); strip rgba(0,0,0,0.30), band 0.20, banner and pill 0.35; muted words #e3ece4; buttons:
    cream with dark green words, or translucent dark with white words; a unit test composites each
    layer over the lightest felt and checks every word colour and mark at 4.5:1.
15. Start, Statistics and finished screens on the same felt; the Licences page stays plain cream.
16. Score, from the moves only: a card played scores 10 times its place in the run (cards played since
    the last stock turn or the start); a peak's top card +100; a win +50 for each stock card not yet
    turned; no penalty for hints or undo; no "+points" animation.
17. Save version 3: version 2 plus `score`, which must equal the score worked out from the moves;
    versions 1 and 2 load with the score worked out; a new fixture game-v3.json.
18. Statistics store version 2: top-level `xp`, and in `free` `bestScore`, `scoreTotal` and `scored`;
    average = round(scoreTotal / scored); a version 1 store loads with XP 0; a finished game with a
    move adds its score once (lastCounted and "newest copy" as in Phase 1); Statistics shows played,
    won, lost, win percentage, fewest moves, won without hints or undo, total XP, best score, average.
19. XP badge: our own small gold five-point star with a dark outline (not a coin, not mountains).
20. Icons: a matching pair on the same rounded-square felt green with a soft light, same frame and
    style; solitaire three of our own cards set as peaks, chess a hand-drawn knight in cream with a
    soft shadow; any and full-bleed maskable (the shape inside the central 80 per cent circle); the
    solitaire SVGs in `assets/icons/` with `made-from.json` and PNGs by `build-icons.mjs`; the chess
    SVGs only in `/home/claude/briefs/icons/`; the chess builder checks its own pair.
21. The icon test allows defs, radialGradient, linearGradient, stop, filter, feGaussianBlur, feOffset,
    feDropShadow, feMerge and feMergeNode, and `url(#local-id)` only.
22. Existing tests expected to change: a `tools(page, id)` helper replaces every `#more` click; the
    "23 left" check goes; the info line is read in the tools bar; the start screen gains the pill;
    table-shape largely rewritten for the new layout (the brief's seven sizes plus 360x500);
    review-fixes' message card tests move to the banner, the floor 45 becomes 48, the scrolling boxes
    and sideways sizes change; saving's statistics rows gain XP, best and average; version.spec and
    release.test say Version 2; z-offline-update makes version B number 3; words.test's sentences;
    storage, stats and review-fixes unit tests for save version 3 and store version 2; the manifest
    test's icon pixels and allowed tags; app-sw's lists if files are added; post-deploy-check opens
    the bar before Hint.
23. New words in words.js: "{n} XP", "Score: {n}", "Deal {n}", "Cards left: {n}", "Total XP", "Best
    score", "Average score", "Open the tools", "Close the tools".
24. "Version 2 is ready." for Version 1 players works through the Phase 1 mechanism; the offline update
    test proves 1 to 2.

## The overseer's answers (2026-12-15)

All 24 defaults are agreed, including 15 (the Licences page stays cream), 16 (the score rule as
proposed, no "+points" animation), 18 (XP starts at 0 for old stores), 20 (the chess builder checks
its own pair) and 21 (the widened icon tag list, local `url(#id)` only).

One change to the order: the icons first. Both pairs drawn (the solitaire pair in `assets/icons/`,
the chess pair in `/home/claude/briefs/icons/`), with 512 px PNGs of each in
`/home/claude/briefs/icons/preview/` and one image of both side by side on a phone-like home screen
(any, and maskable as a circle crop). The overseer shows the owner while the rest of the phase goes
on; any changes he asks for come later.

## The owner's change during the build (2026-12-15)

The owner said: "The message box can be removed." So there is no banner above the peaks (this changes
answer 9); the felt above the peaks stays empty, as in the guide. Where each message goes instead:

- "This deal can be won." is dropped from the table (the start screen's "Winnable deals only" note
  already says every new deal can be won); its hook is kept.
- A tap on a card that cannot be played: no words; a short, calm shake of that card (about 150 ms,
  none with reduced motion) that never moves anything else.
- A hint that plays a card or turns the stock: the ring alone, with the words as an aria-live
  announcement for screen readers only.
- "Looking for a hint...": inside the tools bar while it works.
- "This deal cannot be won from here.", "No hint found.", the confirm questions, "Getting the list of
  winnable deals..." and the deal list failure: in the tools bar, which is open whenever they appear,
  as a short line above its buttons. The bar's height stays fixed, and it never covers or moves a card.
- The result ("You won. All 28 cards cleared in {n} moves." and the others) with the score for that
  game: on the finished screen, in the open bar.

Everything else in the agreed answers stands.

## Found during the build (flagged in the report)

- The tools bar's body is 134 px (126 on a phone held upright under 530 px high), not the 100 px of
  answer 12: with no message box, its message line holds two lines of words above the info line and
  the buttons. The block's room below is worked out from it.
- The card marks were made larger so the agreed minimums hold at a 32 px card: corner suit 32 units of
  the 100-unit width, centre suit 64, court letter 56 with its suit 32. On a court card the shape test
  checks the letter (capital at least 12 px) and its suit (at least 8 px) instead of a 16 px centre
  suit, as the letter is the court card's centre mark.
- The sideways start screen (under 540 px high) is laid out in two columns so that it fits on screen at
  800x360.
- The manifest's background and theme colours (and the theme-color meta tag) became the felt's
  #17431f, so the installed app's splash and bar match the table; the manifest test was changed to
  match.
- "score" was removed from the words test's banned list (it was out of scope in Phase 1).
- `GAME.scrollMore` ("Scroll down for more.") is no longer used (no message box); it stays in words.js.
- With the list of winnable deals failing while a game is on screen, the failure is the bar's message
  line there (the start screen's box shows it after Back).
