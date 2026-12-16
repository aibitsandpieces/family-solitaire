// Phase 6 (Version 6): the level board, the level total on boards 1 to 3, the peak line, one tap for a
// back, a table or a deck, and the smoother cards, in the browser. Rules agreed at the clarify gate
// (docs/phases/phase-6-clarify.md, questions 1 to 30 and the owner's correction). Tests set the date with
// Playwright's clock and a fixed time zone, write saved games into localStorage before loading
// (CLAUDE.md, "Test hooks"), and use the same words as the screen.
import { test, expect } from "@playwright/test";
import { Game, TURN } from "../../public/js/rules.js";
import { dealPosition, solve } from "../../public/js/solver.js";
import { PEAK_TOPS, SCORE, scoreOf } from "../../public/js/score.js";
import { BACKS, TABLES, addLevelGame, backFile, boardDeal, emptyLevels, tickBoard } from "../../public/js/levels.js";
import { MOTION } from "../../public/js/motion.js";
import { newLevelRecord } from "../../public/js/storage.js";
import { GAME, HEADER, LEVELS, LEVEL_DONE, STATS, fill } from "../../public/js/words.js";
import { DEAL6_LINE, GAME_KEY, SCORE_KEY, move, openWith, record, slot, table } from "./helpers.mjs";

const LEVELS_KEY = "family-solitaire:levels-2";
const LEVEL_GAME_KEY = "family-solitaire:level-game-2";
const LEVELS_V5_KEY = "family-solitaire:levels";
const LEVEL_GAME_V5_KEY = "family-solitaire:level-game";
const STYLE_KEY = "family-solitaire:style";
const LOOK_KEY = "family-solitaire:look";
const n = (x) => x.toLocaleString("en-GB");

test.use({ timezoneId: "Europe/London" });

// Wednesday 6 January 2027, midday in the UK: week 3
const WEDNESDAY = "2027-01-06T12:00:00Z";
const WEEK = 3;
const lineFor = (week, level, board) => solve(dealPosition(boardDeal(week, level, board))).line;
const scoreAt = (deal, moves) => scoreOf(Game.fromDeal(deal, moves));
const scoreFor = (week, level, board) => scoreAt(boardDeal(week, level, board), lineFor(week, level, board));
const levelRecord = (week, level, board, moves = [], extra = {}) => ({ ...newLevelRecord(week, level, board, extra.id ?? "6eed0001"), moves, ...extra });
function progress(week, wins, extra = {}) {
  let s = emptyLevels(week);
  for (const [level, board, score] of wins) s = tickBoard(s, week, level, board, score ?? scoreFor(week, level, board)).store;
  return { ...s, ...extra };
}
const read = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
const readJson = async (page, key) => JSON.parse(await read(page, key));
const at = (page, iso) => page.clock.setFixedTime(new Date(iso));
const boardButton = (page, level, board) => page.locator(`.level-row[data-level="${level}"] .board-button[data-board="${board}"]`);

async function openLevels(page) {
  // (a level game's back arrow goes to the Levels screen, free play's to the start screen)
  if (!["start", "levels"].includes(await page.locator("body").getAttribute("data-screen"))) await page.locator("#back").click();
  if ((await page.locator("body").getAttribute("data-screen")) === "start") await page.locator("#open-levels").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
}

// Opens a board from the Levels screen with its game saved with the moves given (not played yet).
async function openBoardAt(page, week, level, board, moves, id = `6eed${level}${board}${String(week % 100).padStart(2, "0")}`) {
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVEL_GAME_KEY, levelRecord(week, level, board, moves, { id })]);
  await page.evaluate(() => sessionStorage.removeItem("family-solitaire:level-screen"));
  await page.reload();
  await openLevels(page);
  await boardButton(page, level, board).click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(table(page)).toHaveAttribute("data-moves", String(moves.length));
}

// ---- The owner's correction: the level total is boards 1 to 3 only ----

