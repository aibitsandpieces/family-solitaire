// Helpers for the browser tests. Tests reach positions by writing a saved game into localStorage
// before the page loads, and read the game from data attributes (see CLAUDE.md, "Test hooks").
import { expect } from "@playwright/test";
import { Game, TURN } from "../../public/js/rules.js";
import { dealPosition, solve } from "../../public/js/solver.js";
import { seededRandom } from "../../public/js/random.js";

export const GAME_KEY = "family-solitaire:game";
export const PREFS_KEY = "family-solitaire:prefs";
export const STATS_KEY = "family-solitaire:stats";
export const SCORE_KEY = "family-solitaire:score"; // (Phase 2: XP and the scores)

// Deal 6 is the first deal of the shipped list; its solver line wins in 47 moves.
export const DEAL6_LINE = solve(dealPosition(6)).line;

export function record(deal, moves = [], extra = {}) {
  return { version: 1, id: extra.id ?? "1234abcd", deal, moves, undos: 0, hints: 0, result: null, ...extra };
}

// Moves for deal n that end in "No more moves" (seeded play that turns whenever it can't play).
export function losingMoves(n, seed = 1) {
  for (let s = seed; s < seed + 500; s += 1) {
    const random = seededRandom(s);
    const g = Game.fromDeal(n);
    for (let step = 0; step < 60 && g.status === "playing"; step += 1) {
      const options = g.playableSlots();
      g.apply(options.length > 0 && random() < 0.7 ? options[Math.floor(random() * options.length)] : g.stockLeft > 0 ? TURN : options[0]);
    }
    if (g.status === "lost") return g.moves;
  }
  throw new Error("no losing line found");
}

// Opens the game with the given localStorage (key -> value, objects are written as JSON). site is the
// address of another server (the offline tests run their own); by default the tests' own.
export async function openWith(page, items = {}, site = null) {
  await page.goto(site ? `${site}licences.html` : "licences.html");
  await page.evaluate((all) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(all)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
  }, items);
  await page.goto(site ?? "./");
  await expect(page.locator("#head-title")).not.toHaveText("");
  await page.evaluate(() => document.fonts.ready);
}

export const slot = (page, s) => page.locator(`#table .slot[data-slot="${s}"]`);
export const table = (page) => page.locator("#table");

export async function move(page, m) {
  if (m === TURN) await page.locator("#stock").click();
  else await slot(page, m).click();
}

export async function playMoves(page, moves) {
  for (const m of moves) {
    const before = Number(await table(page).getAttribute("data-moves"));
    await move(page, m);
    await expect(table(page)).toHaveAttribute("data-moves", String(before + 1));
  }
}

export async function startFresh(page) {
  await openWith(page, {});
  await page.locator("#play").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
}

export const savedGame = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), GAME_KEY);
export const savedStats = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STATS_KEY);
export const savedScores = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SCORE_KEY);

// Phase 3: the buttons are always in the panel at the bottom (no tab, no bar to open). openTools only
// lets any running animation finish, so the boxes the tests read are the still ones.
export async function openTools(page) {
  await settled(page);
}

export const settled = (page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));

export async function tool(page, id) {
  await page.locator(`#${id}`).click();
}

// (Phase 4) the numbers the game screen's info line showed are on Statistics' "This deal" rows: from the
// game screen this opens Statistics by the start screen, reads them and goes back to the game.
export async function dealRows(page) {
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await page.locator("#back").click();
  await page.locator("#open-stats").click();
  const rows = await page.locator("#stats-deal-rows .stats-row").evaluateAll((list) => Object.fromEntries(list.map((r) => [r.dataset.row, r.querySelector("dd").textContent])));
  await page.locator("#back").click();
  await page.locator("#play").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  return rows;
}
