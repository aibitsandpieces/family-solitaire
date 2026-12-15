# Phase 4 clarify gate

The builder's questions with the default it proposed, then the overseer's answers (2026-12-15).
Phase 4 is Version 4: picture court cards in two decks, a Settings screen, a Compact layout, no info
line and icons on the buttons. The owner's words are in the brief
(`/home/claude/briefs/solitaire-phase-4-brief.md`, not committed). His two guide screenshots are never
committed; only their layout is followed.

## What the builder found before asking

- CardMeister at 0ce99ba7: its court drawings are not files. They are built at run time by its
  minified script (`elements.cardmeister.full.js`, 148 KB), which writes each card as an `<img>` with a
  `data:` SVG. Its repository also has a folder `revk/` holding a saved copy of Adrian Kennard's 2018
  blog page; the builder looked only far enough to see what it was (its first line) and never uses it.
- vector-playing-cards at 861b338: the twelve court SVGs total 7.4 MB (Inkscape files with style
  attributes); stripping metadata and rounding to 1 decimal still leaves about 4.2 MB.

## The questions (in short)

1. Branch phase-4 from origin/main 4faf33e; RELEASE { number: 4, date: the final commit's date }.
2. Sources: Modern uses only CardMeister's own file `elements.cardmeister.full.js` at 0ce99ba7, never
   its `revk/` folder and nothing from Adrian Kennard's repositories. Traditional uses only the twelve
   `[JQK][CDHS].svg` files at 861b338, never its Ace of Spades; our own aces stay.
3. A committed script, `scripts/extract-courts.mjs` (`npm run courts`), fetches both at the pinned
   commits into a temporary folder, checks the SHA-256 of every source file it reads, runs
   CardMeister's script once in the Playwright Chromium (build time only) to take each court's SVG out
   of its `data:` URL, turns `style` attributes into presentation attributes, removes metadata and
   editor attributes, rounds numbers and crops (4). Output: `public/vendor/cardmeister@0ce99ba/` and
   `public/vendor/vector-playing-cards@861b338/`, each with the twelve `jc.svg` ... `ks.svg`, a
   `LICENSE` and `SOURCE.txt`; a unit test checks their SHA-256. The sources are not committed;
   running the script again gives identical files.
4. A court card keeps our frame and large corner index exactly; below it (from y 48 of our 100 by 150
   box) the top half of the court's double-ended picture, scaled to the card's width. The script keeps
   only that window and drops every drawing element wholly outside it. Modern about 0.1 MB,
   Traditional about 1 to 1.5 MB; above 1.5 MB, ask before adding svgo.
5. The picture is an SVG `<image href="vendor/<deck>@<commit>/qh.svg">` inside our card's SVG, made
   with createElementNS: same site (img-src 'self'), SVG as an image runs no scripts, no `data:` URLs.
   The service worker caches both decks. A test reads each court's href.
6. The Licences page lists both decks with licence, source and commit, crediting Adrian Kennard (the
   Modern courts' original artist, through CardMeister) and Byron Knoll (Traditional).
7. Settings: a third start-screen button under Statistics, its own screen with a back arrow, two
   groups of large choices ("Table layout": Classic, Compact; "Cards": Modern, Traditional; each deck
   shows its King, Queen and Jack of hearts), saved at once.
8. `family-solitaire:look` version 1 `{ version, layout, deck }`, checked field by field; missing or
   bad means the defaults (a bad store is removed); written only when the player picks. Settings is
   on the start screen only; with a game in progress it still opens there and the paused game shows
   the new look on Continue.
9. Compact: the waste and stock box's centre at 62 per cent of the screen's height, the box's top 12
   px under the peaks' bottom row; card sizes from Classic's pitch formula. At 412x915 the box is 531
   to 604 and the peaks 372 to 519. Reasoning: one-handed, the thumb sweeps the lower middle of an
   upright phone most easily (about 50 to 75 per cent of its height); the stock, the most-tapped
   target, at 62 per cent, the bottom row of peaks just above, the buttons lowest.
10. The box: rounded (radius 12), the band's colour, 12 px side padding, the waste on the left, the
    fanned stock on the right, as wide as its content; no full-width band in Compact.
11. When the 62 per cent place does not fit, the block is held inside the same limits as Classic's.
    The position test checks the numbers at 412x915, 390x844, 360x740 and 360x640 and the limits at
    the short sizes. Sideways is Version 3's sideways layout for both.
12. Classic keeps Version 3's numbers exactly: its felt keeps Version 3's room under the band though
    the panel is shorter. Compact uses the real, shorter panel for its limit.
13. The info line goes: the panel 121 px (126 to 105 under 530 px high; the slim panel stays 90).
14. Statistics gains a "This deal" group when a game is saved: Deal, Moves, Undos, Hints.
15. Our own line icons, built with createElementNS, 2 px strokes in currentColor, above each word,
    aria-hidden; aria-labels unchanged. New game: a card with a plus; Hint: a light bulb; Undo 5: two
    back arrows; Undo: one curved back arrow; Statistics: three bars; Keep playing: a play triangle.
16. Order New game, Hint, Undo 5, Undo, left to right: Undo under the right thumb, New game farthest
    from it, and the order of the owner's guide.
17. Words on one line at 320, 360, 390 and 412 wide; every button at least 44 by 44.
18. `z-offline-v3.spec.mjs`: 4faf33e's own files, then Version 4; "Version 4 is ready." and "Use it
    now"; the game, statistics, XP and prefs kept, no look key until Settings is used; then offline.
    `compat.test.mjs` adds Version 3's storage code against Version 4's data.
19. to 22. Agreed test edits: the info line checks move to Statistics' "This deal" rows; the panel
    heights; the court-letter minimums become "the picture fills the area under the index, and the
    corner index meets the minimums"; the row's order; the Statistics rows, the words and the start
    screen's buttons.
23. CLAUDE.md records Version 4, the look store, the decks and the Kennard rule, the Compact numbers,
    the panel heights, the icons and the order.

## The overseer's answers (2026-12-15)

All 23 defaults are agreed, including:

- 4: the top half of each court picture under our index. If Traditional is still above 1.5 MB after
  cropping, svgo may be added as an exact-pinned devDependency (build only) without stopping, and
  recorded.
- 8: Settings stays on the start screen even with a game in progress, and the new look applies on
  Continue.
- 9: Compact at 62 per cent.
- 12: Classic keeps Version 3's numbers exactly.
- 14: a "This deal" group on Statistics.
- 16: the new order New game, Hint, Undo 5, Undo (it matches the owner's guide, New game on the left
  and Undo on the right).
- 19 to 22: agreed test edits.

The rule stays absolute: nothing from CardMeister's `revk/` folder or any Adrian Kennard repository.