test("Owner's correction (Phase 6): the header carries the level total across boards 1 to 3; the level board shows only its own score; the level total on every screen never includes the level board", async ({ page }) => {
  test.setTimeout(120_000);
  await at(page, WEDNESDAY);
  await openWith(page, {});
  const texts = [];
  let total = 0;
  for (const board of [1, 2, 3]) {
    const line = lineFor(WEEK, 1, board);
    const deal = boardDeal(WEEK, 1, board);
    await openBoardAt(page, WEEK, 1, board, line.slice(0, -1));
    const partial = scoreAt(deal, line.slice(0, -1));
    // as the board goes: "Level: n" over "Board: n", the level total so far being the other boards' best plus this one
    await expect(page.locator("#level-score")).toHaveText(fill(HEADER.level, { n: n(total + partial) }));
    await expect(page.locator("#score")).toHaveText(fill(HEADER.board, { n: n(partial) }));
    await expect(page.locator("#level-score")).toHaveAttribute("data-score", String(total + partial));
    await move(page, line.at(-1));
    await expect(table(page)).toHaveAttribute("data-state", "won");
    const s = scoreFor(WEEK, 1, board);
    total += s;
    await expect(page.locator("#level-score")).toHaveText(fill(HEADER.level, { n: n(total) }));
    await expect(page.locator("#score")).toHaveText(fill(HEADER.board, { n: n(s) }));
    if (board < 3) await expect(page.locator("#status")).toContainText(fill(LEVEL_DONE.levelTotal, { n: n(total) }));
    else await expect(page.locator("#status")).toContainText(fill(LEVELS.levelBoardOpen, { name: "Foothills" }));
    texts.push(await page.locator("body").innerText());
  }
  // the level board: its own score only, as free play shows it
  const line4 = lineFor(WEEK, 1, 4);
  const s4 = scoreFor(WEEK, 1, 4);
  await openBoardAt(page, WEEK, 1, 4, line4.slice(0, -1));
  const partial4 = scoreAt(boardDeal(WEEK, 1, 4), line4.slice(0, -1));
  await expect(page.locator("#score")).toHaveText(fill(HEADER.score, { n: n(partial4) }));
  await expect(page.locator("#level-score")).toHaveText("");
  await expect(page.locator("#level-score")).toHaveAttribute("data-score", "");
  await expect(page.locator("#level-score")).toBeHidden();
  texts.push(await page.locator("body").innerText());
  await move(page, line4.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  await expect(page.locator('#done-lines [data-line="level-board-score"]')).toHaveText(fill(LEVEL_DONE.levelBoardScore, { name: "Foothills", n: n(s4) }));
  await expect(page.locator('#done-lines [data-line="level-total"]')).toHaveText(fill(LEVEL_DONE.levelTotal, { n: n(total) }));
  texts.push(await page.locator("body").innerText());
  // the finished level board's own screen says its own score only (a reload with the board's screen open
  // shows it again)
  await page.evaluate(() => sessionStorage.setItem("family-solitaire:level-screen", "1"));
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expect(page.locator("#status")).toContainText(fill(LEVEL_DONE.boardScore, { n: n(s4) }));
  await expect(page.locator("#status")).not.toContainText("Level total");
  await expect(page.locator("#score")).toHaveText(fill(HEADER.score, { n: n(s4) }));
  texts.push(await page.locator("body").innerText());
  // the store: the level board's score is kept with its tick, the best total is boards 1 to 3
  const store = await readJson(page, LEVELS_KEY);
  expect(store.scores.slice(0, 4)).toEqual([1, 2, 3, 4].map((b) => scoreFor(WEEK, 1, b)));
  expect(store.bestTotal).toBe(total);
  expect(store.reached).toBe(total >= 60_000 ? 1 : 0);
  // Statistics: the best level total and this week's total, boards 1 to 3
  await page.locator("#back").click();
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await page.locator("#open-stats").click();
  const rows = await page.locator("#stats-levels-rows .stats-row").evaluateAll((list) => Object.fromEntries(list.map((r) => [r.dataset.row, r.querySelector("dd").textContent])));
  expect(rows["best-total"]).toBe(n(total));
  expect(rows["week-1"]).toBe(n(total));
  texts.push(await page.locator("body").innerText());
  // board 1 played again once the level board is won: the level total as it goes is still boards 1 to 3
  const line1 = lineFor(WEEK, 1, 1);
  const s1 = scoreFor(WEEK, 1, 1);
  await openBoardAt(page, WEEK, 1, 1, line1.slice(0, -1), "6eedaaaa");
  const partial1 = scoreAt(boardDeal(WEEK, 1, 1), line1.slice(0, -1));
  await expect(page.locator("#level-score")).toHaveText(fill(HEADER.level, { n: n(total - s1 + partial1) }));
  await expect(page.locator("#score")).toHaveText(fill(HEADER.board, { n: n(partial1) }));
  texts.push(await page.locator("body").innerText());
  // nowhere is the level board's score added to the level total
  for (const t of texts) expect(t).not.toContain(n(total + s4));
  for (const t of texts) expect(t).not.toContain(n(total + partial4));
});

// ---- Q5, Q6, Q8, Q9: the level board on the Levels screen and in play ----

test("Q8 levels (Phase 6): each level shows its three boards and then its level board, named, with its back as the picture, locked until the three are won", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, {});
  await openLevels(page);
  const names = ["Foothills", "Valley", "Ridge", "Summit"];
  for (const level of [1, 2, 3, 4]) {
    const button = boardButton(page, level, 4);
    await expect(button).toBeDisabled();
    await expect(button.locator(".level-board-words")).toHaveText(fill(LEVELS.levelBoard, { name: names[level - 1] }));
    await expect(button).toHaveAttribute("aria-label", fill(LEVELS.levelBoard, { name: names[level - 1] }));
    await expect(button.locator(".level-board-mini image")).toHaveAttribute("href", backFile(`mountain-${level}`));
  }
  // the open level says how its level board opens; locked levels say nothing more
  await expect(page.locator('.level-row[data-level="1"] .level-board-note')).toHaveText(fill(LEVELS.levelBoardLocked, { name: "Foothills" }));
  for (const level of [2, 3, 4]) await expect(page.locator(`.level-row[data-level="${level}"] .level-board-note`)).toHaveCount(0);
  // two boards won: still locked
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, progress(WEEK, [[1, 1], [1, 2]])]);
  await page.reload();
  await openLevels(page);
  await expect(boardButton(page, 1, 4)).toBeDisabled();
  await expect(boardButton(page, 1, 3)).toHaveClass(/primary/);
  // three won: open, the next to play, the note gone, the level still open (not finished)
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, progress(WEEK, [[1, 1], [1, 2], [1, 3]])]);
  await page.reload();
  await openLevels(page);
  await expect(boardButton(page, 1, 4)).toBeEnabled();
  await expect(boardButton(page, 1, 4)).toHaveClass(/primary/);
  await expect(page.locator('.level-row[data-level="1"] .level-board-note')).toHaveCount(0);
  await expect(page.locator('.level-row[data-level="1"]')).toHaveAttribute("data-state", "open");
  await expect(page.locator('.level-row[data-level="2"]')).toHaveAttribute("data-state", "locked");
  // its picture: the back unlocked at once with the three boards
  await expect(page.locator('.level-row[data-level="1"] .level-picture')).toHaveAttribute("data-unlocked", "true");
  // the level board won: finished, and level 2 open
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4]])]);
  await page.reload();
  await openLevels(page);
  await expect(boardButton(page, 1, 4)).toHaveAttribute("data-won", "true");
  await expect(boardButton(page, 1, 4)).toHaveAttribute("aria-label", fill(LEVELS.levelBoardWon, { name: "Foothills" }));
  await expect(page.locator('.level-row[data-level="1"]')).toHaveAttribute("data-state", "finished");
  await expect(page.locator('.level-row[data-level="2"]')).toHaveAttribute("data-state", "open");
});

