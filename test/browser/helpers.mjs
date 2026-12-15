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

// Phase 2: the game's buttons live in the tools bar, which slides up from a tab at the bottom. This
// opens the bar when it is closed, then presses the button.
export async function openTools(page) {
  if ((await page.locator("#tools").getAttribute("data-open")) !== "true") await page.locator("#tools-tab").click();
  await expect(page.locator("#tools")).toHaveAttribute("data-open", "true");
  await settled(page);
}

// Waits until every running animation (the bar's slide, a card's move) has finished.
export const settled = (page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));

export async function tool(page, id) {
  await openTools(page);
  await page.locator(`#${id}`).click();
}
