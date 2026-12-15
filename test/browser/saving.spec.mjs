// Criteria 4 and 5: a game reloaded mid-way is exactly as it was (every card, the waste, the stock,
// the counts); a corrupt save gives a fresh start; leaving for the start screen keeps the game;
// statistics are right for scripted games and never count a game twice on reload.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { Game } from "../../public/js/rules.js";
import { scoreOf } from "../../public/js/score.js";
import { DEAL6_LINE, GAME_KEY, dealRows, losingMoves, move, openWith, playMoves, record, savedGame, savedScores, savedStats, slot, startFresh, table, tool } from "./helpers.mjs";

const V1 = JSON.parse(readFileSync(new URL("../fixtures/game-v1.json", import.meta.url), "utf8"));

async function snapshot(page) {
  return page.evaluate(() => ({
    table: { ...document.getElementById("table").dataset },
    slots: [...document.querySelectorAll("#table .slot")].map((s) => `${s.dataset.face}:${s.dataset.card ?? ""}`),
    stock: document.getElementById("stock").dataset.left,
    waste: document.getElementById("waste").dataset.card,
    screen: document.body.dataset.screen,
  }));
}

test("C4 saving: a game reloaded mid-way is exactly as it was, undo and hint counts included", async ({ page }) => {
  await startFresh(page);
  await playMoves(page, DEAL6_LINE.slice(0, 9));
  await tool(page, "undo");
  await playMoves(page, [DEAL6_LINE[8]]);
  await tool(page, "hint-button");
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking");
  const before = await snapshot(page);
  expect(before.table.undos).toBe("1");
  expect(before.table.hints).toBe("1");
  // (Phase 4, agreed: the info line went; its numbers are on Statistics' "This deal" rows)
  const rows = await dealRows(page);
  expect(rows).toEqual({ deal: "6", moves: "9", undos: "1", hints: "1" });
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  expect(await snapshot(page)).toEqual(before);
  expect(await dealRows(page)).toEqual(rows);
});

test("C4 saving: the committed version 1 save loads as it was saved", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: V1 });
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  await expect(table(page)).toHaveAttribute("data-moves", String(V1.moves.length));
  expect(await dealRows(page)).toEqual({ deal: "6", moves: String(V1.moves.length), undos: "2", hints: "1" }); // (Phase 4, agreed)
  expect(await savedGame(page)).toEqual(V1);
});

test("C4 saving: a corrupt or unknown save is thrown away and a fresh start is shown", async ({ page }) => {
  for (const bad of ["{oops", JSON.stringify({ ...V1, version: 9 }), JSON.stringify({ ...V1, moves: [0] }), JSON.stringify({ ...V1, extra: true })]) {
    await openWith(page, { [GAME_KEY]: bad });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    await expect(page.locator("#play")).toHaveText("Play");
    expect(await page.evaluate((k) => localStorage.getItem(k), GAME_KEY)).toBeNull();
  }
});

test("C4 saving: the back arrow keeps the game; the start screen then says Continue and goes back to it", async ({ page }) => {
  await startFresh(page);
  await playMoves(page, [20, 27]);
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await expect(page.locator("#play")).toHaveText("Continue");
  await page.locator("#play").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(table(page)).toHaveAttribute("data-moves", "2");
});

test("C4 saving: a finished game reloads on its finished screen with the final table", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expect(page.locator("#status")).toHaveText(`You won. All 28 cards cleared in ${DEAL6_LINE.length} moves. Score for this deal: 13,900.`); // (Phase 5, agreed edit: the new scoring)
});

async function statsRows(page) {
  await page.locator("#back").click();
  await page.locator("#open-stats").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "stats");
  return page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#stats-rows .stats-row")].map((r) => [r.dataset.row, r.querySelector("dd").textContent])));
}

test("C5 statistics: scripted games (a clean win, a win with a hint, a win with an undo, a loss, and two deals left by New game) are counted right, and a reload never counts one twice", async ({ page }) => {
  await openWith(page, {});
  await page.locator("#open-stats").click();
  await expect(page.locator("#stats-none")).toHaveText("No games yet.");
  const winFrom = async (id, extra) => {
    await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [GAME_KEY, record(6, DEAL6_LINE.slice(0, -1), { id, ...extra })]);
    await page.reload();
    await move(page, DEAL6_LINE.at(-1));
    await expect(table(page)).toHaveAttribute("data-state", "won");
    await page.reload();
  };
  await winFrom("00000001", {}); // clean
  await winFrom("00000002", { hints: 1 }); // with a hint
  await winFrom("00000003", { undos: 1 }); // with an undo
  // a loss
  const losing = losingMoves(139);
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [GAME_KEY, record(139, losing.slice(0, -1), { id: "00000004" })]);
  await page.reload();
  await move(page, losing.at(-1));
  await expect(table(page)).toHaveAttribute("data-state", "lost");
  await page.reload();
  await page.reload();
  // (Phase 3: Give up went) two deals left by New game mid-game, and one with no moves (not counted)
  await page.locator("#finished-new-game").click();
  await playMoves(page, ["s"]);
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  await playMoves(page, ["s"]);
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  await tool(page, "new-game"); // no move made: a new deal at once, nothing counted
  const rows = await statsRows(page);
  // (Phase 2: the score's rows too: three wins of 1,010, the loss's score, and two deals left after one turn, 0)
  const lossScore = scoreOf(Game.fromDeal(139, losing));
  const xp = 3 * 13900 + lossScore; // (Phase 5, agreed edit: the new scoring; the old scale's rows no longer shown)
  const n = (v) => v.toLocaleString("en-GB");
  expect(rows).toEqual({ played: "6", won: "3", lost: "3", percent: "50%", fewest: String(DEAL6_LINE.length), clean: "1", xp: n(xp) }); // (Phase 5, agreed edit: best and average are on the new scale, in the Scores group)
  await expect(page.locator("#stats-note")).toHaveText("A game left with New game counts as lost.");
  await page.reload();
  expect((await savedStats(page)).free).toEqual({ played: 6, won: 3, lost: 3, fewestMoves: DEAL6_LINE.length, wonClean: 1 });
  // (Phase 2 fix round: XP and the scores in their own store)
  const scores = await savedScores(page);
  expect(scores).toMatchObject({ version: 1, xp, free: { bestScore: null, scoreTotal: 0, scored: 0 } }); // (Phase 5, agreed edit: only the XP grows in this store now)
  // (re-check R2: the last games counted, oldest first; six games, six ids)
  expect(scores.counted).toHaveLength(6);
  expect(new Set(scores.counted).size).toBe(6);
  expect(scores.counted.at(-1)).toBe((await savedStats(page)).lastCounted);
});

test("C5 statistics: a game that ended just before the page closed (saved as finished, not yet counted) is counted once on the next start", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, [20], { id: "00000009", result: "gave-up" }) });
  expect((await savedStats(page)).free.played).toBe(1);
  await page.reload();
  await page.reload();
  expect((await savedStats(page)).free).toEqual({ played: 1, won: 0, lost: 1, fewestMoves: null, wonClean: 0 });
  expect(await savedScores(page)).toEqual({ version: 1, xp: 100, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: ["00000009"] }); // (Phase 5, agreed edit: the new scoring; only the XP grows)
  expect((await savedStats(page)).lastCounted).toBe("00000009");
  await expect(slot(page, 20)).toHaveAttribute("data-face", "gone");
});