test("Q5, Q6, Q9 level board (Phase 6): the third win unlocks the back and offers the level board; it is played with the level's back, for that board only, unless a picture back was chosen; the saved choice never changes", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2]]) });
  const line = lineFor(WEEK, 1, 3);
  await openBoardAt(page, WEEK, 1, 3, line.slice(0, -1));
  await move(page, line.at(-1));
  await expect(table(page)).toHaveAttribute("data-state", "won");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-board-open");
  await expect(page.locator("#play-level-board")).toHaveText(fill(LEVELS.levelBoard, { name: "Foothills" }));
  await expect(page.locator("#play-level-board")).toHaveAttribute("aria-label", fill(LEVELS.playLevelBoard, { name: "Foothills" }));
  await expect(page.locator("#fireworks")).toHaveAttribute("data-kind", "board");
  expect((await readJson(page, LEVELS_KEY)).backs).toBe(1);
  expect(await page.locator("body").getAttribute("data-screen")).toBe("finished"); // no level-complete screen yet
  await page.locator("#play-level-board").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 1, 4)));
  await expect(page.locator("#head-title")).toHaveText(fill(LEVELS.levelBoardTitle, { n: 1, name: "Foothills" }));
  // the level's back, for this board only
  await expect(page.locator("body")).toHaveAttribute("data-back", "mountain-1");
  await expect(page.locator('#table .slot[data-face="down"] image').first()).toHaveAttribute("href", backFile("mountain-1"));
  expect(await read(page, STYLE_KEY)).toBeNull();
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-back", "blue");
  await boardButton(page, 1, 1).click();
  await expect(page.locator("body")).toHaveAttribute("data-back", "blue");
  // a picture back chosen by the player is kept on the level board too
  const style = JSON.stringify({ version: 1, theme: "mountain", back: "mountain-1", table: "green" });
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [STYLE_KEY, style]);
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, { ...progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3]]) }]);
  await page.reload();
  await openLevels(page);
  await boardButton(page, 2, 4).click();
  await expect(page.locator("#head-title")).toHaveText(fill(LEVELS.levelBoardTitle, { n: 2, name: "Valley" }));
  await expect(page.locator("body")).toHaveAttribute("data-back", "mountain-1");
  expect(await read(page, STYLE_KEY)).toBe(style);
});

// ---- Q2, Q3, Q4, Q30: Version 5's progress this week ----

// Version 5's levels store: 12 ticks and scores (three boards a level), no level boards.
// (wins name Version 6's boards, level boards included, which are then left out)
function version5Store(week, wins, extra = {}) {
  const v6 = progress(week, wins);
  const keep = (list) => list.filter((_, i) => i % 4 !== 3);
  const { backWeeks, ...rest } = v6;
  return { ...rest, boards: keep(v6.boards), scores: keep(v6.scores), ...extra };
}

test("Q2, Q3, Q4, Q30 carry-over (Phase 6): Version 5's progress and level game this week go on; a level Version 5 finished shows as Finished; Version 5's keys are never written", async ({ page }) => {
  await at(page, WEDNESDAY);
  const v5 = version5Store(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4], [2, 1]]);
  expect(v5.boards).toEqual([true, true, true, true, ...Array(8).fill(false)]);
  expect(v5.levels).toBe(1);
  const v5Game = levelRecord(WEEK, 2, 2, [TURN], { id: "5a5a5a5a" });
  const xp = { version: 1, xp: 12_345, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: [] };
  await openWith(page, { [LEVELS_V5_KEY]: v5, [LEVEL_GAME_V5_KEY]: v5Game, [SCORE_KEY]: xp });
  const before = { levels: await read(page, LEVELS_V5_KEY), game: await read(page, LEVEL_GAME_V5_KEY) };
  await openLevels(page);
  // level 1, finished under Version 5: shown as every finished level, its level board won, nothing more said
  await expect(page.locator('.level-row[data-level="1"]')).toHaveAttribute("data-state", "finished");
  await expect(page.locator('.level-row[data-level="1"] .level-status')).toHaveText(LEVELS.finished);
  await expect(page.locator('.level-row[data-level="1"] .level-board-note')).toHaveCount(0);
  for (const b of [1, 2, 3, 4]) await expect(boardButton(page, 1, b)).toHaveAttribute("data-won", "true");
  // level 2: its first board won, its second in progress
  await expect(page.locator('.level-row[data-level="2"]')).toHaveAttribute("data-state", "open");
  await expect(boardButton(page, 2, 1)).toHaveAttribute("data-won", "true");
  await expect(boardButton(page, 2, 2)).toHaveAttribute("data-playing", "true");
  // reading wrote nothing
  expect(await read(page, LEVELS_KEY)).toBeNull();
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull();
  await boardButton(page, 2, 2).click();
  await expect(table(page)).toHaveAttribute("data-moves", "1");
  await page.locator("#stock").click();
  await expect(table(page)).toHaveAttribute("data-moves", "2");
  // the game goes on in the new key; Version 5's keys are as they were, byte for byte
  expect((await readJson(page, LEVEL_GAME_KEY)).moves).toEqual([TURN, TURN]);
  expect(await read(page, LEVELS_V5_KEY)).toBe(before.levels);
  expect(await read(page, LEVEL_GAME_V5_KEY)).toBe(before.game);
  // no reward was paid again
  expect((await readJson(page, SCORE_KEY)).xp).toBe(12_345);
  // a reload reads the new key from now on
  await page.reload();
  await openLevels(page);
  await expect(boardButton(page, 2, 2)).toHaveAttribute("data-playing", "true");
  await boardButton(page, 2, 2).click();
  await expect(table(page)).toHaveAttribute("data-moves", "2");
});

// ---- Q13, Q15: the peak line ----

// the first move in deal 6's winning line that plays a peak's top card
const PEAK_AT = DEAL6_LINE.findIndex((m) => PEAK_TOPS.includes(m));

