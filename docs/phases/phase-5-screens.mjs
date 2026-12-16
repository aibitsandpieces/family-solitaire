// Takes the Phase 5 screenshots at 412x915 (the owner's Pixel held upright) and 360x640, as JPEG at one pixel per CSS
// pixel (after the Phase 5 fresh review: small files; the earlier PNGs stay in history)
// and 360x640: the start screen, the Levels screen (one level finished), a level game with a picture
// back, the level-complete screen with a frame of its fireworks, the week's level-complete screen,
// Settings with locked and unlocked backs and tables, Statistics, the Walnut wood table, and a sheet of
// all 16 backs on 32x48 face-down cards and in the stock's fan, as the game draws them.
// Run with a local server: node docs/phases/phase-5-screens.mjs http://127.0.0.1:8080/
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { Game } from "../../public/js/rules.js";
import { dealPosition, solve } from "../../public/js/solver.js";
import { scoreOf } from "../../public/js/score.js";
import { BACKS, boardDeal, emptyLevels, tickBoard } from "../../public/js/levels.js";
import { newLevelRecord } from "../../public/js/storage.js";

const url = process.argv[2] ?? "http://127.0.0.1:8080/";
const out = new URL("./phase-5-screens/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const WEDNESDAY = new Date("2027-01-06T12:00:00Z"); // week 3, 5 days left
const WEEK = 3;
const line = (level, board) => solve(dealPosition(boardDeal(WEEK, level, board))).line;
const score = (level, board) => scoreOf(Game.fromDeal(boardDeal(WEEK, level, board), line(level, board)));
function progress(wins, extra = {}) {
  let s = emptyLevels(WEEK);
  for (const [level, board] of wins) s = tickBoard(s, WEEK, level, board, score(level, board)).store;
  return { ...s, ...extra };
}
const browser = await chromium.launch();
const DPR = () => 1; // (after the Phase 5 fresh review: small files, JPEG at one pixel per CSS pixel)

async function open(size, items) {
  const [width, height] = size;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: DPR(width), serviceWorkers: "block" });
  await page.clock.setFixedTime(WEDNESDAY);
  await page.goto(`${url}licences.html`);
  await page.evaluate((all) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v));
  }, items);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const shot = (page, size, name) => page.screenshot({ path: `${out}${size[0]}x${size[1]}-${name}.jpg`, type: "jpeg", quality: 80 });
const levelGame = (level, board, moves) => ({ ...newLevelRecord(WEEK, level, board, "5c5c5c5c"), moves });
const someBacks = { "family-solitaire:levels": progress([[1, 1], [1, 2], [1, 3], [2, 1]], { backs: 2, levels: 6, weeks: 1 }) };

