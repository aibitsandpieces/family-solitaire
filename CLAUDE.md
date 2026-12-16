# family-solitaire

## Project overview

family-solitaire is a calm TriPeaks solitaire game for one family, played first on a Pixel phone held
upright in Chrome (412 by 915 CSS px) and on a computer browser. It installs as a home-screen app and
works with no internet. It never tells the player anything false: whether a deal can be won and what a
hint suggests are proved by plain code, and when the code cannot prove something within its limit the
game says nothing rather than guess. Calm, predictable, the same every time, with literal, exact words.
It is the sister of family-chess (aibitsandpieces/family-chess) and shares its look and its way of
working.

Phase 1 built: the rules, numbered deals, a solver, easy winnable deals by default, honest hints, undo,
saving, statistics, the start, game, finished and Statistics screens, our own cards, the offline
home-screen app and the version line.

Phase 2 (Version 2) gave it the owner's new look, following the layout and feel of his guide
screenshot of a well-known TriPeaks game (never its artwork, names or marks; the image is never
committed): a felt table with a header strip, our new cards and blue back, the waste and a fanned
stock in a band, a tools bar that slides up from a tab, no message box, a score and XP, and new icons
for both games.

Phase 3 (Version 3), after the owner played Version 2 on his Pixel: buttons always at the bottom (Undo,
Undo 5, Hint, New game; Give up went), no words about winnable deals, and smoother animations (cards
glide and turn over; pictures only, never in the way of a tap).

Phase 4 (Version 4), from two more layout screenshots of the owner's: picture court cards in two
decks (Modern, the default, from CardMeister; Traditional, Byron Knoll's public domain cards), a
Settings screen (the table layout, Classic or Compact, and the deck), the Compact layout for one-handed
play, no info line (its numbers moved to Statistics) and our own line icons on the buttons, in the new
order New game, Hint, Undo 5, Undo.

Phase 5 (Version 5), the owner's choices: weekly levels (four levels of three easy, proved-winnable
boards a week, Monday to Monday in UK time, opening in order; boards can be played again), four themes
that name the levels, 16 card backs and five tables to unlock, XP rewards, a level-complete screen and
calm fireworks (three sizes; a soft glow with reduced motion). Added by the owner during the phase: the
well-known TriPeaks scoring (streaks of 100, 300, 500 ... and 500, 1,000 and 5,000 for the peaks), its
own store with the longest run and the score bands, level totals and their milestones, and won and lost
on Statistics.