test("Q13, Q15 peaks (Phase 6): in free play the bonus is in the header's score at the tap that clears a peak, and the message line says so for 1.5 s, fading over its last 500 ms", async ({ page }) => {
  expect(PEAK_AT).toBeGreaterThan(0);
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, PEAK_AT)) });
  const before = scoreAt(6, DEAL6_LINE.slice(0, PEAK_AT));
  const after = scoreAt(6, DEAL6_LINE.slice(0, PEAK_AT + 1));
  const peaksBefore = PEAK_TOPS.filter((s) => Game.fromDeal(6, DEAL6_LINE.slice(0, PEAK_AT)).isCleared(s)).length;
  const bonus = SCORE.peaks[peaksBefore];
  expect(after - before).toBeGreaterThanOrEqual(bonus);
  const atTap = await page.evaluate((m) => {
    document.querySelector(`#table .slot[data-slot="${m}"]`).click();
    const status = document.getElementById("status");
    const fade = status.getAnimations().map((a) => ({ duration: a.effect.getTiming().duration, keyframes: a.effect.getKeyframes().map((k) => [k.computedOffset, Number(k.opacity)]) }));
    return { score: document.getElementById("score").dataset.score, message: status.dataset.message, text: status.textContent, fade };
  }, DEAL6_LINE[PEAK_AT]);
  expect(atTap.score).toBe(String(after));
  expect(atTap.message).toBe("peak");
  expect(atTap.text).toBe(fill(GAME.peak, { n: n(bonus) }));
  expect(atTap.fade).toHaveLength(1);
  expect(atTap.fade[0].duration).toBe(MOTION.peak);
  expect(atTap.fade[0].keyframes.map(([o, v]) => [Math.round(o * MOTION.peak), v])).toEqual([[0, 1], [MOTION.peak - MOTION.peakFade, 1], [MOTION.peak, 0]]);
  expect(MOTION.peak).toBe(1500);
  expect(MOTION.peakFade).toBe(500);
  // read out once: the message line is a polite live region
  await expect(page.locator("#status")).toHaveAttribute("aria-live", "polite");
  // it never covers a card or a button: it is the message line in the panel
  const inPanel = await page.evaluate(() => document.getElementById("panel").contains(document.getElementById("status")));
  expect(inPanel).toBe(true);
  // and it goes after 1.5 s
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "peak", { timeout: 2500 });
  await expect(page.locator("#status")).toHaveText("");
});

test("Q13, Q15 peaks (Phase 6): in a level game the bonus is in both header numbers at the tap; the line is replaced at once by a later move, a hint or a question", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, {});
  const deal = boardDeal(WEEK, 1, 1);
  const line = lineFor(WEEK, 1, 1);
  const i = line.findIndex((m) => PEAK_TOPS.includes(m));
  expect(i).toBeGreaterThan(0);
  await openBoardAt(page, WEEK, 1, 1, line.slice(0, i));
  const atTap = await page.evaluate((m) => {
    document.querySelector(`#table .slot[data-slot="${m}"]`).click();
    return { board: document.getElementById("score").dataset.score, level: document.getElementById("level-score").dataset.score, message: document.getElementById("status").dataset.message };
  }, line[i]);
  const after = scoreAt(deal, line.slice(0, i + 1));
  expect(atTap).toEqual({ board: String(after), level: String(after), message: "peak" });
  // a later move replaces it at once (the next move here is not a peak's top)
  const next = line[i + 1];
  if (!PEAK_TOPS.includes(next)) {
    await move(page, next);
    expect(await page.locator("#status").getAttribute("data-message")).not.toBe("peak");
  }
  // a hint replaces it at once
  await openBoardAt(page, WEEK, 1, 1, line.slice(0, i));
  await move(page, line[i]);
  await expect(page.locator("#status")).toHaveAttribute("data-message", "peak");
  await page.locator("#hint-button").click();
  expect(await page.locator("#status").getAttribute("data-message")).toMatch(/^hint-/);
  // a question replaces it at once
  await openBoardAt(page, WEEK, 1, 1, line.slice(0, i));
  await move(page, line[i]);
  await expect(page.locator("#status")).toHaveAttribute("data-message", "peak");
  await page.locator("#new-game").click();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "confirm-restart");
  await expect(page.locator("#status")).toHaveText(LEVELS.confirmRestart);
});

test("Q13 peaks (Phase 6): with reduced motion the line appears and goes without fading", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, PEAK_AT)) });
  const atTap = await page.evaluate((m) => {
    document.querySelector(`#table .slot[data-slot="${m}"]`).click();
    const status = document.getElementById("status");
    return { message: status.dataset.message, animations: status.getAnimations().length };
  }, DEAL6_LINE[PEAK_AT]);
  expect(atTap).toEqual({ message: "peak", animations: 0 });
  await page.waitForTimeout(1000);
  await expect(page.locator("#status")).toHaveAttribute("data-message", "peak");
  expect(await page.locator("#status").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "peak", { timeout: 1500 });
});

// ---- Q16, Q17, Q18: one tap ----