for (const size of [[412, 915], [360, 640]]) {
  // the start screen and the Levels screen, level 1 finished and level 2 begun
  let page = await open(size, someBacks);
  await shot(page, size, "0-start");
  await page.locator("#open-levels").click();
  await page.waitForTimeout(200);
  await shot(page, size, "1-levels");
  // a level game with the Valley back, a few moves in
  await page.close();
  page = await open(size, { ...someBacks, "family-solitaire:style": { version: 1, theme: "mountain", back: "mountain-2", table: "green" }, "family-solitaire:level-game": levelGame(2, 2, line(2, 2).slice(0, 6)) });
  await page.locator("#open-levels").click();
  await page.locator('.level-row[data-level="2"] .board-button[data-board="2"]').click();
  await page.waitForTimeout(400);
  await shot(page, size, "2-level-game");
  await page.close();
  // the level-complete screen, with a frame of its fireworks (the level's show, 0.7 s in)
  page = await open(size, { "family-solitaire:levels": progress([[1, 1], [1, 2]]), "family-solitaire:level-game": levelGame(1, 3, line(1, 3).slice(0, -1)) });
  await page.evaluate(() => sessionStorage.setItem("family-solitaire:level-screen", "1"));
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  const last = line(1, 3).at(-1);
  await (last === "s" ? page.locator("#stock") : page.locator(`#table .slot[data-slot="${last}"]`)).click();
  await page.waitForSelector('body[data-screen="level-done"]');
  await page.waitForTimeout(700);
  await shot(page, size, "3-level-done-fireworks");
  await page.waitForTimeout(2500);
  await shot(page, size, "4-level-done");
  await page.close();
  // the week's level-complete screen (a new table)
  page = await open(size, { "family-solitaire:levels": progress([[1, 1], [1, 2], [1, 3], [2, 1], [2, 2], [2, 3], [3, 1], [3, 2], [3, 3], [4, 1], [4, 2]]), "family-solitaire:level-game": levelGame(4, 3, line(4, 3).slice(0, -1)) });
  await page.evaluate(() => sessionStorage.setItem("family-solitaire:level-screen", "1"));
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  const fourth = line(4, 3).at(-1);
  await (fourth === "s" ? page.locator("#stock") : page.locator(`#table .slot[data-slot="${fourth}"]`)).click();
  await page.waitForSelector('body[data-screen="level-done"]');
  await page.waitForTimeout(1500);
  await shot(page, size, "5-week-done-fireworks");
  await page.close();
  // Settings: backs of levels 1 and 2 unlocked, 3 and 4 locked; Deep blue unlocked, the rest locked
  page = await open(size, { ...someBacks, "family-solitaire:style": { version: 1, theme: "mountain", back: "mountain-2", table: "blue" } });
  await page.locator("#open-settings").click();
  await page.locator("#theme-choice").scrollIntoViewIfNeeded();
  await shot(page, size, "6-settings-theme");
  await page.locator("#back-choice").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await shot(page, size, "7-settings-backs");
  await page.locator("#table-choice").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await shot(page, size, "8-settings-tables");
  await page.close();
  // Statistics after some games, and the Walnut wood table with a picture back in another theme
  page = await open(size, { ...someBacks, "family-solitaire:scoring": { version: 1, best: 41200, total: 132400, scored: 6, streak: 14, bands: [4, 1, 0], lastFree: "00000006", lastLevel: "00000005" } });
  await page.locator("#open-stats").click();
  await page.locator("#stats-scores-group").scrollIntoViewIfNeeded();
  await shot(page, size, "9-statistics");
  await page.close();
  page = await open(size, { "family-solitaire:levels": { ...progress([]), backs: 4, levels: 20, weeks: 5 }, "family-solitaire:style": { version: 1, theme: "garden", back: "garden-4", table: "walnut" }, "family-solitaire:game": { version: 2, id: "0000aaaa", deal: 6, moves: [], undos: 0, hints: 0, result: null, fromList: true } });
  await page.waitForTimeout(400);
  await shot(page, size, "10-walnut-orchard");
  await page.close();
}

// the 17 backs (our blue one first) on 32x48 face-down cards and in the stock's fan, at 360x640 (the
// cards at their smallest), each cut from the game's own drawing and put together on one sheet
const sheet = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1, serviceWorkers: "block" });
await sheet.clock.setFixedTime(WEDNESDAY);
const crops = [];
for (const back of BACKS) {
  await sheet.goto(`${url}licences.html`);
  await sheet.evaluate((b) => {
    localStorage.clear();
    localStorage.setItem("family-solitaire:levels", JSON.stringify({ version: 1, week: null, boards: Array(12).fill(false), scores: Array(12).fill(null), backs: 4, weeks: 0, levels: 4, games: { played: 0, won: 0, lost: 0, fewestMoves: null, wonClean: 0 }, counted: [], bestTotal: null, reached: 0 }));
    localStorage.setItem("family-solitaire:style", JSON.stringify({ version: 1, theme: "mountain", back: b, table: "green" }));
    localStorage.setItem("family-solitaire:game", JSON.stringify({ version: 2, id: "0000aaaa", deal: 6, moves: [], undos: 0, hints: 0, result: null, fromList: true }));
  }, back);
  await sheet.goto(url);
  await sheet.waitForTimeout(300);
  const top = await sheet.locator('#table .slot[data-slot="9"]').boundingBox();
  const band = await sheet.locator(".band").boundingBox();
  const png = await sheet.screenshot({ clip: { x: 0, y: top.y - 4, width: 360, height: band.y + band.height - top.y + 8 } });
  crops.push([back, png.toString("base64")]);
}
await sheet.goto("about:blank"); // (off the game's site, so its policy does not apply to this sheet)
await sheet.setContent(`<body style="margin:0;padding:8px;background:#17431f;color:#fff;font:12px sans-serif;display:grid;grid-template-columns:repeat(3,360px);gap:8px">${crops.map(([b, d]) => `<figure style="margin:0"><img style="width:360px;display:block" src="data:image/png;base64,${d}"><figcaption>${b}</figcaption></figure>`).join("")}</body>`);
await sheet.setViewportSize({ width: 3 * 360 + 32, height: 640 });
await sheet.waitForTimeout(300);
await sheet.screenshot({ path: `${out}360x640-backs-sheet.jpg`, type: "jpeg", quality: 85, fullPage: true });
await browser.close();
console.log(`wrote the screenshots and a sheet of ${crops.length} backs to ${out}`);