Phase 6 (Version 6), from the owner's answers after playing Version 5: a fourth board for each level (the
level board, for example "Spring board", played after the three boards and finishing the level), the level
total of boards 1 to 3 shown in the header as they are played (the level board's score stands alone), the
peak bonuses shown as they are scored, one tap to use a new back or table, and smoother cards (a 3D turn).

Out of scope until a later phase says otherwise: Spider, Klondike, Pyramid, harder deals, a deal of the
day, sound, timers, streaks of days or wins (a streak of cards in one game scores, since Phase 5; see
"Version 5"), days in a row, leaderboards, push notifications, accounts, servers, AI, an APK, dragging,
playing the same free play deal again (level boards can be played again since Phase 5), choosing a deal
number, a four-colour deck. (Changed 2026-12-15 by Phase 5: levels are built; agreed edit (c).)
The game must never use Microsoft's names, artwork, card backs or feature names.

## Where things are

- `public/`: everything the browser gets; the whole site (Vercel serves only this folder).
  - `public/js/deal.js`: the cards, the shape of the peaks (`COVERED_BY`, `SLOT_PLACE`) and the deal
    generator (documented at the top of the file).
  - `public/js/rules.js`: the rules (`Game`: a layout and the list of moves; everything else worked out
    from them).
  - `public/js/solver.js`: the solver, its step limit, the playouts and the easy rule.
  - `public/js/solver-worker.js`: the hint's solver in a Web Worker.
  - `public/js/score.js`: the score, worked out from the moves only (Phase 2).
  - `public/js/random.js`: mulberry32.
  - `public/js/storage.js`: what is kept on the device; `public/js/stats.js`: the statistics.
  - `public/js/words.js`: every word the game shows. One file only.
  - `public/js/cards.js`: our own cards, drawn as SVG (the court pictures from `public/vendor/`).
  - `public/js/motion.js`: the animations and every timing (`MOTION`), Phase 3.
  - `public/js/app.js`: the screens.
  - `public/js/week.js` (the week in UK time), `public/js/levels.js` (the week's boards, the themes, backs
    and tables, the levels' progress and rewards), `public/js/level-deals.js` (the boards, written by
    `scripts/find-level-deals.mjs`; since Phase 6 also the level boards' own list), `public/js/fireworks.js`:
    Phase 5.
  - `public/backs/`: the 16 card backs (our own drawings, approved by the owner); `assets/backs/` the
    scripts that drew them (for the record, never shipped).
  - `public/js/version.js` (the release number and date, one place) and `public/js/version-line.js`.
  - `public/sw.js` (the service worker: hand-written, with one block written by
    `scripts/build-sw.mjs`), `public/js/updates.js` (its page side), `public/manifest.webmanifest`
    and `public/icons/` (drawn by `scripts/build-icons.mjs` from `assets/icons/`).
  - `public/data/deals.json`: the easy deal numbers, written by `scripts/find-deals.mjs`.
  - `public/vendor/<font>@<version>/`: the fonts with their licences (`npm run vendor`).
  - `public/vendor/cardmeister@0ce99ba/` and `public/vendor/vector-playing-cards@861b338/`: the two
    decks' court pictures with their `LICENSE` and `SOURCE.txt` (`npm run courts`), Phase 4.
  - `public/licences.html`: the Licences page.
- `scripts/`: the local server (`serve.mjs`), the font vendoring, the deal finder (`npm run deals`,
  `npm run deals:check`), the service worker list (`npm run sw`), the icons (`npm run icons`), the
  court pictures (`extract-courts.mjs`, `npm run courts`) and the post-deploy check.
- `assets/icons/`: the icons' SVG sources and `made-from.json` (never shipped).
- `test/unit/`: Node unit tests. `test/browser/`: Playwright. `test/fixtures/`: fixture deals and the
  version 1 and version 2 saves, with `SOURCE.md`.
- `docs/phases/`: each phase's clarify answers, fail-first script and log, test output and screens.

## Locked decisions

Do not re-argue these. Change one only with the owner's agreement, and date the change.

- 2026-12-14: **Licence.** This project's own code is licensed under the GNU GPL version 3 or later
  (`LICENSE`, also shipped as `public/LICENSE.txt` and linked from the Licences page, so it can be read
  offline; a test checks they are the same), the same as family-chess, so its tested code can be reused. Copied files say where they
  came from (family-chess origin/main f094c9e, or the Phase 2g branch at commit b54ada9). If family-chess
  Phase 2g changes after its review, the two are aligned in a later phase.
- 2026-12-14: **Stack.** Static files served over HTTP, no build step to play. Plain JavaScript as
  native ES modules with relative imports, no bundler. No third-party runtime code (no card library,
  no Workbox). Node 22 (`.nvmrc`, `engines`); Playwright 1.65.2 with Chromium for browser tests.
- 2026-12-14: **Fonts.** Inter and Fraunces 5.3.1 (SIL OFL 1.1), exact-pinned devDependencies
  (`@fontsource/*`); `npm run vendor` copies only the latin woff2 files used (Inter 400, 600, 700;
  Fraunces 600) and their licences into `public/vendor/<font>@<version>/`; `test/unit/fonts.test.mjs`
  checks they match. A changed vendored file always gets a new versioned folder.
- 2026-12-14: **Security headers.** `vercel.json` sets a Content Security Policy stricter than
  family-chess's: `default-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self';
  img-src 'self'; style-src 'self'; font-src 'self'; manifest-src 'self'; object-src 'none';
  base-uri 'none'; form-action 'none'; frame-ancestors 'none'` (no inline code, no wasm, no data:
  images; the cards are inline SVG built with createElementNS and the card's move uses
  element.animate()), nosniff, no referrer, DENY framing and a Permissions-Policy. `/vendor/` files are
  `public, max-age=31536000, immutable`; `/sw.js` is `no-cache, no-store, must-revalidate`; the
  vendored `LICENSE` files are served as plain text (so the Licences page's links open them). Every
  other file keeps `public, max-age=0, must-revalidate`. Tests check there are no policy violations and
  no request to another site.
- 2026-12-14: **Local server.** `scripts/serve.mjs` (no dependencies, from family-chess) serves
  `public/` with the headers from `vercel.json`.
- 2026-12-14: **Hosting.** Vercel serves `public/` from main (project family-solitaire, AI Potential
  team, connected by the owner); agents never create accounts or projects. The manual workflow
  "Post-deploy check" runs `scripts/post-deploy-check.mjs` against the deployed address.
- 2026-12-14: **The rules.** 52 cards. Three peaks of 28 cards (rows of 3, 6, 9 and 10; the bottom row
  face up), a stock of 23 and one waste card turned at the start. A face-up card that is not covered may
  be played onto the waste if it is one rank higher or lower; the king and the ace go round. A card
  turns face up when both cards covering it are gone. Tapping the stock turns its next card onto the
  waste. Won when all 28 peak cards are cleared; lost ("No more moves") when the stock is empty and no
  card can be played, automatically. No redeals. Tap to play; no dragging.
- 2026-12-14: **Deals.** Deal numbers 1 to 1,000,000. Card id = suit * 13 + rank (clubs, diamonds,
  hearts, spades; ace 0 to king 12). mulberry32 seeded with the deal number drives a Fisher-Yates
  shuffle from place 51 down to 1 (j = floor(r * (i + 1))); places 0 to 27 are the peak slots (row 1
  left to right, then rows 2, 3, 4), place 28 the first waste card, 29 to 51 the stock, top first.
  A change to this changes every deal: never without the owner's agreement.
- 2026-12-14: **The solver.** Depth first over states (cards cleared, cards turned, the waste rank),
  each state once; moves in a fixed order (peak slots by number, then the stock). Its work is limited by
  a count of states, never by time: `STEP_LIMIT` = 1,000,000, the same for the deal list, the tests and
  hints, so the answer is the same on every machine. "won" (with its whole line), "lost" (every
  reachable state looked at) or "unknown". It knows the face-down cards and the stock order. "Ways to
  win" are estimated by the playouts below, not counted. Added after the fresh review: it refuses a
  limit above half the size of its set of states (2^20).
- 2026-12-14: **Easy deals.** (Changed 2026-12-15 by Phase 3: the switch, random deals and every word
  about winnable deals are gone; every deal comes from the list. See "Version 3" below.) A deal is easy when the solver proves it can be won and a seeded player
  who plays whenever they can (a random playable peak card; the stock only when nothing can be played;
  mulberry32 seeded with 1,000,000 + the deal number) wins at least 100 of 200 games. With "Winnable
  deals only" on (the default), new deals are the next number in `public/data/deals.json` (the first
  5,000 easy deals from 1 upwards, ascending), from a counter kept per device, going back to the start
  after the last; such a deal starts with "This deal can be won.". Off: a random number from 1 to
  1,000,000, with no claim. `npm run deals:check` regenerates the whole file and fails if it differs
  (its own CI job); a unit test rechecks a sample of 100 and replays each winning line through the rules.
  Changed after the fresh review: with the switch on a deal never comes from outside the list. The
  list is fetched at the start and again on Play, New deal or Try again, each try given 10 seconds of
  visible time; while it is on its way Play and Try again are off and the start screen says "Getting
  the list of winnable deals..."; if it cannot be had, nothing is dealt (a game in progress is kept)
  and the start screen says "The list of winnable deals could not be loaded." with Try again. "This
  deal can be won." shows only for a deal picked from the list (`fromList` in the save), not for a
  listed number that came another way. `fromList` is trusted from the save: only a hand-edited save
  could make the claim false.
  Changed in the second fix round (2026-12-14): each waiting deal has a ticket; Keep playing, Continue,
  any move, Undo, Back and the switch cancel it, and it goes on only if its ticket is still current.
  While it waits on the game screen the message card says "Getting the list of winnable deals..." and
  only Keep playing can be pressed in the confirm row. Try again is offered only when no game is in
  progress (Continue clears the failure's words), so it never gives a game up without a confirm.
- 2026-12-14: **Hints.** The solver runs from the current position in a Web Worker. Proved win: a ring
  on the first move of its line, "Play the {card}." or "Turn the next card.". Proved loss: "This deal
  cannot be won from here." (changed after the fresh review from "This deal can no longer be won.",
  which was false for a deal that could never be won) with Undo, New deal and Close; Back and then
  Continue show that message and row again (the More row and confirms close on leaving). Anything else (unknown, the worker failing, no answer in
  20 s): "No hint found.". Never a guess. Every press counts and the game is then "with hints". A move
  made while it works cancels it. The game never checks winnability by itself. Changed after the fresh
  review: the worker is made when a game opens (not at the first hint), so it is the same version as
  the page. A page can still meet a newer version's worker file (the service worker serves one version
  at a time), so the worker's messages must stay compatible from version to version, as the save
  format must: the page sends `{ id, position }` (`Game.position()`) and the worker answers
  `{ id, status, first, steps }`; only add fields, never change or remove one.
- 2026-12-14: **Undo.** (Phase 3 adds Undo 5, see below.) One action (a play or a turn) at a time, unlimited, counted and saved. None after
  the game has ended.
- 2026-12-14: **Ending a deal.** (Changed 2026-12-15 by Phase 3: Give up went; New game replaces New
  deal. See "Version 3" below.) A deal counts once a move is made. Give up (off before the first move)
  and New deal in the middle of a game each need a confirm tap; with a move made they count as lost
  ("You gave up."). The finished screen keeps the final table, says the result ("You won. All 28 cards
  cleared in {n} moves.", "No more moves. {n} cards left.", "You gave up. {n} cards left.") and offers
  New deal and Statistics. A move is a play or a turn; undone moves are not counted. A deal undone back
  to no moves counts as not played: Give up is off again and New deal does not count it.
- 2026-12-14: **Saving.** The game (in progress, or finished until the next deal) in localStorage key
  `family-solitaire:game`, versioned JSON, version 1: `{ version, id, deal, moves, undos, hints,
  result }` (moves: slot numbers 0 to 27 and "s"; result null, "won", "lost" or "gave-up"; id 8 hex
  characters). Changed after the fresh review: new games are saved as version 2, version 1's fields
  plus `fromList` (true when the deal was picked from the list); a version 1 save still loads as it was
  saved and counts as not from the list (`test/fixtures/game-v1.json` and `game-v2.json`). Checked field by field and replayed through the rules (every move legal, the result
  matching); anything corrupt or unknown is thrown away and a fresh start shown. Every later version
  must keep loading every earlier save version (`test/fixtures/game-v1.json` must always load).
  Settings: `family-solitaire:prefs` version 1 `{ version, winnableOnly, nextIndex }`. A reload opens
  the game in progress or the finished game; the back arrow keeps the game and the start screen's Play
  then reads "Continue". Phase 3 keeps the prefs store exactly: it ignores `winnableOnly` (the switch is
  gone) and writes it back as it found it. Phase 2 keeps version 2 (see "Score and XP" and "Stores across versions"
  below).
- 2026-12-14: **Statistics.** `family-solitaire:stats` version 1 `{ version, free: { played, won, lost,
  fewestMoves, wonClean }, lastCounted }`, never trimmed, checked field by field (a corrupt store starts
  again). A give-up counts as lost. `lastCounted` (the last game id counted) means a reload never counts
  a game twice; a game saved as finished but not yet counted is counted at the next start. Win
  percentage rounded to a whole number. Only free play in Phase 1 (levels add their own groups later).
  Changed after the fresh review: the numbers are read from storage again before a game is added and
  when the Statistics screen opens, so another tab or the installed app never has its count overwritten.
  Second fix round: the copy with more games played is used (they only grow), so with storage blocked
  or full the page's own count still goes on for the session.
  No times recorded, no streaks or days in a row. Phase 2 keeps this store exactly as it is; XP and the
  scores are in their own key (see "Score and XP" below).
- 2026-12-14: **The table keeps its shape.** (Changed 2026-12-15 by Phase 2: see "The felt table" below.) Card size and every card's place come from the screen size
  only (100vw and 100svh, with a 100vh fallback), never from the content, and never change while a
  screen is open: pitch = floor((min(100vw, 744px) - 12px) / 10), also capped by the height; a peak card
  is pitch - 2 wide and 1.4 times as tall; rows overlap by half a card; the stock and the waste are 1.5
  times a peak card (1.2 on a computer, 760 px wide or more). Everything around the table has a fixed
  height (header 48, message card 128 scrolling inside itself, action row 60); the table and the piles
  sit in the middle of what is left. Sizes: 412x915 peak 38x53 and piles 57x80; 390x844 35x49 and
  53x74; 360x740 and 360x640 32x45 and 48x68; 1280x800 71x99 and 85x119. The card's move to the waste
  is a copy of the card, 150 ms, none under reduced motion. Headless Chromium cannot simulate Chrome's
  address bar.
  Changed after the fresh review (a phone turned sideways in a Chrome tab shrank the cards to
  nothing; the portrait lock covers only the installed app): the height's share never takes the pitch
  below 34 px (a peak card 32x45), and a screen under 540 px high and at least 560 wide puts the table
  and the piles on the left (the piles 1.2 times a peak card) and the header, the message card (the
  rest of the height) and the buttons on the right (at least 252 px wide); the start screen's buttons
  are 48 px high there and the Statistics rows two across. Sizes: 915x412 peak 61x85 and piles 73x102;
  800x360 49x69 and 59x83; 1280x300 50x70; 640x360 33x46. The width can still make cards smaller:
  a 320 px wide phone held upright gets 28x39 (ten cards need the width), and a sideways screen
  under about 612 px wide gets less than 32x45 (since Phase 2: under 624 px wide, less than 32x48;
  see "The felt table" below). On a screen under 380 px wide the message card is
  168 px high, so every long message fits with the info line (tested at eight sizes); words longer than
  the card show "Scroll down for more." until scrolled to the end. Overscroll is off on the page and on
  everything that scrolls (no pull-to-refresh in Chrome for Android). The start screen's header is 56
  px high, so its larger title and the subtitle fit.
  Second fix round: a phone held upright under 530 px high (and under 560 wide) gets the 128 px message
  card and piles 1.4 times a peak card (the stock stays at least 44 px wide), so the cards keep 32x45
  and nothing overlaps (360x500 is in the shape test, which also checks the parts never overlap).
  Known, left as it is: a computer window resized across 540 px high switches between the column and
  the side-by-side layout, so the cards jump in size and place at that moment (the shape is still
  steady while the window keeps its size).
- 2026-12-14: **Tap targets (agreed exception).** (Changed 2026-12-15 by Phase 2: see "The felt table" below.) Every tap target is at least 44 by 44 px, except the
  peak cards: ten cards side by side need 440 px and the phone is 412 wide, so a peak card's target is
  the whole card (at least 32 by 45 at 360 wide; 38 by 53 at 412), above WCAG 2.2 AA's 24 by 24. Only
  uncovered face-up cards can be tapped, and they never overlap each other. Tested. Added after the
  fresh review: links inside a sentence (the Licences page's own text) may be smaller than 44 px; WCAG
  2.2 (2.5.8) exempts targets in a sentence. The links that stand alone (Licences on the start and
  Statistics screens, Back to the game) are at least 44 px high.
- 2026-12-14: **Cards.** (Changed 2026-12-15 by Phase 2: see "The felt table" below.) Our own, drawn as SVG in a 100 by 140 box: a "big index" (a face-up peak card
  is never covered): the rank (Inter 700) at 0.56 of the card's width in the upper part, our own suit
  shape below it in a box 0.52 of the width (0.44 was agreed at the clarify gate; raised so the
  diamond is 13 px wide at 360). Minimum, tested at every size: the rank's capital height at least 12
  CSS px, the suit at least 13 by 13, "10" inside the card with 2 px each side. Red #b3261e and black
  #2b2a26; the back is plain warm club green #2f6b4f with a cream border. A four-colour deck comes later.
- 2026-12-14: **The look.** (Changed 2026-12-15 by Phase 2: see "The felt table" below.) family-chess's "warm club": background #f4efe6, cards white, ink #2b2a26,
  muted #6b6458, green #2f6b4f, gold for the update offer; Inter for text, Fraunces for headings.
  One column on a phone held upright, the same column centred on a computer. Screens: start (Play or
  Continue, Statistics, the "Winnable deals only" switch, the update offer, the version line and
  Licences), game, finished game, Statistics. The subtitle is "TriPeaks" (the generic name).
- 2026-12-14: **Words.** Every word in `public/js/words.js` (UK English, plain words, no em dashes),
  set with textContent only; `index.html` holds no visible words (its title matches `APP.name`); the
  Licences page is static legal text (exempt from the templates test, not from the names test).
- 2026-12-14: **No Microsoft names.** No shipped text may use Microsoft's name or its solitaire feature
  names: banned "Microsoft", "Microsoft Solitaire", "Solitaire Collection", "Daily Challenge(s)", "Star
  Club", "Premium Edition", "Xbox" (`test/unit/banned.mjs`, `test/unit/names.test.mjs`).
- 2026-12-14: **Version.** `public/js/version.js`: `RELEASE = { number, date }`, the only place the
  release number lives (package.json stays 0.0.0). Raised by one every release; the date is the date of
  the release's final commit. "Version {n}, {d} {Month} {yyyy}" on the start and Statistics screens.
- 2026-12-14: **The offline app** (as family-chess Phase 2f and 2g). Manifest "Family solitaire" (changed 2026-12-15 by Phase 4 to "Solitaire", see below)
  (standalone, portrait, #f4efe6 (changed 2026-12-15 by Phase 2 to the felt's #17431f), en-GB, linked with `crossorigin="use-credentials"`), our own icons
  (three cream cards on the green; any and maskable, 192 and 512; redrawn 2026-12-15 by Phase 2, see
  below). `public/sw.js` lists every file under
  `public/` except itself with its SHA-256 (`npm run sw`; `test/unit/app-sw.test.mjs` fails if out of
  date: after changing any file in `public/`, run `npm run sw` and commit `public/sw.js`); the cache is
  `family-solitaire-<VERSION>`. A new version installs in the background and waits; it is used only from
  "Version {n} is ready." with "Use it now" on the start screen (never during a game; a game in progress
  is kept and goes on), or at the next start of the app when it opens on the start screen with no game
  in progress. Changed after the fresh review: a switch at the start also sets the start-screen mark,
  so a switch that comes late never opens straight on a game. Saved data is never read or written by
  the update code or the worker. The update tests
  run last in their own Playwright project with service workers allowed; every other project blocks them.
  Added 2026-12-15 (Phase 2): `test/browser/z-offline-v1.spec.mjs` serves Version 1's own files, taken
  from its commit (89f94bb) with `git archive`, then Version 2, and proves the update the player gets;
  so CI's test job checks out the full history (`fetch-depth: 0`).
- 2026-12-14: **Test hooks.** Tests reach positions by writing a saved game into localStorage before
  loading, and read state from data attributes. No debug switches or test-only code in the shipped game.
  `body`: `data-screen` (`start`, `game`, `finished`, `stats`). `#table`: `data-deal`, `data-state`
  (`playing`, `won`, `lost`, `gave-up`), `data-moves`, `data-undos`, `data-hints`. Each `.slot`:
  `data-slot`, `data-face` (`up`, `down`, `gone`) and `data-card` (for example `7H`, face up only).
  `#stock`: `data-left`. `#waste`: `data-card`. `#status`: `data-message` (a key such as `can-win`
  (gone since Phase 3), `prompt`, `not-touching`, `hint-looking`, `hint-play`, `hint-turn`, `hint-lost`,
  `hint-none`, `confirm-give-up` and `confirm-new-deal` (both gone since Phase 3: `confirm-new-game`),
  `won`, `lost`, `gave-up`). `#hint` (the ring, moved into the
  hinted card): `data-hint` (a slot number, `stock`, `lost`, `none` or empty). `#actions`: `data-row`.
  `#update-offer`: `data-state` (`ready` or empty). `#stats-rows`: `data-played`, each row `data-row`.
  Added after the fresh review: `#deal-error` `data-state` (`""`, `loading`, `failed`; since Phase 3
  the box shows only for `failed`); `#panel-more` (shown while the card's words go on below; gone since
  Phase 2). Tests may set Playwright's clock (`page.clock`) for the
  list's 10 second limit and hold back the solver's answers until they let them go.
  Tests may wrap the browser's Worker (to hold back or replace the solver's answers) and read the service
  worker's state through `navigator.serviceWorker` and `caches`.
  Changed 2026-12-15 (Phase 2): `#panel-more` is gone (no message card); added `#tools` `data-open`
  (`true` or `false`), `#tools-tab` (its `aria-expanded`), `#tools-body` (inert while closed) (these
  three gone since Phase 3: `#panel`),
  `#announce` (the hint's words for screen readers), `#xp` `data-xp`, `#score` `data-score` and `#table`
  `data-score` (empty off the board), `#cards-left`, and the `#status` keys `deal-loading` and
  `deal-failed`. The keys `prompt`, `not-touching`, `hint-play` and `hint-turn` are kept with no words
  (`can-win` too until Phase 3, which removed it). Fix round: `.slot.no-fit` (the reduced-motion cue) and `#stats-score-note`; tests may read
  `family-solitaire:score`. The words no longer shown were removed from `words.js` (the hooks' keys
  stay).
- 2026-12-15: **The felt table (Phase 2).** (Phase 3 replaced the tools bar with the panel and changed
  the short layout's numbers: see "Version 3" below.) Rules agreed at the clarify gate, then the owner's change
  ("The message box can be removed."): `docs/phases/phase-2-clarify.md`.
  - Felt: a radial gradient from #2a7339 in the middle to #20592c and #17431f at the edges, white words
    (#e3ece4 for quieter ones); the header strip rgba(0,0,0,0.30), the band 0.20, glass (the XP pill,
    buttons, boxes) 0.35; buttons cream with #1f4a37 words, or glass with white words. Every word
    colour and mark (the ring, the focus outline, the gold star) is at least 4.5:1 against its layers
    composited over the lightest felt, computed from `app.css` by `test/unit/look.test.mjs`. Start,
    Statistics and finished screens are on the felt too; the Licences page stays plain cream.
  - Layout, from the screen size only (100vw, 100svh with a 100vh fallback; never the content): the
    header strip 56 px (a 48x48 back button, the pill with our gold star and "{n} XP", "Score: {n}" on
    the right; the start screen has the pill only, Statistics back and pill), a 30 px line ("Deal {n}"
    left, "Cards left: {n}" right: the peak cards still on the table), then the felt (the screen's
    height less the strip, the line and `env(safe-area-inset-bottom)`, so phones drawn edge to edge keep
    the room). pitch = min(floor((min(100vw - side, 744px) - 12px) / 10), max(34px, floor((felt - below
    - gap - 2 x band padding - 6px - top room) / 5.25) + 2px)) (gap 12, band padding 8, top room 8); a
    card is pitch - 2 wide and round(1.5 times) as tall; rows overlap by half a card. The peaks and the
    band are one block whose middle sits at 58 per cent of the felt, never lower than leaves the tab and
    the open bar's room (44 + 134 px) under it (it may rise into the top room by the pixel or two that
    rounding takes). The band is full width, the card's height plus twice the band padding; the waste (a peak card's size) at its centre and the stock fanned to its right
    after 0.4 card widths: one edge per card left, step max(3px, round(0.1 card width)), its box (and
    tap target) fixed at a card plus 22 steps, a dashed outline when empty. Sizes (peak card, stock
    box): 412x915 38x57, 126x57; 390x844 35x53, 123x53; 360x740, 360x640 and 360x500 32x48, 98x48;
    915x412 52x78, 162x78; 800x360 42x63, 130x63; 1280x800 71x107, 225x107. A screen under 540 px high
    and at least 560 wide puts the peaks and the band on the left and the tools (always open, no tab)
    in a 272 px column on the right; its start screen is two columns; under 624 px wide its cards are
    less than 32x48 (the width's share). A phone upright under 530 px high gets a 126 px bar. Under 470
    px high (fix round, 2026-12-15) it gets the slim layout: a 48 px header strip, gap 6, band padding
    4, top room 4, and an 80 px bar with a one-line message (14 px, 13 under 340 wide), no info line
    and 44 px buttons; the finished screen's bar takes the tab's room for its two-line result; the
    start screen's title is smaller (26 px). So the open bar never covers a card down to 394
    px high (the cards at 32x48). Known: below 394 px high on a phone held upright the open bar can
    cover the bottom of the band. `test/browser/table-shape.spec.mjs` checks every box through a
    scripted game at the brief's seven sizes, 360x500, 412x430, 360x450 and 412x400: nothing moves,
    nothing off screen, nothing overlaps (the tab included). The header (fix round): the XP pill and
    the score never shrink and use figures of one width, with smaller tiers under 440, 380 and 340 px
    wide, so 9,999,999 XP and a score of 5,510 show whole at 320, 360, 390 and 412 wide (tested).
  - Tools (changed 2026-12-15 by Phase 3: the tab and the bar went, see "Version 3"): a 64x44 tab at the bottom centre opens a bar (Undo, Hint, New deal, Give up, a two-line
    message line and the info line) sliding up over the empty felt in 200 ms (none with reduced
    motion); it never covers or moves a card and keeps its height for every message (tested at twelve
    sizes, 320x568 and the short phones included; the results on the finished screen). It is inert while closed and stays open until the tab is tapped; it opens by itself
    whenever it has something to say or ask, and closes after a hint that shows a move and after a
    confirm. Closing it while "Looking for a hint..." shows cancels the hint (the press still counts;
    fix round). The finished screen: the bar open with the result and "Score for this deal: {n}.", New
    deal and Statistics, no tab. The message line is `aria-live="polite"`. Order of its lines (fix
    round): a deal being dealt, the result, a confirm question, a hint, then the list's failure; the
    failure's line is cleared by Give up, Hint, Undo and any move. A New deal that cannot get the list
    on the finished screen goes to the start screen, which says why with Try again (as in Version 1);
    the finished game stays saved. While a deal waits for the list, the finished screen's New deal and
    Statistics are off, and opening Statistics from anywhere drops the waiting deal (re-check R1).
  - No message box (the owner's change): "This deal can be won." is no longer shown on the table; a
    card that does not fit gives no words, only a 150 ms shake of its drawing (with reduced motion: no
    movement, a 3 px dark outline on the card for 300 ms; neither is announced); a hint that plays or turns shows the ring alone, its words in `#announce` (aria-live) for
    screen readers; every other message (looking for a hint, cannot be won from here, no hint found,
    the confirms, getting the list, the list failure on the game screen) is the bar's message line.
  - Cards (`public/js/cards.js`, a 100 by 150 box): white, rounded, soft shadow; a corner index (the
    rank in Inter 700 at the top left, a small suit at the top right); number cards one large suit in
    the middle, the ace a larger one; Jack, Queen and King a big Fraunces letter over a suit inside a
    thin frame in the suit's colour. Minimum at a 32 px card, tested at every size: the rank's capital
    12 px, the corner suit 8 by 8, the centre suit 16 by 16 (on a court card the letter's capital 12 px
    and its suit 8), "10" and its corner suit inside the card and apart (8 exactly, no tolerance, since
    the fix round: the corner suit is 32 units of 100, the centre 64, the court letter 56 and its suit
    32). The keyboard's focus on a card or a pile: white with a dark edge each side, as the hint's ring.
    The back: our own deep blue
    #1f4e9c with a lighter lattice and a white border, drawn in code. Red #b3261e, black #2b2a26.
  - Tap targets: the agreed exception now reads "a peak card's target is the whole card, at least 32
    by 48"; every other target at least 44 by 44.
  - Icons, the same style for both games: a rounded-square felt green with a soft light; solitaire three
    of our own cards (two blue backs fanned behind a face with a red heart), chess our own cream
    knight; any and full-bleed maskable (the shape inside the central circle). The solitaire SVGs are in
    `assets/icons/` (`made-from.json`, `npm run icons`); the icon test allows gradients and filters
    with local `url(#id)` only. The chess pair is family-chess's to take in.
- 2026-12-15: **Score and XP (Phase 2).** (Changed 2026-12-15 by Phase 5, the owner's addition: the
  scoring below is Version 2 to 4's; since Version 5 the score is the well-known TriPeaks scoring and
  the scores have their own store. See "Version 5" below.) The score is worked out from the moves only
  (`public/js/score.js`): a card played scores 10 times its place in the run (cards played since the
  start or the last turn of the stock), a peak's top card (slots 0, 1, 2) 100 more, and a win 50 for
  each stock card not yet turned; no penalty for hints or undo, no "+points" animation; an undo takes it
  back exactly. Saves (changed in the fix round, 2026-12-15): the game stays version 2 and the score is
  never saved, only worked out from the moves (a version 3 with the score was tried during the build
  and dropped before release). Statistics (changed in the fix round): `family-solitaire:stats` stays
  version 1 exactly; XP and the scores are in a new key, `family-solitaire:score` version 1 `{ version,
  xp, free: { bestScore, scoreTotal, scored }, counted }`, checked field by field (a corrupt one starts
  again), with the newest copy (more games scored) used, under the same rules as the statistics: a
  finished game with a move is added to both at the same moment. `counted` (re-check R2, before
  release) is the ids of the last 20 games added, oldest first, so a game held open in two clients (two
  tabs, or a tab and the installed app) and finished in both adds its score once. Known: the
  statistics keep Version 1's shape with one `lastCounted`, so that same game can be counted twice in
  the statistics (played, won or lost) when another game was counted in between; the XP is not.
  Known (N1): a game finished under Version 1 and still on screen when Version 2 takes over is counted
  in the score store at Version 2's first start (it is still the saved finished game), so its score
  is added to the XP then. Missing: XP 0 and no scores (games before Version 2 kept none). XP may be more than free
  play's total (levels will add theirs). Statistics shows total XP, best score and average score
  (rounded) under the Phase 1 rows, with the muted line "XP and scores are counted from Version 2 on."
  "score" is no longer a banned word. Version 2.
- 2026-12-15: **Stores across versions (fix round, the reviewer's finding).** Version 1's code throws
  away any store it cannot read (a version it does not know), and it can still run: in another tab, or
  for a moment while an update waits. So never raise the version of a store in place when older code
  deletes stores it does not know; add a new key instead, and keep every existing key in a shape the
  older versions read. `test/unit/compat.test.mjs` runs Version 1's own storage code (from 89f94bb, by
  `git archive`) against everything Version 2 saves, during a game and after one, and checks that
  nothing is deleted or changed.
- 2026-12-15: **Version 3 (Phase 3).** Rules agreed at the clarify gate: `docs/phases/phase-3-clarify.md`.
  - The panel: the tab and the sliding bar went. A fixed panel at the bottom, always there: the message
    line (two lines, 15 px), the info line (13 px) and a row of four equal buttons, Undo, Undo 5, Hint,
    New game, on the bar's dark background; 142 px high (126 on a phone upright under 530 px high).
    The felt keeps the panel's height free under the band, so nothing ever covers or moves a card.
    Under 470 px high upright: a slim panel, 90 px (a one-line message at 14 px, 13 under 340 wide, no
    info line, a 52 px row; the finished result in two 13 px lines over a 44 px row), a 48 px strip and
    tighter room round the band: no card is covered down to 356 px high (cards 32x48; measured at
    412 and 360 wide, not in a test); below that, known, the panel can cover the bottom of the band. Sideways: the panel in the right column (message, info,
    a 2x2 grid); the start screen's Play and Statistics side by side. Sizes are unchanged from Phase 2
    except 412x430 and 412x400, which now get 38x57 cards.
  - Rows: Undo, Undo 5, Hint, New game; a question (its words above, then "New game" in cream and "Keep
    playing"); finished: New game and Statistics. After "This deal cannot be won from here." Hint is
    off until something changes ("Close" went). While a deal waits for the list New game and
    Statistics are off, and in a question only Keep playing works.
  - New game: with a move made it asks "Start a new game? This deal counts as lost.", then counts the
    deal as lost (saved as "gave-up", as New deal did) and deals the next game at once; with no move
    made it deals at once with no question (a change from Phase 1). Old saves ending "gave-up" still
    load and say "You gave up. n cards left.". The Statistics note: "A game left with New game counts
    as lost.".
  - Undo 5 takes back the last five moves, or as many as there are, in one tap: the undo count goes up
    by the number taken back, the score is worked out from the moves, a hint is cancelled; off with no
    moves and after the end. Read out as "Undo 5, the last 5 moves".
  - No words about winnability: the switch, its notes and the loading words went; while the list loads
    Play and New game are simply off; if it cannot be had: "The deals could not be loaded." with "Try
    again". Every new deal is the next from the list (all proved winnable and easy). "This deal cannot
    be won from here." stays as a hint's answer. A test checks no screen says "winnable" or
    "solvable".
  - The animations (`public/js/motion.js`, every timing in `MOTION`): pictures only. The state and every
    real box change at the tap; whatever moves is a copy in the fixed `#flying` layer, and the real
    elements under the copies are hidden with an opacity animation for just that time. Only transform
    and opacity animate. A play glides 250 ms on cubic-bezier(.2, .7, .2, 1) and the waste keeps its
    old card until it lands; a stock turn slides 250 ms, turning face up at its middle; a freed card
    turns over in 200 ms from the tap, a second one 60 ms later; undo glides back 250 ms and turns
    covered cards face down; Undo 5 plays its steps back one after another, 90 ms each; the hint's ring
    fades in over 150 ms; a win: the last card glides, then the result fades in over 300 ms. Every
    animation of a tap is made at the tap (with delays), and every tap first finishes them all, so a
    tap is never lost or delayed. Reduced motion: nothing moves or fades (the no-fit outline stays).
    `docs/phases/phase-3-record.mjs` records any version frame by frame; the before and after strips and
    MP4s are in `docs/phases/phase-3-screens/`. After the fresh review (fix round, 2026-12-15): the
    gliding copies are made after the turning ones, so a gliding card is always drawn on top; a place
    that is empty for a moment has a clear copy and a turning place none, so at every moment exactly one
    thing stands for each place (tested stepped 8 ms at a time); a change of the window's size (and the
    sideways switch) ends the pictures at once. The shape test taps and stops the pictures in one task
    in the page, and has 360x356.
  - Buttons (fix round): every button's words on one line, with no wrapping: 14 px under 400 px wide,
    13 px with a 6 px gap and no padding under 360 (tested at 320, 360, 390 and 412). The slim finished
    row keeps 2 px to spare (5 + 30 + 4 + 44 + 5 = 88 of 90). Undo and Undo 5 do nothing while a question
    shows; Hint is off while a deal waits for the list, and asking for a hint drops a waiting deal.
  - Hooks: `#panel`, `#undo-five`, `#new-game`, `#finished-new-game`, the status key `confirm-new-game`
    (`confirm-give-up`, `confirm-new-deal`, `can-win`, `#give-up`, `#new-deal`, `#close-more`,
    `#finished-new`, `#tools`, `#tools-tab` and `#tools-body` went); the copies in `#flying` have
    `data-motion` (`play`, `turn`, `reveal`, `undo`, `still`) and `data-show` (a card number, `back`,
    `empty` or `stock<n>`), and a gliding copy the class `copy-glide`; `body` `data-moving` while copies
    run.
  - Updates: `test/browser/z-offline-v2.spec.mjs` serves Version 2's own files (8de7475), then Version 3,
    and proves the update keeps the game, the statistics, the score store and prefs (the 1 to 2 test now
    serves Version 2's own files too); `compat.test.mjs` also runs Version 2's storage code against
    Version 3's data.
- 2026-12-15: **Version 4 (Phase 4).** Rules agreed at the clarify gate: `docs/phases/phase-4-clarify.md`.
  - Decks (the owner's choice, 2026-12-15): Modern (the default) from CardMeister,
    github.com/cardmeister/cardmeister.github.io at 0ce99ba7d497ffdcd25d6c0c4133f1193ab4fb6b (Unlicense;
    its package.json says CC0; by Danny Engelman, its art first drawn by Adrian Kennard in 2018 under
    CC0), and Traditional from github.com/notpeter/vector-playing-cards at
    861b338eb931d635c442b568071e3829e552f383 (Byron Knoll's cards, public domain or WTFPL). **The
    Kennard rule, absolute:** only CardMeister's own files (`elements.cardmeister.full.js`, `README.md`,
    `package.json`) are ever read; never its `revk/` folder, and never anything from Adrian Kennard's own
    repositories (revk/SVG-playing-cards on GitHub or Codeberg), whose current README asks AI tools not
    to work with them. Never the Traditional deck's Ace of Spades: every ace, and every number card,
    stays our own.
  - `scripts/extract-courts.mjs` (`npm run courts`) fetches only the listed files at the pinned commits,
    checks each SHA-256, runs CardMeister's script once in the Playwright Chromium (build time only, never
    shipped) to take each court's SVG out of its `data:` URL, and keeps only the top half of each court
    picture inside the deck's frame, cropped at the sides to the shape of the picture's place on our
    card (`PICTURE` in `cards.js`: 88 by 96 in the 100 by 150 box, from y 48): the deck's own indexes,
    suit signs, frame and lower half go (the Traditional paths' parts wholly outside are dropped, by our
    own path reader), styles become attributes, numbers are rounded. Running it again gives identical
    files. Output: twelve `jc.svg` ... `ks.svg` per deck, with `LICENSE` and `SOURCE.txt`, in versioned
    folders (immutable headers). Bytes added: Modern 158,436, Traditional 1,234,904 (under the agreed
    1.5 MB, so no svgo); the service worker caches both. `test/unit/courts.test.mjs` checks every
    file's SHA-256 and that nothing in them can run or fetch anything (only local `url(#id)` and
    `href="#id"`).
  - A court card keeps our frame and corner index (the same minimum sizes at a 32 px card) and shows the
    picture under it with an SVG `<image href="vendor/<deck>@<commit>/qh.svg">` made with
    createElementNS (same site, so `img-src 'self'` holds; an SVG shown as an image runs nothing), in a
    thin frame in the suit's colour. The Licences page lists both decks with their licence, source and
    commit, crediting Adrian Kennard (the Modern courts' original artist) and Byron Knoll.
  - Settings: a third start-screen button (never during a game; a back arrow), two groups of large
    choices (radios covering the whole choice): "Table layout" (Classic, Compact) and "Cards" (Modern,
    Traditional, each with its King, Queen and Jack of hearts). A choice is saved at once in
    `family-solitaire:look` version 1 `{ version, layout, deck }` (a new key, per "Stores across
    versions"), checked field by field; missing or wrong means Classic and Modern (a wrong one is
    removed); written only when the player chooses. Because Version 4's code removes a look store it
    cannot read, a later version must never add a new layout or deck value to this key: a new value
    goes in a new key (added after the Phase 4 fresh review, 2026-12-15). The look is read when the page loads and changed
    only on the Settings screen, so an open game screen never changes; a game in progress shows the new
    look when it is continued.
  - Compact (`body[data-layout="compact"]`, upright and on a computer; sideways it is Classic's layout):
    the same card sizes as Classic; the waste and the fanned stock in a rounded box (radius 12, the
    band's colour, 12 px each side, 8 px above and below, as wide as its content), centred, its top 12
    px under the peaks' block and its middle at 62 per cent of the screen's height (`--box-at`; for the
    thumb of the hand holding the phone; the stock is the most-tapped target, the peaks' bottom row
    just above, the buttons lowest). Held inside Classic's limits (never above the line, never into the
    real panel; at 62 per cent the panel's limit is not reached at any agreed size, the top one is on
    short phones). At 412x915: the box 530 to 603, the peaks 371 to 518.
  - Classic keeps Version 3's numbers exactly: the felt keeps Version 3's room under the band (`--room`
    142, 126 and 90 px) for its card sizes and place, though the panel is shorter; a test measures
    Version 3's own files (4faf33e) against Version 4 at every agreed size.
  - The info line went: the panel is 121 px (105 upright under 530 px high; the slim panel stays 90).
    Its numbers are on Statistics under "This deal" (Deal, Moves, Undos, Hints) whenever a game is
    saved, in progress or finished.
  - Icons: our own line icons (24 by 24, 2 px strokes in the words' colour, aria-hidden), drawn with
    createElementNS above each button's words: New game (a card with a plus), Hint (a light bulb), Undo
    5 (two back arrows), Undo (one), Keep playing (a play mark), Statistics (three bars); 22 px, 18 under
    530 px high, 16 when slim. The row's order is New game, Hint, Undo 5, Undo (the owner's guide: New
    game on the left, Undo under the right thumb). The words stay on one line at 320, 360, 390 and 412
    wide; aria-labels unchanged (only Undo 5 has one).
  - Hooks: `body` `data-layout` (`classic`, `compact`) and `data-deck` (`modern`, `traditional`),
    `data-screen` `settings`; `#open-settings`, `#settings`, the radios `name="layout"` and
    `name="deck"`, `.deck-preview[data-deck]`; a court card's `image.picture` (its `href`, and
    `data-deck`); each button's `svg.icon` `data-icon`; `#stats-deal-group` and `#stats-deal-rows`
    (`data-deal`, rows `data-row` `deal`, `moves`, `undos`, `hints`); `#game-info` went.
  - Updates: `test/browser/z-offline-v3.spec.mjs` serves Version 3's own files (4faf33e), then Version 4,
    and proves the update keeps the game, the statistics, the score store and prefs, with no look key
    until the player chooses, then plays offline in the look chosen (the 2 to 3 test now serves Version
    3's own files); `compat.test.mjs` also runs Version 3's storage code against Version 4's data.
  - Agreed test edits: the info line's checks moved to Statistics' rows, the panel's heights, the court
    checks (the picture under the index in place of the letter), the row's order, both layouts and decks
    in the shape test, Settings among the screens that scroll, and the vendor folder list. The owner's
    two screenshots are never committed (`test/unit/phase-4.test.mjs` checks their hashes).
- 2026-12-15: **The app's name: "Solitaire" (the owner's addition to Version 4, agreed 15 December
  2026).** The manifest's `name` and `short_name`, `APP.name` and `APP.shortName` in `words.js` and
  `index.html`'s `<title>` (so the start screen's title too) are "Solitaire". The manifest's `id`,
  `start_url` and `scope` stay "./" exactly, so the installed app stays the same app and updates in
  place. The project and its repository keep the name family-solitaire, and the Licences page keeps
  "Family solitaire" as the project's name (its title and heading). `test/unit/phase-4.test.mjs` checks
  the names and that the id, start address and scope are Version 3's; the earlier tests that quoted
  "Family solitaire" for the app were brought to the new name (agreed wording change).
- 2026-12-15: **Version 5 (Phase 5).** Rules agreed at the clarify gate, with the owner's two additions
  during the phase: `docs/phases/phase-5-clarify.md` (questions 1 to 30, addenda 1 and 2).
  - The week: Monday 00:00 to the next Monday 00:00 in UK time (Europe/London, so it follows British
    Summer Time), from the device's clock with Intl (`week.js`); week 0 starts on Monday 14 December
    2026 and a week's number is the whole weeks since then (negative before). Only the UK calendar date
    is read, so the clock changes and the device's own time zone never move an edge. Known: a device
    clock moved into another week (backwards too) starts that week's ticks again; rewards are kept.
  - The boards: `public/js/level-deals.js`, the first 3,120 easy deals (the same solver, step limit and
    easy rule as free play's list) from deal 500,001 upwards, ascending, written by
    `scripts/find-level-deals.mjs` (`npm run levels`; `npm run levels:check` in the deals CI job). Free
    play deals only from `public/data/deals.json` (its last deal is 13,479), so a board never comes up in
    free play. Week w's boards: LEVEL_DEALS[12 x (w mod 260) + 3 x (level - 1) + (board - 1)]; no
    board repeats within a week; after 260 weeks the list starts again. A unit test re-solves 20 weeks'
    boards and replays each winning line.
  - Levels: level 1 open at the start of the week, the next once all three boards of the one before are
    won; a board can be played as often as wanted; a loss costs nothing. The level game is kept apart
    from free play's (`family-solitaire:level-game`), so free play and its Continue are exactly as they
    were. A board with a game going continues; another board asks first ("Start board {b} of {name}?
    Your game on board {old} will end.", Start, Keep it); Restart (in place of New game, a circular
    arrow) asks first with a move made ("Start this board again?"); a level game left or started again
    is counted nowhere. Finished rows: Next board and Levels (won, a board of its level left), Try again
    and Levels (lost), Levels (its level finished, or its week ended). The back arrow: a level game to
    Levels, Levels to the start screen. A reload with a board open opens it again (a one-time
    sessionStorage mark, `family-solitaire:level-screen`); a fresh start opens as before. The line reads
    "Level 2: Valley, board 1 of 3" (15 px, 13 under 380 wide, measured at 320 to 412).
  - The week's end: a board on screen plays to its end and counts in statistics and XP but ticks
    nothing; an unfinished level game of a closed week found later (at a start, opening Levels, leaving
    the board) is removed quietly and counted nowhere; the Levels screen then says "A new week has begun,
    with new boards for every level." once. Rewards stay.
  - The Levels screen (a start-screen button, never mid-game): the theme's name, "Open until the end of
    Sunday, UK time.", "{n} days left, counting today." (Sunday: "Today is the last day of this week's
    levels."; all four done: "All four levels finished this week."), worked out on opening, on coming
    back into view and on a 60 s check that redraws only when the UK date changed (no clock). Four rows:
    the theme's back for the level (dimmed with a lock until unlocked), "Level 1: Foothills", "Open",
    "Finished" or "Opens when Foothills is finished.", and three 44x44 board buttons with a tick when won.
  - Themes (Settings): A walk up a mountain (the default), The seasons, Through the day, A garden
    growing; they change the level names and the Levels screen's pictures, never progress.
  - Card backs: our blue back (the default, unchanged) or back n of any theme once level n has been
    finished in any week. The 16 approved SVGs are copied byte for byte to `public/backs/` (their SHA-256
    from the approved files in `test/fixtures/backs-sha256.json`) and drawn with an SVG `<image>` to the
    same-site file (a face-down card and the stock's top card) and as the stock's edges by per-back CSS
    rules, so the strict CSP holds. Settings lists them by level, a locked row dimmed with a lock and
    "Finish level {n} in any week to unlock these four.".
  - Tables: Classic green (the default) and, one for each week with all four levels finished, Deep
    blue, Burgundy, Teal, Charcoal, Walnut wood (faint grain lines, only ever darker than the wood);
    `html[data-table]` sets the felt's three colours. **Teal's middle is #20736e, not the approved design
    page's #24807a** (a change made for contrast, agreed at the clarify gate, question 21): the quieter
    words (#e3ece4) read only 3.91:1 on #24807a; on #20736e 4.65:1. Every word colour and mark is at
    least 4.5:1 on every table (`test/unit/phase-5.test.mjs`, look.test's method). Agreed and flagged:
    the theme-color meta follows the chosen table's edge colour. "Every table is unlocked." after five.
  - Stores (each new, versioned, checked field by field; Versions 1 to 4's own storage code is run
    against all of them by `test/unit/compat-5.test.mjs`, nothing deleted or changed; the look store is
    untouched):
    `family-solitaire:style` version 1 `{ version, theme, back, table }`, written only when the player
    chooses, changing only the field chosen. **Read tolerantly** (agreed, question 15): a value Version 5
    does not know, or a back or table not unlocked, shows the default and the store is left exactly as
    it is, never removed and never rewritten with defaults. So later versions may add values to this key
    (Version 5 keeps what it cannot read). The look store's own rule is unchanged.
    `family-solitaire:levels` version 1 `{ version, week, boards, scores, backs, weeks, levels, games,
    counted, bestTotal, reached }`: this week's ticks and each ticked board's best winning score, the
    highest level ever finished (back n unlocked when backs >= n), the weeks with all four (tables
    unlocked: min(weeks, 5)), the levels finished, the level games' statistics (free play's group's
    shape) with the last 20 ids counted, the best level total and the levels reaching 60,000. A tick and
    its reward are one write, made only if the board was not ticked already, so two tabs or a reload
    never give a reward twice; the newer copy (later week, then more levels, ticks, games) is used.
    `family-solitaire:level-game` version 1 `{ version, id, week, level, board, deal, moves, undos,
    hints, result }` (result null, "won" or "lost"; the deal must be its board's; replayed).
    `family-solitaire:scoring` (below).
  - Rewards: 5,000 XP for each level finished and 10,000 more for all four in a week (the owner's
    addendum scaled them with the new scoring), added to `family-solitaire:score`'s XP once.
  - The level-complete screen (once, when the third board's win finishes a level, after the last card
    lands; a tap before then opens it at once): "Level {n} finished: {name}", the theme's back n large,
    "New card back: {name}." and "Card back {n} is now unlocked in every theme." (or "You unlocked this
    card back in an earlier week."), "5,000 XP added.", "Score for this board: {n}.", "Level total: {n}.",
    and after level 4 "All four levels finished this week.", "10,000 more XP added.", "New table: {name}."
    or "Every table is already unlocked."; Next level (levels 1 to 3) and Back to levels.
  - Fireworks (`fireworks.js`, our own canvas code; pictures only, the state changes at once): a board
    won in a level 1.2 s (two bursts), a level finished 2.5 s (five), all four 5 s (ten, in place of the
    level's); bursts 400 ms apart or more, every spark fading in over 150 ms and out over 300 ms or more,
    warm colours never white; `pointer-events: none`, and a tap anywhere ends the show while the tap
    still does what it was aimed at. Measured frame by frame at 60 fps (WCAG 2.3.1's general flash over
    341x256 windows): 0 flashes, no near-white. Free play's win is unchanged. **Reduced motion:** no
    fireworks; a soft gold glow fades in over 400 ms, holds 400 ms and fades out over 700 ms, once (an
    agreed exception to Phase 3's "nothing fades" under reduced motion).
  - The new scoring (the owner's addendum 1, 15 December 2026; the well-known TriPeaks scoring, whose
    rules are nobody's art or names): the k-th card of a streak scores 100 + 200 x (k - 1); turning a
    stock card ends the streak; the first peak cleared scores 500, the second 1,000, the third 5,000 (in
    the order cleared); no bonus for stock cards left, no penalties; at most 84,900. `SCORE` in
    `score.js`, still worked out from the moves only (undo exact; older saves get the new score from
    their moves). `family-solitaire:score` stays exactly as Version 4 reads it: only its XP grows now (a
    level game's score too); its free play best, total and count stay as they were, no longer shown.
    The new scale has `family-solitaire:scoring` version 1 `{ version, best, total, scored, streak, bands,
    lastFree, lastLevel }` (free play and level games together; the newest copy has more games scored;
    the shape changed after the fresh review, see below). Streaks are
    rewarded by the points alone: no new animation or words in play, nothing in the header.
  - Statistics: free play's rows (Games played, Won, Lost, Win percentage, Fewest moves to win, Won
    without hints or undo, Total XP; best and average went to Scores), then "Scores": Best score,
    Average score, Games scored, "Longest streak" (changed after the fresh review, see below), "Games scoring 20,000 or more", "... 40,000 ...",
    "... 60,000 ..." with "Scores from Version 5 use the new scoring."; then "Levels": Boards played,
    Boards won, Boards lost, Levels finished, Weeks with all four levels finished, Best level total,
    Levels reaching 60,000, "{name} this week" for each level begun, with "Milestones: 20,000 after board
    1, 40,000 after boards 1 and 2, 60,000 after all three."; "This board" beside "This deal". A level's
    total is the sum of its boards' best winning scores this week; the milestones are never needed for
    anything and nothing is said when one is missed.
  - Words: every new word in `words.js`; "Achievements" banned (an Xbox feature name); no screen says
    challenge, event, badge or quest, or shows a clock (tested).
  - Hooks: `body` `data-screen` `levels` and `level-done`, `data-kind` (`free`, `level`), `data-theme`,
    `data-back`; `html` `data-table`; `#open-levels`; `#levels` `data-week`, `#levels-theme`,
    `#levels-new-week`, `#levels-ends` (`data-state`), `#levels-left` (`data-left`), `#levels-confirm`
    with `#levels-confirm-text`, `-yes`, `-no`; `.level-row` `data-level`, `data-state` (`open`,
    `finished`, `locked`), `.level-picture` `data-unlocked`, `.board-button` `data-board`, `data-won`,
    `data-playing`; `#table` `data-kind`; `#next-board`, `#try-again`, `#to-levels`, the status key
    `confirm-restart` and rows `confirm-restart`, `level-won`, `level-lost`, `level-closed`; `#level-done`
    (`data-level`, `data-week`), `#done-title`, `#done-back` (`data-back`), `#done-lines p` `data-line`,
    `#next-level`, `#back-to-levels`; `#fireworks` and `#glow` `data-kind`; Settings' `label.option`,
    `label.back-choice` (`data-locked`), `.back-group` (`data-level`, `data-locked`), `.table-choice`,
    `#table-note` (`data-state`), radios `name="theme"`, `"back"`, `"table"`; Statistics'
    `#stats-board-*`, `#stats-scores-*` and `#stats-levels-*`. Tests set the date with
    `page.clock.setFixedTime` and a fixed time zone.
  - Updates: `test/browser/z-offline-v4.spec.mjs` serves Version 4's own files (47d2bb2), then Version 5:
    "Version 5 is ready.", every key kept byte for byte, each new key only once used, the backs cached,
    then a level board won offline.
  - Agreed test edits (each marked in the test): (a) `z-offline-v3.spec.mjs` serves Version 4's own
    files (47d2bb2) as its new version, its score steps, release and version line from that code; (b) no
    start-screen test needed changing; (c) the out-of-scope list above; (d) `review-fixes.spec.mjs`'s
    scroller list gains `levels` and `level-done`; (e) `release.test.mjs` and `version.spec.mjs` say
    Version 5. For the owner's new scoring (addendum 1): `score.test.mjs`'s numbers (the rule, the
    scripted game's steps, 13,900, 900 and 400); the old scale's values in `game.spec.mjs`,
    `saving.spec.mjs`, `phase-2.spec.mjs`, `review-fixes.spec.mjs` and `z-offline-play.spec.mjs` (13,900
    for deal 6, and only the XP growing in `family-solitaire:score`); `phase-4.spec.mjs`'s free play row
    list without best and average; `z-offline-v1.spec.mjs` and `z-offline-v2.spec.mjs` take their score
    steps from the new version's own `score.js`.
- 2026-12-15: **After the Phase 5 fresh review** (verdict "merge after fixes"; the fix round).
  - Counting (the blocker): a finished game stays saved in its own key until the next game of its kind,
    and free play and level games shared the score store's list of the last 20 ids, so after 20 games of
    the other kind a reload added the saved game's XP and Scores again. Now each stream's own guard
    decides: free play's statistics (`lastCounted`) and the levels' store (`counted`, level games only);
    the XP is added only when that guard counts the game now (and the score store's own list agrees);
    `family-solitaire:scoring` (new in this version, so its shape could still change) keeps a last id
    for each stream, `lastFree` and `lastLevel`, in place of its list. Tested both ways (one game of a
    kind, 20 of the other, reloads).
  - The new week's words: counting a level game of a closed week leaves the store in its own week (only
    a game of this week moves it and ticks a board), so the Levels screen says "A new week has begun,
    with new boards for every level." after a board won across Sunday midnight and when a week's store
    with ticks and its won game are opened in the next week. The words also come when only a level game
    of an older week was played; the moved store is saved so they are said once.
  - After the week's end, Restart (with no question), Try again, Next board, Next level and the switch
    question's Start go to the Levels screen and its new-week words; `startBoard` refuses a level that
    is not open this week. An unfinished board of the closed week goes quietly, as before.
  - Known (as N1): a free play game finished under Version 4 and still saved at Version 5's first start
    is added to the new Scores group on the new scale (`lastFree` is empty); its XP is not added twice
    (Version 4 counted it in the statistics, whose `lastCounted` decides).
  - Statistics: "Total XP" shows in the Scores group when free play has no games (only level games),
    so it always shows, once; "This board" shows only while its board's week lasts.
  - The level-complete screen says "You can choose it in Settings." after "New card back: {name}." and
    after "New table: {name}.".
  - The owner's word: the row is "Longest streak" (he calls a run of cards a streak and was told we would
    use his word). Agreed test edit: `words.test.mjs` allows exactly that row's words and still bans
    "streak" everywhere else, with "in a row", "daily" and the rest; the ban was against streaks of days
    or wins, not runs of cards.
  - Screenshots are small JPEGs at one pixel per CSS pixel (`phase-5-screens.mjs`); the PNGs were
    replaced in a new commit (history unchanged). Future phases do the same.
  - The week's-end test now asserts the new-week words its title claims.
- 2026-12-16: **Version 6 (Phase 6).** Rules agreed at the clarify gate, with the owner's correction:
  `docs/phases/phase-6-clarify.md` (questions 1 to 30). Version 6, 16 December 2026.
  - The level board: each level is its three boards, then its level board ("{name} board", for example
    "Foothills board" or "Spring board"), so 16 boards a week. Boards 1 to 3 are Version 5's, from the same
    list and rule. The level boards have their own list in `level-deals.js`: `LEVEL_BOARD_DEALS`, the first
    1,040 easy deals from 600,001 (the same solver, step limit and easy rule), week w's level board for
    level l being LEVEL_BOARD_DEALS[4 x (w mod 260) + (l - 1)]; never a free play deal or a board 1 to 3
    (`npm run levels`, `levels:check`). Winning the three boards unlocks the level's back at once and opens
    the level board (the third board's small fireworks, the row "Foothills board" and Levels, the line "The
    Foothills board is open."); winning the level board finishes the level (5,000 XP, 10,000 more for the
    week, the level-complete screen and the level's or the week's fireworks), and the next level opens.
    The Levels screen shows 1, 2, 3 and the level board (its back in small, wider, at least 44 by 44, wrapping
    on narrow screens), locked with "Win boards 1, 2 and 3 to open the {name} board." until the three are won.
  - The level board's back (Q6): played with the level's back of the current theme, for that board only,
    when the player has the blue back; a picture back the player chose is kept; the saved style never
    changes for it.
  - The level total (the owner's correction, replacing Q7 and Q10 to Q12): boards 1 to 3 only. On boards 1
    to 3 the header shows "Level: n" over "Board: n" (the other two boards' best winning scores this week
    plus this board's score as it goes; 16 px, 14 under 380 wide, 13 under 340; measured beside 9,999,999 XP
    at 320, 360, 390 and 412 wide, `test/browser/phase-6.spec.mjs` Q11); the level board shows "Score: n"
    alone, as free play does, and its score is never in the level total. The level-complete screen says
    "Score for the {name} board: n." and "Level total: n." (boards 1 to 3). Milestones stay 20,000, 40,000
    and 60,000; "Best level total" and "Levels reaching 60,000" are Version 5's, three boards, and carry over.
  - Deviations from the gate's wording, flagged: (a) Q12's finished line "... Score for this board: n.
    Level total: n." did not fit the two-line message line with the result, so on boards 1 to 3 it says the
    result and "Level total: n." (or, after the third board, "The {name} board is open."), the board's
    score being in the header's "Board: n"; the level board's line is the result and "Score for this board:
    n."; (b) Q9's button reads "{name} board" (its aria-label "Play the {name} board"), as "Play the Spring
    board" did not fit one line in the row of two; (c) the peak line also shows on the finished screen,
    before the result, for its 1.5 s (the last card played is often a peak's top).
  - Stores (the stores-across-versions rule; `test/unit/compat-6.test.mjs` runs Versions 1 to 5's own storage
    code against everything Version 6 saves: nothing deleted or changed): `family-solitaire:levels-2`
    version 1, Version 5's fields with 16 ticks and 16 scores (`place(l, b)` = 4 x (l - 1) + (b - 1)) and
    `backWeeks` (the week each back was first unlocked, null when unlocked before Version 6, so the
    level-complete screen says "New card back" only when it is true); `family-solitaire:level-game-2`
    version 1, board 1 to 4. Version 5's `family-solitaire:levels` and `family-solitaire:level-game` are only
    ever read, never written or removed: while the new key is missing, Version 6 builds its progress in
    memory from Version 5's (`fromVersion5`: the ticks and scores board for board, the rewards, games,
    counted ids, best total and reached as they were) and carries a level game on boards 1 to 3 (since the
    fresh review: only one still going this week, and only before Version 6 has its own levels' store); the
    new keys are written only when something changes.
  - Known (Q2, Q30): a Version 5 tab still open after the update writes only Version 5's keys, so once
    Version 6 has written its own key, a board won in that old tab is not seen by Version 6. A level Version 5
    finished this week counts as finished: its level board is ticked with no score (allowed only at a level
    board), nothing more is said on the Levels screen ("Finished", as any finished level), and no reward can
    be paid twice. A level part-way keeps its ticks.
  - The peak line (Q13 to Q15): when a peak's top card is played, the message line says "Peak cleared: 500."
    (1,000, 5,000 in the order cleared) for 1.5 s (`MOTION.peak`), fading over its last 500 ms
    (`MOTION.peakFade`; with reduced motion it appears and goes, no fade), read out once (the polite message
    line); a later move, a hint or a question replaces it at once; free play and levels. The bonus is in the
    header's numbers at the tap. Streak points per card are not shown.
  - One tap (Q16 to Q18): the level-complete screen has "Use this card back" (then "Using this card back",
    off) and, after a week's four levels, "Use this table" ("Using this table"), each saved at once in
    `family-solitaire:style`; "Card backs" on the Levels screen opens Settings at the card backs, and its back
    arrow returns to the Levels screen; every unlocked back, every unlocked table and both decks are chosen
    with one tap in Settings (tested).
  - The smoother cards (Q19 to Q23): a card turning over is two faces turning together in 3D (rotateY 0 to
    180 and -180 to 0 with 900 px perspective, `backface-visibility: hidden`, so the face swaps edge on), the
    card lifting to 1.06 at its middle with a shadow fading in and out; `MOTION`: play 300 ms, reveal 320 ms on
    `cubic-bezier(.25, .6, .3, 1)` (60 ms between freed cards), the stock turn's 250 ms slide turned the same
    way, undo 300 ms, Undo 5 90 ms a step. Every box the animation needs is read once at the tap, before any
    copy is added (the tap's work at 6x CPU fell from about 113 ms to 25 ms in a profile), moving copies
    have `will-change`, and the deck's twelve court pictures and the back in use are fetched and decoded when
    the look is applied. Phase 3's rules are kept (the Phase 3 tests, edited as below, pass). Measured with
    `docs/phases/phase-6-motion.mjs` the same way before (f9665b8) and after (412x915 touch, 2.625 pixels per
    CSS pixel, 5 runs each, a frame over 25 ms counted as dropped): `phase-6-motion-before.log`,
    `phase-6-motion-after.log`, the strips in `docs/phases/phase-6-screens/`. **At 6x CPU frames are still
    dropped** (about two a play, at the tap and near the face swap), at 1x none, before or after; the numbers
    vary from run to run on this machine.
  - Hooks: `#level-score` (`data-score`, empty off boards 1 to 3), `#score` "Board: n" on boards 1 to 3;
    `.board-button[data-board="4"]` with the class `level-board-button`, `.level-board-mini`,
    `.level-board-words`; `.level-board-note`; `#play-level-board` and the row `level-board-open`;
    `#open-backs`; `#use-back` (`data-back`), `#use-table` (`data-table`); `#done-lines` `level-board-score`;
    the status key `peak`.
  - Updates: `test/browser/z-offline-v5.spec.mjs` serves Version 5's own files (f9665b8), then Version 6:
    "Version 6 is ready.", every key kept byte for byte (Version 5's levels and level game included), this
    week's Version 5 progress shown, no key written by looking, then with no internet the level game goes
    on and the level is finished with its level board; Version 5's two keys stay byte for byte.
  - Agreed test edits (each marked in the test): `test/unit/phase-5.test.mjs` for four boards a level (the
    two lists in `levelDealsText`, 16 boards a week, the ticks and rewards with the level board, level 2
    opening after it, 16 places in the stores' checks plus a level board won before its three, the
    level game's new key, the two-tab reward on the level board, the milestones with the level board's score
    never in the total); `test/unit/compat-5.test.mjs` writes Version 5's data with Version 5's own code
    (f9665b8); `test/unit/phase-3.test.mjs` the new `MOTION`; `test/browser/phase-5.spec.mjs` the new keys
    and four boards a level (29 places, each marked "Phase 6 edit"); `test/browser/phase-3.spec.mjs` the play
    and stock turn timings (both faces for the whole turn) and the stepped check (a side is shown when it
    faces the viewer; a copy stands for a place when their centres meet, for the lift);
    `test/browser/game.spec.mjs` the glide's 300 ms; `test/unit/release.test.mjs` and
    `test/browser/version.spec.mjs` say Version 6; `test/browser/z-offline-v4.spec.mjs` serves Version 5's own
    files (f9665b8) as its new version, with its score, release and version line from that code.
- 2026-12-16: **After the Phase 6 fresh review** (verdict "do not merge", one blocker; the fix round).
  - The blocker: `checkLevels` refused a store whose "Levels reaching 60,000" (counted across every week)
    was above `backs` (the highest level whose back is unlocked, at most 4), so ordinary play (levels 1 and
    2 at 60,000 one week, level 1 again the next) threw the whole `family-solitaire:levels-2` store away,
    and rewards could be earned again; `fromVersion5` refused such a Version 5 store too. The rule is gone;
    `reached > 0` still needs a best total of 60,000 or more. Every other rule of `checkLevels` was checked
    the same way (can play over many weeks break it?) and kept: no ticks before a week; ticks only where a
    board was open (a level open, a level board after its three); backs 0 to 4 and at least the levels
    with three boards won this week; levels at least the levels finished this week and at least 4 x
    weeks; a finished week means weeks 1 or more; at most 20 unique counted ids; a score for every ticked
    board (none only at a level board carried from Version 5); reached above 0 only with a best total of
    60,000 or more; the best total at least every complete level total this week; a back's week only for
    a back unlocked; the games group as Version 5. Proved by a fuzz in `test/unit/phase-6.test.mjs` (400
    seeded players over 8 weeks each, the weeks going on, skipped and going back: every store valid after
    every game and every change of week, a level's reward paid once each time a week is entered) and one
    in `test/unit/compat-6.test.mjs` (Version 5's own code over 8 weeks: every store it makes is carried
    over and valid in Version 6).
  - Version 5's level game is carried over only while Version 6 has no `family-solitaire:levels-2` of its
    own (so only before anything is counted in Version 6), and only one still going in this week
    (`loadLevelGame(storage, week)`); a finished one was counted by Version 5 and is never carried, so it can
    never be counted again once it has left the counted list (it was, after 20 Version 6 level games with
    Version 6's own level game key removed at a week's end).
  - The peak line belongs to its game (`peak.of`): it is never shown for another game, it is cleared when
    a game is opened or started (a deal, a board, the level board, Next board, Try again) and on Back and
    Levels, and its end draws the screen again only while that game is still on it.
  - A won board's "Level total: n." and the header's "Level: n" are the level's total as kept (each board's
    best winning score this week, `levelTotal`), so a replay with a lower score says what Statistics says;
    while a board is played the header still adds this game's score to the other two boards' best.
  - The week's end and the level board: a level board won after Sunday midnight counts its score and XP
    and finishes nothing; the level board's button, Restart on the level board and the switch question for
    the level board (asked before midnight, answered after) go to the Levels screen and its new-week words
    (tested). A tap on a board of a Levels screen left open over
    Sunday midnight draws the screen again at once for the new week with its words (it did nothing until
    the 60 s check); the week's store is looked at before it is kept, so the closed week's ticks still say
    that a new week has begun.
  - `shownLevelTotal` no longer uses a bare 16.
  - Test edit: `test/unit/compat-6.test.mjs`'s carry-over test gives `loadLevelGame` this week (its new
    argument). Fail-first: `docs/phases/phase-6-fix-fail-first.mjs`, runs 1 and 2 (run 1 left one mutation,
    startBoard's week guard, not caught; the test now answers the switch question after midnight).
- 2026-12-14: **CI.** Unit and browser tests, the full deal list check (and since Phase 5 the levels'
  list check) and gitleaks (8.30.1, binary with
  its SHA-256 checked) on every push and pull request. Actions pinned to commit SHAs with the version in
  a comment; Dependabot keeps them and the npm packages up to date.

## Conventions

- House style: UK English, no em dashes, plain words. This applies to code comments, docs, commit
  messages and everything the player sees.
- Testing:
  - Unit tests use Node's built-in test runner (`npm run test:unit`); browser tests use Playwright with
    Chromium (`npm run test:browser`).
  - Test names start with the acceptance criterion they prove (for example "C3").
  - Every new test must be shown to fail first against a deliberately broken copy of the code, which is
    never committed. Keep the mutation script and its raw output in `docs/phases/`.
  - Never edit a test just to make the work pass. If a test or criterion looks wrong, say so and stop.
- Commits: small and labelled (`feat:`, `fix:`, `test:`, `ci:`, `docs:`, `chore:`). Work on a phase
  branch, never merge it, never push to main, never force push.
- Secrets: none in any file, commit, log or message. Nothing private about the family.
- Changes nobody asked for: allowed only if flagged, justified, reversible and reported.