test("Q16 one tap (Phase 6): the level-complete screen's Use this card back and Use this table apply and save the choice in one tap", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  const line = lineFor(WEEK, 1, 4);
  await openBoardAt(page, WEEK, 1, 4, line.slice(0, -1));
  await move(page, line.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  await expect(page.locator("#use-back")).toBeVisible();
  await expect(page.locator("#use-back")).toHaveText(LEVEL_DONE.useBack);
  await expect(page.locator("#use-table")).toBeHidden();
  expect(await read(page, STYLE_KEY)).toBeNull();
  await page.locator("#use-back").click();
  expect(await readJson(page, STYLE_KEY)).toEqual({ version: 1, theme: "mountain", back: "mountain-1", table: "green" });
  await expect(page.locator("#use-back")).toHaveText(LEVEL_DONE.usingBack);
  await expect(page.locator("#use-back")).toBeDisabled();
  await expect(page.locator("body")).toHaveAttribute("data-back", "mountain-1");
  // the week finished: a new table
  const all = [];
  for (const level of [1, 2, 3, 4]) for (const b of [1, 2, 3, 4]) if (!(level === 4 && b === 4)) all.push([level, b]);
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, progress(WEEK, all)]);
  const line44 = lineFor(WEEK, 4, 4);
  await openBoardAt(page, WEEK, 4, 4, line44.slice(0, -1));
  await move(page, line44.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  await expect(page.locator("#use-table")).toBeVisible();
  await expect(page.locator("#use-table")).toHaveText(LEVEL_DONE.useTable);
  await expect(page.locator("#use-back")).toHaveText(LEVEL_DONE.useBack);
  await page.locator("#use-table").click();
  expect(await readJson(page, STYLE_KEY)).toEqual({ version: 1, theme: "mountain", back: "mountain-1", table: "blue" });
  await expect(page.locator("html")).toHaveAttribute("data-table", "blue");
  await expect(page.locator("#use-table")).toHaveText(LEVEL_DONE.usingTable);
  await expect(page.locator("#use-table")).toBeDisabled();
  await page.locator("#use-back").click();
  expect(await readJson(page, STYLE_KEY)).toEqual({ version: 1, theme: "mountain", back: "mountain-4", table: "blue" });
});

test("Q17 one tap (Phase 6): Card backs on the Levels screen opens Settings at the card backs; its back arrow returns to the Levels screen", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: { ...progress(WEEK, []), backs: 4, levels: 4 } });
  await openLevels(page);
  await expect(page.locator("#open-backs")).toHaveText(LEVELS.cardBacks);
  await page.locator("#open-backs").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "settings");
  const box = await page.locator("#back-legend").boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeLessThan(200);
  expect(await page.locator("#settings").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.locator(".back-choice", { hasText: "Ridge" }).click();
  expect((await readJson(page, STYLE_KEY)).back).toBe("mountain-3");
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  // from the start screen, Settings still opens at the top and goes back to the start screen
  await page.locator("#back").click();
  await page.locator("#open-settings").click();
  expect(await page.locator("#settings").evaluate((el) => el.scrollTop)).toBe(0);
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
});

test("Q18 one tap (Phase 6): in Settings every unlocked back, every unlocked table and both decks are chosen with one tap each", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: { ...progress(WEEK, []), backs: 4, levels: 20, weeks: 5 } });
  await page.locator("#open-settings").click();
  // (the blue back is chosen already, so it comes last, once another has been chosen)
  for (const back of [...BACKS.slice(1), BACKS[0]]) {
    await page.locator(`label.back-choice:has(input[value="${back}"])`).click();
    expect((await readJson(page, STYLE_KEY)).back, back).toBe(back);
    await expect(page.locator(`input[name="back"][value="${back}"]`)).toBeChecked();
  }
  for (const t of [...TABLES.slice(1), TABLES[0]]) {
    await page.locator(`label:has(input[name="table"][value="${t}"])`).click();
    expect((await readJson(page, STYLE_KEY)).table, t).toBe(t);
    await expect(page.locator("html")).toHaveAttribute("data-table", t);
  }
  for (const deck of ["traditional", "modern"]) {
    await page.locator(`label:has(input[name="deck"][value="${deck}"])`).click();
    expect((await readJson(page, LOOK_KEY)).deck, deck).toBe(deck);
    await expect(page.locator("body")).toHaveAttribute("data-deck", deck);
  }
});

// ---- Q8, Q11: fit ----

test("Q11 fit (Phase 6): the level game's header, Level over Board, fits beside 9,999,999 XP at 320, 360, 390 and 412 wide, never below 13 px", async ({ page }) => {
  const measured = [];
  for (const width of [320, 360, 390, 412]) {
    await page.setViewportSize({ width, height: 800 });
    await at(page, WEDNESDAY);
    // the widest totals a level can show: boards 1 and 2 at the most a board can score
    await openWith(page, {
      [SCORE_KEY]: { version: 1, xp: 9_999_999, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: [] },
      [LEVELS_KEY]: progress(WEEK, [[1, 1, 84_900], [1, 2, 84_900]]),
    });
    await openBoardAt(page, WEEK, 1, 3, lineFor(WEEK, 1, 3).slice(0, -1));
    const m = await page.evaluate(() => {
      const box = (id) => document.getElementById(id).getBoundingClientRect();
      const fits = (id) => { const el = document.getElementById(id); return el.scrollWidth <= el.clientWidth + 0.5; };
      const size = (id) => parseFloat(getComputedStyle(document.getElementById(id)).fontSize);
      return {
        level: document.getElementById("level-score").textContent,
        board: document.getElementById("score").textContent,
        xp: document.getElementById("xp-text").textContent,
        levelPx: size("level-score"),
        boardPx: size("score"),
        xpRight: Math.round(box("xp").right * 10) / 10,
        scoresLeft: Math.round(Math.min(box("level-score").left, box("score").left) * 10) / 10,
        scoresRight: Math.round(Math.max(box("level-score").right, box("score").right) * 10) / 10,
        fits: fits("level-score") && fits("score") && fits("xp-text"),
        width: innerWidth,
      };
    });
    measured.push({ width, ...m });
    expect(m.xp).toBe("9,999,999 XP");
    expect(m.levelPx, `${width}`).toBeGreaterThanOrEqual(13);
    expect(m.boardPx, `${width}`).toBeGreaterThanOrEqual(13);
    expect(m.fits, `${width}`).toBe(true);
    expect(m.scoresRight, `${width}`).toBeLessThanOrEqual(width);
    expect(m.xpRight, `${width}: the pill and the numbers apart`).toBeLessThanOrEqual(m.scoresLeft);
  }
  test.info().annotations.push({ type: "measured", description: JSON.stringify(measured) });
  console.log(`header measurements: ${JSON.stringify(measured)}`);
});

