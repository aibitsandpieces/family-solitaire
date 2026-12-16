// Takes the Phase 6 screenshots at 412x915 (the owner's Pixel held upright) and 360x640, as JPEG at one
// pixel per CSS pixel: the Levels screen with the level boards (one locked with its note, one open), a level
// game's header (Level over Board), the level board in play with the level's back, the peak line, the
// level-complete screen with "Use this card back", and the header at 320 wide beside 9,999,999 XP.
// Starts its own server on port 4199: node docs/phases/phase-6-screens.mjs
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { startServer } from "../../scripts/serve.mjs";
import { dealPosition, solve } from "../../public/js/solver.js";
import { PEAK_TOPS } from "../../public/js/score.js";
import { boardDeal, emptyLevels, tickBoard } from "../../public/js/levels.js";
import { newLevelRecord } from "../../public/js/storage.js";

const out = new URL("./phase-6-screens/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const { server, url } = await startServer({ port: 4199 });
const WEDNESDAY = new Date("2027-01-06T12:00:00Z"); // week 3, 5 days left
const WEEK = 3;
const line = (level, board) => solve(dealPosition(boardDeal(WEEK, level, board))).line;
function progress(wins, extra = {}) {
  let s = emptyLevels(WEEK);
  for (const [level, board, score] of wins) s = tickBoard(s, WEEK, level, board, score ?? 20_000).store;
  return { ...s, ...extra };
}
const browser = await chromium.launch();

async function open(size, items, mark = false) {
  const [width, height] = size;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, serviceWorkers: "block" });
  await page.clock.setFixedTime(WEDNESDAY);
  await page.goto(`${url}licences.html`);
  await page.evaluate(([all, m]) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v));
    if (m) sessionStorage.setItem("family-solitaire:level-screen", "1");
  }, [items, mark]);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const shot = (page, size, name) => page.screenshot({ path: `${out}${size[0]}x${size[1]}-${name}.jpg`, type: "jpeg", quality: 80 });
const levelGame = (level, board, moves) => ({ ...newLevelRecord(WEEK, level, board, "6c6c6c6c"), moves });
const settle = (page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));

for (const size of [[412, 915], [360, 640]]) {
  // the Levels screen: level 1 finished, level 2 with its three boards won (its level board open), level 3 locked
  let page = await open(size, { "family-solitaire:levels-2": progress([[1, 1], [1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3]]) });
  await page.locator("#open-levels").click();
  await shot(page, size, "levels");
  await page.close();
  // the Levels screen early in the week: level 1's level board locked, with its note
  page = await open(size, { "family-solitaire:levels-2": progress([[1, 1]]) });
  await page.locator("#open-levels").click();
  await shot(page, size, "levels-locked");
  await page.close();
  // a level game on board 2: Level over Board in the header
  const l12 = line(1, 2);
  page = await open(size, { "family-solitaire:levels-2": progress([[1, 1, 21_400]]), "family-solitaire:level-game-2": levelGame(1, 2, l12.slice(0, 12)) }, true);
  await settle(page);
  await shot(page, size, "level-header");
  // the peak line, as the first peak's top card is played
  await page.close();
  const i = l12.findIndex((m) => PEAK_TOPS.includes(m));
  page = await open(size, { "family-solitaire:levels-2": progress([[1, 1, 21_400]]), "family-solitaire:level-game-2": levelGame(1, 2, l12.slice(0, i)) }, true);
  await page.locator(`#table .slot[data-slot="${l12[i]}"]`).click();
  await page.waitForTimeout(450); // the card has landed; the line shows for 1.5 s
  await shot(page, size, "peak-line");
  await page.close();
  // the third board won: the level board is open
  const l13 = line(1, 3);
  page = await open(size, { "family-solitaire:levels-2": progress([[1, 1, 21_400], [1, 2, 18_200]]), "family-solitaire:level-game-2": levelGame(1, 3, l13.slice(0, -1)) }, true);
  await page.locator(`#table .slot[data-slot="${l13.at(-1)}"], #stock`).first().waitFor();
  await page.evaluate((m) => (m === "s" ? document.getElementById("stock") : document.querySelector(`#table .slot[data-slot="${m}"]`)).click(), l13.at(-1));
  await page.waitForTimeout(1800);
  await shot(page, size, "level-board-open");
  // the level board in play, with the level's back
  await page.locator("#play-level-board").click();
  await settle(page);
  await shot(page, size, "level-board-game");
  await page.close();
  // the level-complete screen with "Use this card back"
  const l14 = line(1, 4);
  page = await open(size, { "family-solitaire:levels-2": progress([[1, 1, 21_400], [1, 2, 18_200], [1, 3, 19_900]]), "family-solitaire:level-game-2": levelGame(1, 4, l14.slice(0, -1)) }, true);
  await page.evaluate((m) => (m === "s" ? document.getElementById("stock") : document.querySelector(`#table .slot[data-slot="${m}"]`)).click(), l14.at(-1));
  await page.locator("body[data-screen=level-done]").waitFor();
  await page.waitForTimeout(2800);
  await shot(page, size, "level-done");
  await page.close();
}
// the header at 320 wide beside 9,999,999 XP
const narrow = [320, 568];
const page = await open(narrow, {
  "family-solitaire:score": { version: 1, xp: 9_999_999, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: [] },
  "family-solitaire:levels-2": progress([[1, 1, 84_900], [1, 2, 84_900]]),
  "family-solitaire:level-game-2": levelGame(1, 3, line(1, 3).slice(0, -1)),
}, true);
await settle(page);
await shot(page, narrow, "header-widest");
await browser.close();
server.close();
console.log(`screens written to ${out}`);
