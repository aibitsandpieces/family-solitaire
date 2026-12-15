# family-solitaire

A calm TriPeaks solitaire game for one family, played on a phone held upright or on a computer.
It installs as a home-screen app and works with no internet.

It never tells the player anything false: whether a deal can be won and what a hint suggests are
proved by plain code, and when the code cannot prove something within its limit the game says
nothing rather than guess.

The code is licensed under the GNU General Public License, version 3 or later (see `LICENSE`).

## Play it on your computer

You need Node 22.

```sh
npm ci
npm start
```

Then open http://127.0.0.1:8080/ in a browser. There is no build step: the game is the static files
in `public/`, and any static web server will do.

## Run the tests

```sh
npx playwright install chromium   # once
npm run test:unit
npm run test:browser
npm run deals:check               # solves every deal again and compares the deal list (a few minutes)
```

After changing any file in `public/`, run `npm run sw` and commit `public/sw.js`.
How the project works, and its decisions, are in `CLAUDE.md`.