const SIZES = [[412, 915], [390, 844], [360, 740], [360, 640], [915, 412], [800, 360], [1280, 800], [360, 500], [412, 430], [360, 450], [412, 400], [360, 356], [320, 568]];

test("Q8 fit (Phase 6): the Levels screen's rows with their level boards, the note and Card backs fit at every agreed size, every target at least 44 by 44, nothing cut", async ({ page }) => {
  test.setTimeout(120_000);
  for (const [width, height] of SIZES) {
    const size = `${width}x${height}`;
    await page.setViewportSize({ width, height });
    await at(page, WEDNESDAY);
    await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4], [2, 1]]) });
    await openLevels(page);
    const r = await page.evaluate(() => {
      const cut = (el) => el.scrollWidth > el.clientWidth + 0.5;
      const targets = [...document.querySelectorAll(".board-button, #open-backs")].map((el) => {
        const b = el.getBoundingClientRect();
        return { w: b.width, h: b.height, left: b.left, right: b.right };
      });
      return {
        targets,
        cutWords: [...document.querySelectorAll(".level-board-words, .level-board-note, .level-name, .level-status, #open-backs")].filter(cut).map((el) => el.textContent),
        sideScroll: document.getElementById("levels").scrollWidth > document.getElementById("levels").clientWidth + 0.5,
      };
    });
    expect(r.targets.length, size).toBe(17);
    for (const t of r.targets) {
      expect(t.w, size).toBeGreaterThanOrEqual(44);
      expect(t.h, size).toBeGreaterThanOrEqual(44);
      expect(t.left, size).toBeGreaterThanOrEqual(0);
      expect(t.right, size).toBeLessThanOrEqual(width + 0.5);
    }
    expect(r.cutWords, size).toEqual([]);
    expect(r.sideScroll, size).toBe(false);
    const last = boardButton(page, 4, 4);
    await last.scrollIntoViewIfNeeded();
    const box = await last.boundingBox();
    expect(box.y + box.height, `${size}: the last level board can be reached`).toBeLessThanOrEqual(height + 0.5);
  }
});

// ---- Q20, Q21, Q22: the smoother cards ----

test("Q20, Q22 motion (Phase 6): a freed card turns over in 3D, its faces turning together with their backs hidden, lifted and shadowed; moving copies are promoted; the court pictures are fetched and decoded before they are needed", async ({ page }) => {
  // deal 6's eleventh move frees two cards
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 10)) });
  const r = await page.evaluate((m) => {
    document.querySelector(`#table .slot[data-slot="${m}"]`).click();
    const reveal = [...document.querySelectorAll('#flying > [data-motion="reveal"]')];
    const faces = reveal.flatMap((c) => [...c.querySelectorAll(".copy-turn")]).map((el) => ({
      backface: getComputedStyle(el).backfaceVisibility,
      keyframes: el.getAnimations()[0].effect.getKeyframes().map((k) => k.transform),
      easing: el.getAnimations()[0].effect.getTiming().easing,
      duration: el.getAnimations()[0].effect.getTiming().duration,
      delay: el.getAnimations()[0].effect.getTiming().delay,
    }));
    const shadows = reveal.map((c) => c.querySelector(".copy-shadow")).filter(Boolean).map((el) => el.getAnimations()[0].effect.getKeyframes().map((k) => Number(k.opacity)));
    const lifts = reveal.map((c) => c.getAnimations().map((a) => a.effect.getKeyframes().map((k) => k.transform)).find((k) => k.some((t) => t && t.includes("scale"))));
    // (a still copy stands in for a place that does not move, so it is not promoted)
    const willChange = [...document.querySelectorAll('#flying > :not([data-motion="still"])')].map((el) => getComputedStyle(el).willChange);
    return { faces, shadows, lifts, willChange };
  }, DEAL6_LINE[10]);
  expect(r.faces).toHaveLength(4);
  for (const f of r.faces) {
    expect(f.backface).toBe("hidden");
    expect(f.duration).toBe(MOTION.reveal);
    const norm = (e) => e.replace(/\s/g, "").replace(/([(,])\./g, "$10.");
    expect(norm(f.easing)).toBe(norm(MOTION.turnEase));
  }
  expect(r.faces.map((f) => f.keyframes)).toEqual([
    ["perspective(900px) rotateY(0deg)", "perspective(900px) rotateY(180deg)"],
    ["perspective(900px) rotateY(-180deg)", "perspective(900px) rotateY(0deg)"],
    ["perspective(900px) rotateY(0deg)", "perspective(900px) rotateY(180deg)"],
    ["perspective(900px) rotateY(-180deg)", "perspective(900px) rotateY(0deg)"],
  ]);
  // both faces of a card turn together from its start; the second card MOTION.revealGap later
  expect(r.faces.map((f) => f.delay)).toEqual([0, 0, MOTION.revealGap, MOTION.revealGap]);
  expect(r.shadows).toEqual([[0, 1, 0], [0, 1, 0]]);
  expect(r.lifts).toEqual([["scale(1)", "scale(1.06)", "scale(1)"], ["scale(1)", "scale(1.06)", "scale(1)"]]);
  expect(r.willChange.length).toBeGreaterThan(0);
  for (const w of r.willChange) expect(w).toContain("transform");
  expect(MOTION).toMatchObject({ play: 300, reveal: 320, revealGap: 60, turn: 250, undo: 300, undoStep: 90, lift: 1.06, perspective: 900 });
  // the pictures: every court card of the deck in use, and the back, are fetched when the game opens
  await openWith(page, { [GAME_KEY]: record(6, []) });
  await expect.poll(() => page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name).filter((u) => /vendor\/cardmeister@[^/]+\/[jqk][cdhs]\.svg$/.test(u)).length)).toBe(12);
});

// ---- After the Phase 6 fresh review ----

const SUNDAY = "2027-01-10T23:50:00Z"; // ten minutes before the end of week 3
const MONDAY = "2027-01-11T00:05:00Z"; // week 4

test("Fix 1 (after the Phase 6 fresh review): a level reaching 60,000 in a second week keeps the store; after a reload every tick, back, level and reward is still there", async ({ page }) => {
  await at(page, WEDNESDAY);
  // week 2: levels 1 and 2 reached 60,000 (backs 2, reached 2); week 3: level 1's boards 1 and 2 at 30,000
  let s = progress(2, [[1, 1, 20_000], [1, 2, 20_000], [1, 3, 20_000], [1, 4, 9_000], [2, 1, 20_000], [2, 2, 20_000], [2, 3, 20_000]]);
  expect([s.backs, s.reached, s.levels]).toEqual([2, 2, 1]);
  s = { ...s, week: WEEK, boards: Array(16).fill(false), scores: Array(16).fill(null) };
  for (const board of [1, 2]) s = tickBoard(s, WEEK, 1, board, 30_000).store;
  const xp = { version: 1, xp: 77_000, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: [] };
  await openWith(page, { [LEVELS_KEY]: s, [SCORE_KEY]: xp });
  const line = lineFor(WEEK, 1, 3);
  await openBoardAt(page, WEEK, 1, 3, line.slice(0, -1));
  await move(page, line.at(-1));
  await expect(table(page)).toHaveAttribute("data-state", "won");
  const saved = await read(page, LEVELS_KEY);
  expect(saved, "the store is kept").not.toBeNull();
  expect(JSON.parse(saved)).toMatchObject({ backs: 2, levels: 1, reached: 3 });
  const xpAfter = (await readJson(page, SCORE_KEY)).xp;
  expect(xpAfter).toBe(77_000 + scoreFor(WEEK, 1, 3));
  // a reload: everything is still there, and nothing is paid again
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await openLevels(page);
  expect(await read(page, LEVELS_KEY)).toBe(saved);
  for (const b of [1, 2, 3]) await expect(boardButton(page, 1, b)).toHaveAttribute("data-won", "true");
  await expect(boardButton(page, 1, 4)).toBeEnabled();
  await expect(page.locator('.level-row[data-level="2"] .level-picture')).toHaveAttribute("data-unlocked", "true");
  expect((await readJson(page, SCORE_KEY)).xp).toBe(xpAfter);
});

test("Fix 2 (after the Phase 6 fresh review): a finished Version 5 level game is never counted again, after 20 Version 6 level games and with Version 6's level game key missing", async ({ page }) => {
  await at(page, WEDNESDAY);
  const line = lineFor(WEEK, 1, 1);
  const v5Game = levelRecord(WEEK, 1, 1, line, { id: "55555555", result: "won" });
  let s = progress(WEEK, [[1, 1]]);
  for (let i = 0; i < 20; i += 1) s = addLevelGame(s, levelRecord(WEEK, 1, 2, [TURN, TURN], { id: (0x66660000 + i).toString(16), result: "lost" }));
  expect(s.counted).not.toContain("55555555");
  const xp = { version: 1, xp: 50_000, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: [] };
  await openWith(page, { [LEVEL_GAME_V5_KEY]: v5Game, [LEVELS_KEY]: s, [SCORE_KEY]: xp });
  await openLevels(page);
  expect(await readJson(page, LEVELS_KEY)).toEqual(s);
  expect((await readJson(page, SCORE_KEY)).xp).toBe(50_000);
  expect(await read(page, "family-solitaire:scoring")).toBeNull();
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull();
  await page.reload();
  expect(await readJson(page, LEVELS_KEY)).toEqual(s);
  expect((await readJson(page, SCORE_KEY)).xp).toBe(50_000);
});

test("Fix 3 (after the Phase 6 fresh review): the peak line never shows on the next game: New game, Next board, the level board and going back within the 1.5 s", async ({ page }) => {
  // free play: the winning tap clears a peak, then New game at once
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1)) });
  await move(page, DEAL6_LINE.at(-1));
  await expect(page.locator("#status")).toHaveAttribute("data-message", "peak");
  await page.locator("#finished-new-game").click();
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  expect(await page.locator("#status").getAttribute("data-message")).not.toBe("peak");
  await expect(page.locator("#status")).not.toContainText("Peak cleared");
  await page.waitForTimeout(MOTION.peak + 200);
  await expect(page.locator("#status")).not.toContainText("Peak cleared");
  // a level: Next board straight after a winning peak tap
  await at(page, WEDNESDAY);
  await openWith(page, {});
  const l1 = lineFor(WEEK, 1, 1);
  await openBoardAt(page, WEEK, 1, 1, l1.slice(0, -1));
  await move(page, l1.at(-1));
  await expect(page.locator("#status")).toHaveAttribute("data-message", "peak");
  await page.locator("#next-board").click();
  if ((await page.locator("body").getAttribute("data-screen")) === "finished") await page.locator("#next-board").click(); // (the first tap may only end the show)
  await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 1, 2)));
  expect(await page.locator("#status").getAttribute("data-message")).not.toBe("peak");
  await expect(page.locator("#score")).toHaveText(fill(HEADER.board, { n: "0" }));
  await expect(page.locator("#status")).not.toContainText("Peak cleared");
  // the level board's button straight after the third board's winning peak tap
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, progress(WEEK, [[1, 1], [1, 2]])]);
  const l3 = lineFor(WEEK, 1, 3);
  await openBoardAt(page, WEEK, 1, 3, l3.slice(0, -1));
  await move(page, l3.at(-1));
  await expect(page.locator("#status")).toHaveAttribute("data-message", "peak");
  await page.locator("#play-level-board").click();
  if ((await page.locator("body").getAttribute("data-screen")) === "finished") await page.locator("#play-level-board").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 1, 4)));
  await expect(page.locator("#status")).not.toContainText("Peak cleared");
  // mid-game: a peak cleared, then Back and another board at once
  const l2 = lineFor(WEEK, 1, 2);
  const i = l2.findIndex((m) => PEAK_TOPS.includes(m));
  await openBoardAt(page, WEEK, 1, 2, l2.slice(0, i));
  await move(page, l2[i]);
  await expect(page.locator("#status")).toHaveAttribute("data-message", "peak");
  await page.locator("#back").click();
  await boardButton(page, 1, 1).click();
  await page.locator("#levels-confirm-yes").click(); // (board 2 has a game going: asked first)
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  expect(await page.locator("#status").getAttribute("data-message")).not.toBe("peak");
  await page.waitForTimeout(MOTION.peak + 200);
  await expect(page.locator("#status")).not.toContainText("Peak cleared");
});

test("Fix 4 (after the Phase 6 fresh review): a board played again with a lower score: the finished line and the header say the level total of the best scores, as Statistics does", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1, 40_000], [1, 2], [1, 3], [1, 4]]) });
  const total = 40_000 + scoreFor(WEEK, 1, 2) + scoreFor(WEEK, 1, 3);
  const line = lineFor(WEEK, 1, 1);
  expect(scoreFor(WEEK, 1, 1)).toBeLessThan(40_000);
  await openBoardAt(page, WEEK, 1, 1, line.slice(0, -1));
  await move(page, line.at(-1));
  await expect(table(page)).toHaveAttribute("data-state", "won");
  await expect(page.locator("#status")).toContainText(fill(LEVEL_DONE.levelTotal, { n: n(total) }), { timeout: 4000 });
  await expect(page.locator("#level-score")).toHaveText(fill(HEADER.level, { n: n(total) }));
  await expect(page.locator("#score")).toHaveText(fill(HEADER.board, { n: n(scoreFor(WEEK, 1, 1)) }));
  expect((await readJson(page, LEVELS_KEY)).scores[0]).toBe(40_000);
  await page.locator("#to-levels").click();
  if ((await page.locator("body").getAttribute("data-screen")) !== "levels") await page.locator("#to-levels").click();
  await page.locator("#back").click();
  await page.locator("#open-stats").click();
  const rows = await page.locator("#stats-levels-rows .stats-row").evaluateAll((list) => Object.fromEntries(list.map((r) => [r.dataset.row, r.querySelector("dd").textContent])));
  expect(rows["week-1"]).toBe(n(total));
});

test("Fix 5 (after the Phase 6 fresh review): a level board won after Sunday midnight plays to its end, counts its score and XP, and finishes nothing", async ({ page }) => {
  await at(page, SUNDAY);
  const xp = { version: 1, xp: 1_000, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: [] };
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]), [SCORE_KEY]: xp });
  const line = lineFor(WEEK, 1, 4);
  await openBoardAt(page, WEEK, 1, 4, line.slice(0, -1));
  await at(page, MONDAY);
  await move(page, line.at(-1));
  await expect(table(page)).toHaveAttribute("data-state", "won");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-closed");
  await page.waitForTimeout(MOTION.play + 600);
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished"); // no level-complete screen
  const store = await readJson(page, LEVELS_KEY);
  expect(store.week).toBe(WEEK);
  expect(store.boards.slice(0, 4)).toEqual([true, true, true, false]);
  expect(store.levels).toBe(0);
  expect((await readJson(page, SCORE_KEY)).xp).toBe(1_000 + scoreFor(WEEK, 1, 4)); // no 5,000 for a level
  await page.locator("#to-levels").click();
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  await expect(boardButton(page, 1, 4)).toBeDisabled();
});

test("Fix 5 (after the Phase 6 fresh review): after Sunday midnight the level board's button, Restart on the level board and the switch question for the level board go to the Levels screen and its new-week words, never to a board", async ({ page }) => {
  // the level board's button on the third board's finished screen
  await at(page, SUNDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2]]) });
  const l3 = lineFor(WEEK, 1, 3);
  await openBoardAt(page, WEEK, 1, 3, l3.slice(0, -1));
  await move(page, l3.at(-1));
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-board-open");
  await at(page, MONDAY);
  await page.locator("#play-level-board").click();
  if ((await page.locator("body").getAttribute("data-screen")) === "finished") await page.locator("#play-level-board").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  await expect(boardButton(page, 1, 4)).toBeDisabled();
  expect((await readJson(page, LEVEL_GAME_KEY)).board).toBe(3); // no level board started
  // Restart on the level board with a game going
  await at(page, SUNDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  await openLevels(page);
  await boardButton(page, 1, 4).click();
  await page.locator("#stock").click();
  await expect(table(page)).toHaveAttribute("data-moves", "1");
  await at(page, MONDAY);
  await page.locator("#new-game").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull(); // the closed week's unfinished level board went quietly
  // the switch question for the level board, asked before midnight and answered after it
  await at(page, SUNDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  await openLevels(page);
  await boardButton(page, 1, 1).click();
  await page.locator("#stock").click();
  await page.locator("#back").click();
  await boardButton(page, 1, 4).click();
  await expect(page.locator("#levels-confirm")).toBeVisible();
  await at(page, MONDAY);
  await page.locator("#levels-confirm-yes").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  await expect(boardButton(page, 1, 4)).toBeDisabled();
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull(); // no level board started in the new week
});

test("Fix 5, Fix 6 (after the Phase 6 fresh review): a Levels screen left open over Sunday midnight: a tap on the level board starts nothing and shows the new week at once, the level board locked", async ({ page }) => {
  await at(page, "2027-01-10T23:59:00Z");
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  await openLevels(page);
  await expect(boardButton(page, 1, 4)).toBeEnabled();
  await at(page, "2027-01-11T00:00:30Z"); // before the screen's 60 s check
  await boardButton(page, 1, 4).click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator("#levels")).toHaveAttribute("data-week", "4");
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  await expect(page.locator("#levels-new-week")).toBeVisible();
  await expect(boardButton(page, 1, 4)).toBeDisabled();
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull();
});
