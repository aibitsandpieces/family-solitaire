// Phase 5 (Version 5): the weekly levels in the browser. Tests set the date with Playwright's clock
// (setFixedTime: Date only, the timers keep running) and a fixed time zone, write saved games into
// localStorage before loading (CLAUDE.md, "Test hooks"), and use the same words as the screen.
// Criterion numbers are the brief's (C1 to C10) and the addenda's.
import { test, expect } from "@playwright/test";
import { Game, TURN } from "../../public/js/rules.js";
import { dealPosition, solve } from "../../public/js/solver.js";
import { scoreOf, longestStreak } from "../../public/js/score.js";
import { BACKS, TABLE_COLOURS, backFile, boardDeal, emptyLevels, tickBoard } from "../../public/js/levels.js";
import { newLevelRecord } from "../../public/js/storage.js";
import { HEADER, LEVELS, LEVEL_DONE, SETTINGS, STATS, THEMES, fill } from "../../public/js/words.js";
import { readPng } from "../unit/png.mjs";
import { DEAL6_LINE, GAME_KEY, SCORE_KEY, losingMoves, move, openWith, playMoves, record, settled, table } from "./helpers.mjs";

// (Agreed edit, Phase 6, Q2: the levels' progress and the level game have new keys; Version 5's are read once)
const LEVELS_KEY = "family-solitaire:levels-2";
const LEVEL_GAME_KEY = "family-solitaire:level-game-2";
const STYLE_KEY = "family-solitaire:style";
const SCORING_KEY = "family-solitaire:scoring";
const LOOK_KEY = "family-solitaire:look";
const n = (x) => x.toLocaleString("en-GB");

// Wednesday 6 January 2027, midday in the UK: week 3, 5 days left counting today
const WEDNESDAY = "2027-01-06T12:00:00Z";
const WEEK = 3;
const lineFor = (week, level, board) => solve(dealPosition(boardDeal(week, level, board))).line;
const scoreFor = (week, level, board) => scoreOf(Game.fromDeal(boardDeal(week, level, board), lineFor(week, level, board)));
const levelRecord = (week, level, board, moves = [], extra = {}) => ({ ...newLevelRecord(week, level, board, extra.id ?? "5eed0001"), moves, ...extra });
// the levels' store with boards won (each with its own winning line's score)
function progress(week, wins, extra = {}) {
  let s = emptyLevels(week);
  for (const [level, board] of wins) s = tickBoard(s, week, level, board, scoreFor(week, level, board)).store;
  return { ...s, ...extra };
}
const read = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
const readJson = async (page, key) => JSON.parse(await read(page, key));

async function at(page, iso) {
  await page.clock.setFixedTime(new Date(iso));
}

async function openLevels(page) {
  await page.locator("#open-levels").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
}

const boardButton = (page, level, board) => page.locator(`.level-row[data-level="${level}"] .board-button[data-board="${board}"]`);

// Opens a board from the Levels screen with its game already saved one move from the end, and plays it.
async function finishBoard(page, week, level, board, moves = lineFor(week, level, board), id = `5eed${level}${board}${String(week % 100).padStart(2, "0")}`) {
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVEL_GAME_KEY, levelRecord(week, level, board, moves.slice(0, -1), { id })]);
  await page.evaluate(() => sessionStorage.removeItem("family-solitaire:level-screen"));
  await page.reload();
  // (a reload opens free play's game, if one is saved, as before: back to the start screen first)
  if ((await page.locator("body").getAttribute("data-screen")) !== "start") await page.locator("#back").click();
  await openLevels(page);
  await boardButton(page, level, board).click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(table(page)).toHaveAttribute("data-moves", String(moves.length - 1));
  await move(page, moves.at(-1));
}

// ---- C1: the week's edges and the same boards everywhere ----

test.describe("in New York", () => {
  test.use({ timezoneId: "America/New_York" });

  test("C1 week (Phase 5): from a device in New York, Sunday 23:59:59 UK time is the last day of week 2 and Monday 00:00 UK time starts week 3, with that week's boards", async ({ page }) => {
    await at(page, "2027-01-03T23:59:59Z"); // Sunday 18:59:59 in New York
    await openWith(page, {});
    await openLevels(page);
    await expect(page.locator("#levels")).toHaveAttribute("data-week", "2");
    await expect(page.locator("#levels-left")).toHaveText(LEVELS.lastDay);
    await expect(page.locator("#levels-ends")).toHaveText(LEVELS.ends);
    await boardButton(page, 1, 1).click();
    await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(2, 1, 1)));
    await expect(page.locator("#head-title")).toHaveText(fill(LEVELS.gameTitle, { n: 1, name: "Foothills", b: 1 }));
    await at(page, "2027-01-04T00:00:00Z"); // Monday 00:00 UK, Sunday 19:00 in New York
    await openWith(page, {});
    await openLevels(page);
    await expect(page.locator("#levels")).toHaveAttribute("data-week", "3");
    await expect(page.locator("#levels-left")).toHaveText(fill(LEVELS.daysLeft, { n: 7 }));
    await boardButton(page, 1, 3).click();
    await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(3, 1, 3)));
  });
});

test.describe("in summer time", () => {
  test.use({ timezoneId: "Europe/London" });

  test("C1 week (Phase 5): in British Summer Time the week ends at UK midnight, 23:00 UTC, and the words change once a day", async ({ page }) => {
    await at(page, "2027-06-20T22:59:59Z");
    await openWith(page, {});
    await openLevels(page);
    await expect(page.locator("#levels")).toHaveAttribute("data-week", "26");
    await expect(page.locator("#levels-left")).toHaveText(LEVELS.lastDay);
    await at(page, "2027-06-20T23:00:00Z");
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.locator("#levels")).toHaveAttribute("data-week", "27");
    await expect(page.locator("#levels-left")).toHaveText(fill(LEVELS.daysLeft, { n: 7 }));
    // no clock on the screen: nothing changes from one second to the next
    const text = await page.locator("#levels").innerText();
    expect(text).not.toMatch(/\d+:\d\d|second|minute|hour/i);
  });
});

// ---- C2: levels in order, replays, losses, the week's end ----

test("C2 levels (Phase 5): level 1 is open and the others locked; winning boards ticks them; a loss costs nothing; Try again and Next board; the third win opens the level-complete screen and level 2", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, {});
  await openLevels(page);
  await expect(page.locator("#levels-theme")).toHaveText(THEMES.mountain.name);
  await expect(page.locator("#levels-left")).toHaveText(fill(LEVELS.daysLeft, { n: 5 }));
  for (const [level, state, status] of [[1, "open", LEVELS.open], [2, "locked", fill(LEVELS.opensAfter, { name: "Foothills" })], [3, "locked", fill(LEVELS.opensAfter, { name: "Valley" })], [4, "locked", fill(LEVELS.opensAfter, { name: "Ridge" })]]) {
    await expect(page.locator(`.level-row[data-level="${level}"]`)).toHaveAttribute("data-state", state);
    await expect(page.locator(`.level-row[data-level="${level}"] .level-status`)).toHaveText(status);
    await expect(page.locator(`.level-row[data-level="${level}"] .level-name`)).toHaveText(fill(LEVELS.level, { n: level, name: THEMES.mountain.levels[level - 1] }));
    for (const b of [1, 2, 3]) {
      if (level === 1) await expect(boardButton(page, level, b)).toBeEnabled();
      else await expect(boardButton(page, level, b)).toBeDisabled();
    }
    await expect(boardButton(page, level, 4)).toBeDisabled(); // (Phase 6 edit: four boards a level)
  }
  await expect(boardButton(page, 1, 1)).toHaveClass(/primary/);
  // board 1 won: ticked, Next board
  await finishBoard(page, WEEK, 1, 1);
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-won");
  // (Phase 6 edit, Q12 and the owner's correction: the board's score is in the header, the line says the level total)
  await expect(page.locator("#score")).toHaveText(fill(HEADER.board, { n: n(scoreFor(WEEK, 1, 1)) }));
  await expect(page.locator("#status")).toContainText(fill(LEVEL_DONE.levelTotal, { n: n(scoreFor(WEEK, 1, 1)) }));
  expect((await readJson(page, LEVELS_KEY)).boards.slice(0, 3)).toEqual([true, false, false]);
  await page.locator("#next-board").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 1, 2)));
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  // board 2 lost: nothing taken away, Try again starts it again
  const losing = losingMoves(boardDeal(WEEK, 1, 2));
  await finishBoard(page, WEEK, 1, 2, losing, "10551234");
  await expect(table(page)).toHaveAttribute("data-state", "lost");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-lost");
  expect((await readJson(page, LEVELS_KEY)).boards.slice(0, 3)).toEqual([true, false, false]);
  expect((await readJson(page, LEVELS_KEY)).games).toMatchObject({ played: 2, won: 1, lost: 1 });
  await page.locator("#try-again").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 1, 2)));
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  // boards 2 and 3 won: the level-complete screen, then level 2 is open
  await finishBoard(page, WEEK, 1, 2);
  const xpBefore = (await readJson(page, SCORE_KEY)).xp;
  await finishBoard(page, WEEK, 1, 3);
  // (Phase 6 edit) the third win opens the level board; its win finishes the level
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-board-open");
  expect((await readJson(page, SCORE_KEY)).xp).toBe(xpBefore + scoreFor(WEEK, 1, 3));
  await finishBoard(page, WEEK, 1, 4);
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  expect((await readJson(page, SCORE_KEY)).xp).toBe(xpBefore + scoreFor(WEEK, 1, 3) + scoreFor(WEEK, 1, 4) + 5000);
  await page.locator("#back-to-levels").click();
  await expect(page.locator(".level-row[data-level=\"1\"]")).toHaveAttribute("data-state", "finished");
  await expect(page.locator(".level-row[data-level=\"2\"]")).toHaveAttribute("data-state", "open");
  for (const b of [1, 2, 3, 4]) await expect(boardButton(page, 1, b)).toHaveAttribute("data-won", "true"); // (Phase 6 edit: four boards a level)
  // a board of a finished level can be played again; its win ticks nothing new and gives no reward
  const xp = (await readJson(page, SCORE_KEY)).xp;
  await finishBoard(page, WEEK, 1, 1, lineFor(WEEK, 1, 1), "aabb0011");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-closed");
  expect((await readJson(page, SCORE_KEY)).xp).toBe(xp + scoreFor(WEEK, 1, 1));
  expect((await readJson(page, LEVELS_KEY)).levels).toBe(1);
});

test("C2 levels (Phase 5): Restart asks first and counts nothing; another board with a game going asks first; a reload with a board open opens it again, a fresh start does not", async ({ page, context }) => {
  await at(page, WEDNESDAY);
  await openWith(page, {});
  await openLevels(page);
  await boardButton(page, 1, 1).click();
  await expect(page.locator("#new-game")).toHaveText(LEVELS.restart);
  await expect(page.locator("#new-game")).toBeDisabled();
  await playMoves(page, ["s"]);
  await page.locator("#new-game").click();
  await expect(page.locator("#status")).toHaveText(LEVELS.confirmRestart);
  await expect(page.locator("#confirm-yes")).toHaveText(LEVELS.restart);
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  expect(await read(page, LEVELS_KEY)).toBeNull(); // nothing counted
  await playMoves(page, ["s", "s"]);
  // a reload opens the board again
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(page.locator("body")).toHaveAttribute("data-kind", "level");
  await expect(table(page)).toHaveAttribute("data-moves", "2");
  // another board: asked first, Keep it keeps the game
  await page.locator("#back").click();
  await expect(boardButton(page, 1, 1)).toHaveAttribute("data-playing", "true");
  await boardButton(page, 1, 2).click();
  await expect(page.locator("#levels-confirm-text")).toHaveText(fill(LEVELS.switchBoard, { b: 2, name: "Foothills", old: 1 }));
  await page.locator("#levels-confirm-no").click();
  await expect(page.locator("#levels-confirm")).toBeHidden();
  await boardButton(page, 1, 1).click();
  await expect(table(page)).toHaveAttribute("data-moves", "2");
  await page.locator("#back").click();
  await boardButton(page, 1, 2).click();
  await page.locator("#levels-confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 1, 2)));
  expect(await read(page, LEVELS_KEY)).toBeNull(); // the ended game is not counted
  // a fresh start of the app (a new tab) opens the start screen, free play as before
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date(WEDNESDAY));
  await other.goto("./");
  await expect(other.locator("body")).toHaveAttribute("data-screen", "start");
  await expect(other.locator("#play")).toHaveText("Play");
});

test("C2 week's end (Phase 5): a board on screen when the week ends plays to its end, counts in statistics and XP and ticks nothing; the rewards stay; the Levels screen says a new week has begun", async ({ page }) => {
  await at(page, "2027-01-10T23:50:00Z"); // Sunday, ten minutes before the end of week 3
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  // board 1 of level 1, open in every week: its win after the end must not tick the new week's board 1
  const line = lineFor(WEEK, 1, 1);
  await finishBoardWithoutLastMove(page, WEEK, 1, 1, line, "1a1a1a1a");
  await at(page, "2027-01-11T00:05:00Z"); // week 4
  await move(page, line.at(-1));
  await expect(table(page)).toHaveAttribute("data-state", "won");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-closed");
  // (after the fresh review) counted in the store as it stands, still week 3's: nothing ticked or moved
  const store = await readJson(page, LEVELS_KEY);
  expect(store.week).toBe(3);
  expect(store.boards).toEqual([true, true, true, ...Array(13).fill(false)]); // (Phase 6 edit: four boards a level)
  expect(store.backs).toBe(1);
  expect(store.games).toMatchObject({ played: 1, won: 1 });
  expect((await readJson(page, SCORING_KEY)).scored).toBe(1);
  await page.locator("#to-levels").click();
  await expect(page.locator("#levels")).toHaveAttribute("data-week", "4");
  // (after the fresh review: the title's claim asserted) the new week is said, and nothing of it is ticked
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  await expect(page.locator("#levels-new-week")).toBeVisible();
  const moved = await readJson(page, LEVELS_KEY);
  expect(moved.week).toBe(4);
  expect(moved.boards).toEqual(Array(16).fill(false)); // (Phase 6 edit: four boards a level)
  expect(moved.backs).toBe(1);
  await expect(page.locator(".level-row[data-level=\"2\"]")).toHaveAttribute("data-state", "locked");
  await expect(page.locator(".level-row[data-level=\"1\"] .level-picture")).toHaveAttribute("data-unlocked", "true");
});

async function finishBoardWithoutLastMove(page, week, level, board, line, id = "5eed0001") {
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVEL_GAME_KEY, levelRecord(week, level, board, line.slice(0, -1), { id })]);
  await page.reload();
  await openLevels(page);
  await boardButton(page, level, board).click();
  await expect(table(page)).toHaveAttribute("data-moves", String(line.length - 1));
}

test("C2 week's end (Phase 5): an unfinished level game of a closed week found later is removed quietly and counted nowhere; the new week's words show once", async ({ page }) => {
  await at(page, "2027-01-12T09:00:00Z"); // Tuesday of week 4
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1]]), [LEVEL_GAME_KEY]: levelRecord(WEEK, 1, 2, ["s", "s"]) });
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull();
  await openLevels(page);
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  await expect(page.locator("#levels-new-week")).toBeVisible();
  const store = await readJson(page, LEVELS_KEY);
  expect(store).toMatchObject({ week: 4, backs: 0, levels: 0 });
  expect(store.games.played).toBe(0);
  expect(await read(page, SCORING_KEY)).toBeNull();
  await page.locator("#back").click();
  await openLevels(page);
  await expect(page.locator("#levels-new-week")).toBeHidden();
  // nothing alarming was said anywhere
  expect(await page.locator("body").innerText()).not.toMatch(/lost|gave up|sorry|missed|expired/i);
});

test("C2 week's end (Phase 5): a board left unfinished on screen across the week's end is removed quietly when the player goes back to the levels, counted nowhere", async ({ page }) => {
  await at(page, "2027-01-10T23:50:00Z");
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1]]) });
  await openLevels(page);
  await boardButton(page, 1, 2).click();
  await playMoves(page, ["s", "s"]);
  await at(page, "2027-01-11T00:01:00Z");
  await playMoves(page, ["s"]); // the game goes on, uninterrupted
  await page.locator("#back").click();
  await expect(page.locator("#levels")).toHaveAttribute("data-week", "4");
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull();
  expect((await readJson(page, LEVELS_KEY)).games.played).toBe(0);
  expect(await read(page, SCORING_KEY)).toBeNull();
  await expect(boardButton(page, 1, 2)).toHaveAttribute("data-playing", "false");
});

// ---- C3: themes change names and look, never progress ----

test("C3 themes (Phase 5): switching theme mid-week changes the level names, the pictures and the game's line; the progress stays byte for byte", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4], [2, 1]]), [LEVEL_GAME_KEY]: levelRecord(WEEK, 2, 2, ["s"]) }); // (Phase 6 edit: four boards a level)
  const before = await read(page, LEVELS_KEY);
  const game = await read(page, LEVEL_GAME_KEY);
  for (const theme of ["seasons", "day", "garden", "mountain"]) {
    await page.locator("#open-settings").click();
    await page.locator("label.option", { hasText: THEMES[theme].name }).click();
    expect(await readJson(page, STYLE_KEY)).toEqual({ version: 1, theme, back: "blue", table: "green" });
    await page.locator("#back").click();
    await openLevels(page);
    await expect(page.locator("#levels-theme")).toHaveText(THEMES[theme].name);
    for (const level of [1, 2, 3, 4]) {
      await expect(page.locator(`.level-row[data-level="${level}"] .level-name`)).toHaveText(fill(LEVELS.level, { n: level, name: THEMES[theme].levels[level - 1] }));
      await expect(page.locator(`.level-row[data-level="${level}"] .level-picture image`)).toHaveAttribute("href", backFile(`${theme}-${level}`));
    }
    await expect(page.locator(".level-row[data-level=\"1\"]")).toHaveAttribute("data-state", "finished");
    await expect(boardButton(page, 2, 1)).toHaveAttribute("data-won", "true");
    await boardButton(page, 2, 2).click();
    await expect(page.locator("#head-title")).toHaveText(fill(LEVELS.gameTitle, { n: 2, name: THEMES[theme].levels[1], b: 2 }));
    await expect(table(page)).toHaveAttribute("data-moves", "1");
    expect(await read(page, LEVELS_KEY)).toBe(before);
    expect(await read(page, LEVEL_GAME_KEY)).toBe(game);
    await page.locator("#back").click();
    await page.locator("#back").click();
  }
});

// ---- C4: unlocks and rewards once ----

test("C4 unlocks (Phase 5): two tabs finishing the same level add its reward once; a reload adds nothing", async ({ page, context }) => {
  await at(page, WEDNESDAY);
  // (Phase 6 edit: the level board's win finishes the level)
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  const line = lineFor(WEEK, 1, 4);
  const s = scoreFor(WEEK, 1, 4);
  const other = await context.newPage();
  await other.clock.setFixedTime(new Date(WEDNESDAY));
  // tab A and tab B each have a game of the level board one move from the end
  await finishBoardWithoutLastMove(page, WEEK, 1, 4, line);
  await other.goto("./");
  await other.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVEL_GAME_KEY, levelRecord(WEEK, 1, 4, line.slice(0, -1), { id: "0b0b0b0b" })]);
  await other.reload();
  await other.locator("#open-levels").click();
  await boardButton(other, 1, 4).click();
  await expect(table(other)).toHaveAttribute("data-moves", String(line.length - 1));
  await move(page, line.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  const afterA = await readJson(page, SCORE_KEY);
  expect(afterA.xp).toBe(s + 5000);
  await move(other, line.at(-1));
  await expect(table(other)).toHaveAttribute("data-state", "won");
  await expect(other.locator("body")).toHaveAttribute("data-screen", "finished"); // no second level-complete screen
  const afterB = await readJson(page, SCORE_KEY);
  expect(afterB.xp).toBe(s + 5000 + s); // B's own game's score only
  const store = await readJson(page, LEVELS_KEY);
  expect(store).toMatchObject({ levels: 1, backs: 1, weeks: 0 });
  await page.reload();
  await other.reload();
  expect((await readJson(page, SCORE_KEY)).xp).toBe(s + 5000 + s);
  expect((await readJson(page, LEVELS_KEY)).levels).toBe(1);
});

// ---- C5: Settings ----

test("C5 settings (Phase 5): locked backs and tables show as locked with plain words; unlocked ones are chosen and saved in the style key; the look key is untouched", async ({ page }) => {
  await at(page, WEDNESDAY);
  const look = JSON.stringify({ version: 1, layout: "compact", deck: "traditional" });
  await openWith(page, { [LOOK_KEY]: look, [LEVELS_KEY]: { ...progress(WEEK, []), backs: 2, levels: 2, weeks: 0 } });
  await page.locator("#open-settings").click();
  await expect(page.locator("#theme-legend")).toHaveText(SETTINGS.theme);
  await expect(page.locator("#back-legend")).toHaveText(SETTINGS.back);
  await expect(page.locator("#table-legend")).toHaveText(SETTINGS.table);
  for (const level of [1, 2, 3, 4]) {
    const group = page.locator(`.back-group[data-level="${level}"]`);
    await expect(group).toHaveAttribute("data-locked", String(level > 2));
    await expect(group.locator(".back-row-title")).toHaveText(fill(SETTINGS.backRow, { n: level }));
    if (level > 2) await expect(group.locator(".back-note")).toHaveText(fill(SETTINGS.backLocked, { n: level }));
    else await expect(group.locator(".back-note")).toHaveCount(0);
    for (const theme of ["mountain", "seasons", "day", "garden"]) {
      const input = group.locator(`input[value="${theme}-${level}"]`);
      if (level > 2) await expect(input).toBeDisabled();
      else await expect(input).toBeEnabled();
    }
  }
  await expect(page.locator("#table-note")).toHaveText(SETTINGS.tableLocked);
  await expect(page.locator('input[name="table"][value="blue"]')).toBeDisabled();
  await expect(page.locator('input[name="back"][value="blue"]')).toBeChecked();
  expect(await read(page, STYLE_KEY)).toBeNull(); // nothing written until the player chooses
  await page.locator(".back-choice", { hasText: "Valley" }).click();
  expect(await readJson(page, STYLE_KEY)).toEqual({ version: 1, theme: "mountain", back: "mountain-2", table: "green" });
  await expect(page.locator("body")).toHaveAttribute("data-back", "mountain-2");
  expect(await read(page, LOOK_KEY)).toBe(look);
  // a week with all four levels unlocks Deep blue
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, { ...progress(WEEK, []), backs: 4, levels: 4, weeks: 1 }]);
  await page.reload();
  await page.locator("#open-settings").click();
  await expect(page.locator('input[name="table"][value="blue"]')).toBeEnabled();
  await expect(page.locator('input[name="table"][value="burgundy"]')).toBeDisabled();
  await page.locator(".table-choice", { hasText: "Deep blue" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-table", "blue");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", TABLE_COLOURS.blue[2]);
  expect(await readJson(page, STYLE_KEY)).toEqual({ version: 1, theme: "mountain", back: "mountain-2", table: "blue" });
  // after all five tables, nothing more to unlock, said calmly
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, { ...progress(WEEK, []), backs: 4, levels: 20, weeks: 5 }]);
  await page.reload();
  await page.locator("#open-settings").click();
  await expect(page.locator("#table-note")).toHaveText(SETTINGS.allTables);
  for (const t of ["green", "blue", "burgundy", "teal", "charcoal", "walnut"]) await expect(page.locator(`input[name="table"][value="${t}"]`)).toBeEnabled();
  expect(await read(page, LOOK_KEY)).toBe(look);
});

test("C5 settings (Phase 5): a style the game does not know, or a locked back or table, shows the defaults and the key is kept exactly", async ({ page }) => {
  await at(page, WEDNESDAY);
  const later = JSON.stringify({ version: 1, theme: "ocean", back: "garden-4", table: "walnut", extra: [1] });
  await openWith(page, { [STYLE_KEY]: later, [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 2)) });
  await expect(page.locator("html")).toHaveAttribute("data-table", "green");
  await expect(page.locator("body")).toHaveAttribute("data-back", "blue");
  await expect(page.locator("#slots, #table .slot[data-face=\"down\"] image")).toHaveCount(0);
  await page.locator("#back").click();
  await page.locator("#open-settings").click();
  await expect(page.locator('input[name="theme"][value="mountain"]')).toBeChecked();
  await expect(page.locator('input[name="back"][value="blue"]')).toBeChecked();
  await expect(page.locator('input[name="table"][value="green"]')).toBeChecked();
  await page.locator("#back").click();
  await openLevels(page);
  expect(await read(page, STYLE_KEY)).toBe(later);
});

// ---- C6: every new screen fits ----

const SIZES = [[412, 915], [390, 844], [360, 740], [360, 640], [915, 412], [800, 360], [1280, 800], [360, 500], [412, 430], [360, 450], [412, 400], [360, 356], [320, 568]];

async function checkTargets(page, selector, size) {
  const boxes = await page.locator(selector).evaluateAll((list) => list.filter((el) => el.offsetParent !== null).map((el) => {
    const b = el.getBoundingClientRect();
    return { w: b.width, h: b.height, left: b.left, right: b.right, id: el.id || el.className };
  }));
  expect(boxes.length, `${size}: ${selector}`).toBeGreaterThan(0);
  for (const b of boxes) {
    expect(b.w, `${size} ${b.id}`).toBeGreaterThanOrEqual(44);
    expect(b.h, `${size} ${b.id}`).toBeGreaterThanOrEqual(44);
    expect(b.left, `${size} ${b.id}`).toBeGreaterThanOrEqual(0);
    expect(b.right, `${size} ${b.id}`).toBeLessThanOrEqual(Number(size.split("x")[0]) + 0.5);
  }
}

const noSideScroll = (page, id) => page.locator(`#${id}`).evaluate((el) => el.scrollWidth <= el.clientWidth + 0.5);

test("C6 fit (Phase 5): the Levels screen, the level-complete screen, Settings and the start screen fit at every agreed size, every target at least 44 by 44, the last one reachable", async ({ page }) => {
  test.setTimeout(180_000);
  for (const [width, height] of SIZES) {
    const size = `${width}x${height}`;
    await page.setViewportSize({ width, height });
    await at(page, WEDNESDAY);
    await openWith(page, { [LEVELS_KEY]: { ...progress(WEEK, [[1, 1], [1, 2], [1, 3]]), backs: 2, levels: 2 } }); // (Phase 6 edit: four boards a level)
    await checkTargets(page, ".start .big-button", size);
    await openLevels(page);
    await checkTargets(page, ".board-button, #back", size);
    expect(await noSideScroll(page, "levels"), size).toBe(true);
    const last = boardButton(page, 4, 4); // (Phase 6 edit: four boards a level)
    await last.scrollIntoViewIfNeeded();
    const box = await last.boundingBox();
    expect(box.y + box.height, `${size}: the last board can be reached`).toBeLessThanOrEqual(height + 0.5);
    // the level-complete screen
    await finishBoard(page, WEEK, 1, 4); // (Phase 6 edit: four boards a level)
    await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
    await checkTargets(page, "#level-done .big-button", size);
    expect(await noSideScroll(page, "level-done"), size).toBe(true);
    await page.locator("#back-to-levels").scrollIntoViewIfNeeded();
    const done = await page.locator("#back-to-levels").boundingBox();
    expect(done.y + done.height, `${size}: Back to levels can be reached`).toBeLessThanOrEqual(height + 0.5);
    await page.locator("#back-to-levels").click();
    await page.locator("#back").click();
    // Settings
    await page.locator("#open-settings").click();
    await checkTargets(page, "label.option, label.back-choice", size);
    expect(await noSideScroll(page, "settings"), size).toBe(true);
    const names = await page.locator("label.option .choice-name, label.back-choice .choice-name").evaluateAll((list) => list.filter((el) => el.scrollWidth > el.clientWidth + 0.5).map((el) => el.textContent));
    expect(names, `${size}: every name on one line, whole`).toEqual([]);
    const lastChoice = page.locator("label.option").last();
    await lastChoice.scrollIntoViewIfNeeded();
    const lc = await lastChoice.boundingBox();
    expect(lc.y + lc.height, `${size}: the last table can be reached`).toBeLessThanOrEqual(height + 0.5);
  }
});

test("C6 fit (Phase 5): a level game's line and its buttons' words stay on one line at 320, 360, 390 and 412 wide", async ({ page }) => {
  for (const width of [320, 360, 390, 412]) {
    await page.setViewportSize({ width, height: 800 });
    await at(page, WEDNESDAY);
    await openWith(page, { [STYLE_KEY]: { version: 1, theme: "day", back: "blue", table: "green" }, [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3], [2, 4]]) }); // (Phase 6 edit: four boards a level)
    await openLevels(page);
    await boardButton(page, 3, 3).click();
    await expect(page.locator("#head-title")).toHaveText("Level 3: Afternoon, board 3 of 3");
    const fits = await page.evaluate(() => {
      const t = document.getElementById("head-title");
      const c = document.getElementById("cards-left");
      return { title: t.scrollWidth <= t.clientWidth + 0.5, inside: c.getBoundingClientRect().right <= innerWidth, words: [...document.querySelectorAll("#actions .action:not([hidden]) .action-words")].every((w) => w.scrollWidth <= w.clientWidth + 0.5 && w.getBoundingClientRect().height < 24) };
    });
    expect(fits, `${width}`).toEqual({ title: true, inside: true, words: true });
  }
});

// ---- C7: fireworks ----

test("C7 fireworks (Phase 5): a small show for a board won, a bigger one for a level, the full show for the week; never in the way of a tap; a tap ends it and still does what it was aimed at", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, {});
  await finishBoard(page, WEEK, 1, 1);
  await expect(page.locator("#fireworks")).toHaveAttribute("data-kind", "board");
  await expect(page.locator("#fireworks")).toBeVisible();
  expect(await page.locator("#fireworks").evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  // the small show ends by itself after 1.2 s
  await expect(page.locator("#fireworks")).toBeHidden({ timeout: 2000 });
  // a tap during a show ends it, and the tap goes where it was aimed (Next board)
  await finishBoard(page, WEEK, 1, 2);
  await expect(page.locator("#fireworks")).toHaveAttribute("data-kind", "board");
  await page.locator("#next-board").click();
  await expect(page.locator("#fireworks")).toBeHidden({ timeout: 300 });
  await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 1, 3)));
  // (Phase 6 edit) the third board's small show, then the level's show over the level-complete screen after the level board
  await finishBoard(page, WEEK, 1, 3);
  await expect(page.locator("#fireworks")).toHaveAttribute("data-kind", "board");
  await finishBoard(page, WEEK, 1, 4);
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  await expect(page.locator("#fireworks")).toHaveAttribute("data-kind", "level");
  await expect(page.locator("#fireworks")).toBeHidden({ timeout: 3500 });
  // the week's full show, with the table
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LEVELS_KEY, progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3], [2, 4], [3, 1], [3, 2], [3, 3], [3, 4], [4, 1], [4, 2], [4, 3]])]); // (Phase 6 edit: four boards a level)
  await finishBoard(page, WEEK, 4, 4);
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  await expect(page.locator("#fireworks")).toHaveAttribute("data-kind", "week");
  await expect(page.locator("#done-lines [data-line=\"week\"]")).toHaveText(LEVEL_DONE.weekDone);
  await expect(page.locator("#done-lines [data-line=\"table\"]")).toHaveText(fill(LEVEL_DONE.newTable, { name: "Deep blue" }));
  await expect(page.locator("#done-lines [data-line=\"table-settings\"]")).toHaveText(LEVEL_DONE.inSettings); // (after the fresh review)
  await expect(page.locator("#next-level")).toBeHidden();
  await page.waitForTimeout(2600);
  await expect(page.locator("#fireworks")).toHaveAttribute("data-kind", "week"); // still going at 2.6 s
  await page.mouse.click(5, 5); // a tap anywhere ends it, at once (the show would go on to 5 s)
  await expect(page.locator("#fireworks")).toBeHidden({ timeout: 300 });
  // free play keeps its own win: no fireworks
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1)) });
  await move(page, DEAL6_LINE.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await page.waitForTimeout(600);
  await expect(page.locator("#fireworks")).toBeHidden();
});

test("C7 fireworks (Phase 5): with reduced motion there are no fireworks, only a soft gold glow that fades in and out once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  await finishBoard(page, WEEK, 1, 4); // (Phase 6 edit: four boards a level)
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  await expect(page.locator("#glow")).toHaveAttribute("data-kind", "level");
  await expect(page.locator("#glow")).toBeVisible();
  await expect(page.locator("#fireworks")).toBeHidden();
  expect(await page.locator("#glow").evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  const glow = await page.locator("#glow").evaluate((el) => {
    const a = el.getAnimations()[0];
    return { duration: a.effect.getTiming().duration, keyframes: a.effect.getKeyframes().map((k) => [k.computedOffset, Number(k.opacity)]) };
  });
  expect(glow.duration).toBe(1500);
  expect(glow.keyframes.map(([o, v]) => [Math.round(o * 1500), v])).toEqual([[0, 0], [400, 1], [800, 1], [1500, 0]]);
  await expect(page.locator("#glow")).toBeHidden({ timeout: 2500 });
});

test("C7 fireworks (Phase 5): measured frame by frame, no show flashes more than three times in any second, nothing near-white covers more than 5 per cent, no saturated red", async ({ page }) => {
  test.setTimeout(120_000);
  await openWith(page, {});
  const result = await page.evaluate(async () => {
    const { SHOWS, drawFrame, COLOURS } = await import("./js/fireworks.js");
    const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const felt = [0x2a / 255, 0x73 / 255, 0x39 / 255]; // the lightest felt, under the canvas
    const out = {};
    for (const [w, h] of [[412, 915], [1280, 800]]) {
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const ww = Math.min(341, w);
      const wh = Math.min(256, h);
      for (const kind of Object.keys(SHOWS)) {
        const frames = Math.ceil((SHOWS[kind].length / 1000) * 60) + 30; // and half a second after
        const series = []; // per window, the mean relative luminance of each frame
        let whitest = 0;
        for (let f = 0; f < frames; f += 1) {
          drawFrame(ctx, kind, (f * 1000) / 60, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          // the luminance of each pixel over the felt, summed by blocks of 16 px for the windows
          const bw = Math.ceil(w / 16);
          const bh = Math.ceil(h / 16);
          const blocks = new Float64Array(bw * bh);
          let white = 0;
          for (let y = 0; y < h; y += 1) {
            for (let x = 0; x < w; x += 1) {
              const i = (y * w + x) * 4;
              const a = data[i + 3] / 255;
              const r = (data[i] / 255) * a + felt[0] * (1 - a);
              const g = (data[i + 1] / 255) * a + felt[1] * (1 - a);
              const b = (data[i + 2] / 255) * a + felt[2] * (1 - a);
              const l = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
              if (l > 0.9) white += 1;
              blocks[Math.floor(y / 16) * bw + Math.floor(x / 16)] += l;
            }
          }
          whitest = Math.max(whitest, white / (w * h));
          const means = [];
          for (let by = 0; by + wh / 16 <= bh; by += 2) {
            for (let bx = 0; bx + ww / 16 <= bw; bx += 2) {
              let sum = 0;
              for (let y = by; y < by + Math.floor(wh / 16); y += 1) for (let x = bx; x < bx + Math.floor(ww / 16); x += 1) sum += blocks[y * bw + x];
              means.push(sum / (Math.floor(wh / 16) * Math.floor(ww / 16) * 256));
            }
          }
          series.push(means);
        }
        // WCAG 2.3.1 (general flash): a flash is a pair of opposing changes in relative luminance of 10
        // per cent or more of the brighter, where the darker is below 0.80. Count the changes between the
        // turning points of each window's series, and the most flashes in any 60 frames.
        let most = 0;
        for (let k = 0; k < series[0].length; k += 1) {
          const values = series.map((m) => m[k]);
          const turns = [];
          let last = values[0];
          let lastAt = 0;
          let dir = 0;
          for (let i = 1; i < values.length; i += 1) {
            const d = values[i] - last;
            if (Math.abs(d) < 1e-9) continue;
            const nd = Math.sign(d);
            if (dir !== 0 && nd !== dir) turns.push([lastAt, last]);
            dir = nd;
            last = values[i];
            lastAt = i;
          }
          turns.push([lastAt, last]);
          const changes = [];
          let prev = [0, values[0]];
          for (const t of turns) {
            const [hi, lo] = [Math.max(prev[1], t[1]), Math.min(prev[1], t[1])];
            if (hi - lo >= 0.1 * hi && lo < 0.8 && hi - lo >= 0.1) changes.push(t[0]);
            prev = t;
          }
          for (let i = 0; i < changes.length; i += 1) {
            const inSecond = changes.filter((c) => c >= changes[i] && c < changes[i] + 60).length;
            most = Math.max(most, Math.floor(inSecond / 2));
          }
        }
        out[`${kind} ${w}x${h}`] = { flashes: most, whitest };
      }
    }
    // no colour is saturated red (WCAG's red flash: R / (R + G + B) of 0.8 or more)
    const red = COLOURS.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))).filter(([r, g, b]) => r / (r + g + b) >= 0.8);
    return { out, red, lengths: Object.fromEntries(Object.entries(SHOWS).map(([k, v]) => [k, v.length])) };
  });
  expect(result.lengths).toEqual({ board: 1200, level: 2500, week: 5000 });
  for (const [name, { flashes, whitest }] of Object.entries(result.out)) {
    expect(flashes, `${name}: flashes in any second`).toBeLessThanOrEqual(3);
    expect(whitest, `${name}: share of near-white`).toBeLessThanOrEqual(0.05);
  }
  expect(result.red).toEqual([]);
  console.log(`flash measurement: ${JSON.stringify(result.out)}`);
});

// ---- C8: the backs, the policy ----

test("C8 backs (Phase 5): every back reads on a 32x48 face-down card and in the stock's fan (drawn, not blank, unlike the felt and our blue back); no policy violation, no request to another site", async ({ page, context, baseURL }) => {
  test.setTimeout(120_000);
  const outside = [];
  const violations = [];
  context.on("request", (r) => {
    if (new URL(r.url()).origin !== new URL(baseURL).origin) outside.push(r.url());
  });
  await context.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`)));
  page.on("console", (m) => m.text().startsWith("CSP:") && violations.push(m.text()));
  await page.setViewportSize({ width: 360, height: 640 });
  const shot = async (locator) => {
    const png = readPng(await locator.screenshot());
    const colours = new Set();
    const sum = [0, 0, 0];
    for (let y = 0; y < png.height; y += 1) {
      for (let x = 0; x < png.width; x += 1) {
        const [r, g, b] = png.pixel(x, y);
        colours.add(`${r >> 3},${g >> 3},${b >> 3}`);
        sum[0] += r;
        sum[1] += g;
        sum[2] += b;
      }
    }
    const px = png.width * png.height;
    return { colours: colours.size, mean: sum.map((v) => v / px) };
  };
  const backed = (back) => ({ [STYLE_KEY]: { version: 1, theme: "mountain", back, table: "green" }, [LEVELS_KEY]: { ...progress(WEEK, []), backs: 4, levels: 4 }, [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 2)) });
  await at(page, WEDNESDAY);
  await openWith(page, backed("blue"));
  const down = page.locator('#table .slot[data-face="down"]').first();
  const blue = { card: await shot(down), fan: await shot(page.locator("#stock")) };
  for (const back of BACKS.slice(1)) {
    await openWith(page, backed(back));
    await expect(page.locator("body")).toHaveAttribute("data-back", back);
    const card = await down.boundingBox();
    expect([Math.round(card.width), Math.round(card.height)]).toEqual([32, 48]);
    await expect(down.locator("image")).toHaveAttribute("href", backFile(back));
    await page.waitForFunction(() => document.querySelector('#table .slot[data-face="down"] image') !== null);
    await page.waitForTimeout(100);
    const a = await shot(down);
    const f = await shot(page.locator("#stock"));
    const far = (x, y) => Math.max(...x.mean.map((v, i) => Math.abs(v - y.mean[i])));
    expect(a.colours, `${back} at 32x48: drawn`).toBeGreaterThan(12);
    expect(far(a, blue.card), `${back} differs from the blue back`).toBeGreaterThan(8);
    expect(f.colours, `${back} in the fan`).toBeGreaterThan(12);
    expect(far(f, blue.fan), `${back}'s fan differs from the blue fan`).toBeGreaterThan(8);
    const edge = await page.locator("#stock .stock-edge").first().evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(edge).toContain(backFile(back));
  }
  expect(violations).toEqual([]);
  expect(outside).toEqual([]);
});

// ---- C9: the words; addenda: Statistics ----

test("C9 words (Phase 5): no screen says challenge, event, badge or quest, or shows a clock", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  const texts = [await page.locator("body").innerText()];
  await openLevels(page);
  texts.push(await page.locator("body").innerText());
  await finishBoard(page, WEEK, 1, 4); // (Phase 6 edit: four boards a level)
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  texts.push(await page.locator("body").innerText());
  await page.locator("#back-to-levels").click();
  await boardButton(page, 2, 1).click();
  texts.push(await page.locator("body").innerText());
  await page.locator("#back").click();
  await page.locator("#back").click();
  await page.locator("#open-settings").click();
  texts.push(await page.locator("body").innerText());
  await page.locator("#back").click();
  await page.locator("#open-stats").click();
  texts.push(await page.locator("body").innerText());
  for (const t of texts) {
    expect(t).not.toMatch(/challenge|\bevents?\b|\bbadges?\b|\bquests?\b|achievement|winnable|solvable/i);
    expect(t).not.toMatch(/\b\d{1,2}:\d\d\b/);
  }
});

test("Addenda (Phase 5): Statistics shows free play's won and lost, the levels' boards won and lost, levels and weeks, the level totals, and the scores on the new scale with the bands and the longest run", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1), { id: "0f0f0f0f" }) });
  await move(page, DEAL6_LINE.at(-1));
  await expect(table(page)).toHaveAttribute("data-state", "won");
  await page.locator("#back").click();
  for (const b of [1, 2, 3, 4]) { // (Phase 6 edit: four boards a level)
    await finishBoard(page, WEEK, 1, b);
    await page.locator(b === 4 ? "#back-to-levels" : "#to-levels").click();
  }
  const losing = losingMoves(boardDeal(WEEK, 2, 1));
  await finishBoard(page, WEEK, 2, 1, losing, "0e0e0e0e");
  await expect(table(page)).toHaveAttribute("data-state", "lost");
  await page.locator("#to-levels").click();
  await page.locator("#back").click();
  await page.locator("#open-stats").click();
  const rows = (id) => page.locator(`#${id} .stats-row`).evaluateAll((list) => list.map((r) => [r.dataset.row, r.querySelector("dt").textContent, r.querySelector("dd").textContent]));
  expect((await rows("stats-rows")).slice(0, 3)).toEqual([["played", STATS.played, "1"], ["won", STATS.won, "1"], ["lost", STATS.lost, "0"]]);
  const level1 = [1, 2, 3].map((b) => scoreFor(WEEK, 1, b));
  const total = level1.reduce((a, b) => a + b, 0);
  await expect(page.locator("#stats-levels-group")).toHaveText(STATS.levels);
  expect(await rows("stats-levels-rows")).toEqual([
    ["boards-played", STATS.boardsPlayed, "5"], // (Phase 6 edit: four boards a level)
    ["boards-won", STATS.boardsWon, "4"],
    ["boards-lost", STATS.boardsLost, "1"],
    ["levels", STATS.levelsFinished, "1"],
    ["weeks", STATS.weeksDone, "0"],
    ["best-total", STATS.bestTotal, n(total)],
    ["reached", STATS.reached, total >= 60000 ? "1" : "0"],
    ["week-1", fill(STATS.levelThisWeek, { name: "Foothills" }), n(total)],
  ]);
  await expect(page.locator("#stats-levels-note")).toHaveText(STATS.milestones);
  // (Phase 6 edit) the level board's game is scored too, but never in the level total
  const games = [scoreOf(Game.fromDeal(6, DEAL6_LINE)), ...level1, scoreFor(WEEK, 1, 4), scoreOf(Game.fromDeal(boardDeal(WEEK, 2, 1), losing))];
  const streaks = [longestStreak(Game.fromDeal(6, DEAL6_LINE)), ...[1, 2, 3, 4].map((b) => longestStreak(Game.fromDeal(boardDeal(WEEK, 1, b), lineFor(WEEK, 1, b)))), longestStreak(Game.fromDeal(boardDeal(WEEK, 2, 1), losing))];
  await expect(page.locator("#stats-scores-group")).toHaveText(STATS.scores);
  expect(await rows("stats-scores-rows")).toEqual([
    ["score-best", STATS.best, n(Math.max(...games))],
    ["score-average", STATS.average, n(Math.round(games.reduce((a, b) => a + b, 0) / games.length))],
    ["scored", STATS.gamesScored, "6"], // (Phase 6 edit: four boards a level)
    ["streak", STATS.streak, String(Math.max(...streaks))],
    ...[20000, 40000, 60000].map((band) => [`band-${band}`, fill(STATS.band, { n: n(band) }), String(games.filter((g) => g >= band).length)]),
  ]);
  await expect(page.locator("#stats-scores-note")).toHaveText(STATS.newScoring);
  // the rows fit at 320 wide, each on its line
  await page.setViewportSize({ width: 320, height: 568 });
  const tight = await page.locator(".stats-row").evaluateAll((list) => list.filter((r) => r.scrollWidth > r.clientWidth + 0.5).map((r) => r.dataset.row));
  expect(tight).toEqual([]);
});

test("Addendum 1 (Phase 5): the level-complete screen says the back, the XP, the board's score and the level's total as plain facts; later weeks say the back was unlocked before", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  await finishBoard(page, WEEK, 1, 4); // (Phase 6 edit: four boards a level)
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  const total = [1, 2, 3].map((b) => scoreFor(WEEK, 1, b)).reduce((a, b) => a + b, 0);
  await expect(page.locator("#done-title")).toHaveText(fill(LEVEL_DONE.title, { n: 1, name: "Foothills" }));
  await expect(page.locator("#done-back image")).toHaveAttribute("href", backFile("mountain-1"));
  expect(await page.locator("#done-lines p").allTextContents()).toEqual([
    fill(LEVEL_DONE.newBack, { name: "Foothills" }),
    LEVEL_DONE.inSettings, // (after the fresh review)
    fill(LEVEL_DONE.everyTheme, { n: 1 }),
    fill(LEVEL_DONE.xp, { n: "5,000" }),
    fill(LEVEL_DONE.levelBoardScore, { name: "Foothills", n: n(scoreFor(WEEK, 1, 4)) }), // (Phase 6 edit, the owner's correction)
    fill(LEVEL_DONE.levelTotal, { n: n(total) }),
  ]);
  await expect(page.locator("#next-level")).toHaveText(LEVEL_DONE.nextLevel);
  await page.locator("#next-level").click();
  await expect(page.locator("#head-title")).toHaveText(fill(LEVELS.gameTitle, { n: 2, name: "Valley", b: 1 }));
  // a later week: the back was unlocked before
  await at(page, "2027-01-13T12:00:00Z");
  // (Phase 6 edit) the back unlocked in week 3, level 1 finished then; this week's three boards won
  await openWith(page, { [LEVELS_KEY]: { ...progress(4, [[1, 1], [1, 2], [1, 3]]), backs: 1, levels: 1, backWeeks: [3, null, null, null] } });
  await finishBoard(page, 4, 1, 4);
  await expect(page.locator("#done-lines [data-line=\"back\"]")).toHaveText(LEVEL_DONE.hadBack);
  await expect(page.locator("#done-lines [data-line=\"every-theme\"]")).toHaveCount(0);
});

test("C2 levels (Phase 5): free play is exactly as it was: Play deals from the list and Continue returns to free play's game, never to a level board", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, { [LEVEL_GAME_KEY]: levelRecord(WEEK, 1, 1, [TURN]) });
  await expect(page.locator("#play")).toHaveText("Play");
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  await expect(page.locator("body")).toHaveAttribute("data-kind", "free");
  await expect(page.locator("#new-game")).toHaveText("New game");
  await playMoves(page, [TURN]);
  await page.locator("#back").click();
  await expect(page.locator("#play")).toHaveText("Continue");
  await openLevels(page);
  await boardButton(page, 1, 1).click();
  await expect(table(page)).toHaveAttribute("data-moves", "1");
  await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 1, 1)));
  await page.locator("#back").click();
  await page.locator("#back").click();
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  await settled(page);
});

// ---- After the Phase 5 fresh review ----

test("Fix 1 (Phase 5 fresh review): a won level board stays counted once after 20 free play games and a reload: the XP and the Scores do not change", async ({ page }) => {
  test.setTimeout(120_000);
  await at(page, WEDNESDAY);
  await openWith(page, {});
  await finishBoard(page, WEEK, 1, 1);
  await expect(table(page)).toHaveAttribute("data-state", "won");
  await page.locator("#to-levels").click();
  await page.locator("#back").click();
  await page.locator("#play").click();
  for (let i = 0; i < 20; i += 1) {
    await expect(table(page)).toHaveAttribute("data-moves", "0");
    await playMoves(page, [TURN]);
    await page.locator("#new-game").click();
    await page.locator("#confirm-yes").click();
  }
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  expect((await readJson(page, "family-solitaire:stats")).free.played).toBe(20);
  const before = { score: await read(page, SCORE_KEY), scoring: await read(page, SCORING_KEY), levels: await read(page, LEVELS_KEY) };
  expect(JSON.parse(before.scoring).scored).toBe(21);
  expect(JSON.parse(before.score).counted).not.toContain("5eed1103"); // the board's id has left the score store's list
  for (let i = 0; i < 2; i += 1) {
    await page.reload();
    await expect(page.locator("#xp")).toHaveAttribute("data-xp", String(JSON.parse(before.score).xp));
    expect({ score: await read(page, SCORE_KEY), scoring: await read(page, SCORING_KEY), levels: await read(page, LEVELS_KEY) }).toEqual(before);
  }
});

test("Fix 1 (Phase 5 fresh review): a finished free play game stays counted once after 20 level games and a reload", async ({ page }) => {
  await at(page, WEDNESDAY);
  const free = record(6, DEAL6_LINE, { id: "0f0f0f0f", result: "won", version: 2, fromList: true });
  const levelIds = Array.from({ length: 20 }, (_, i) => `1e7e1${String(i).padStart(3, "0")}`);
  const items = {
    [GAME_KEY]: free,
    "family-solitaire:stats": { version: 1, free: { played: 1, won: 1, lost: 0, fewestMoves: DEAL6_LINE.length, wonClean: 1 }, lastCounted: "0f0f0f0f" },
    [SCORE_KEY]: { version: 1, xp: 13_900 + 20 * 100, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: levelIds },
    [SCORING_KEY]: { version: 1, best: 13_900, total: 13_900 + 20 * 100, scored: 21, streak: 9, bands: [0, 0, 0], lastFree: "0f0f0f0f", lastLevel: levelIds.at(-1) },
    [LEVELS_KEY]: { ...progress(WEEK, []), games: { played: 20, won: 0, lost: 20, fewestMoves: null, wonClean: 0 }, counted: levelIds },
  };
  await openWith(page, items);
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  for (let i = 0; i < 2; i += 1) {
    for (const key of [SCORE_KEY, SCORING_KEY, "family-solitaire:stats", LEVELS_KEY]) expect(await readJson(page, key), key).toEqual(items[key]);
    await page.reload();
  }
  await expect(page.locator("#xp-text")).toHaveText("15,900 XP");
});

test("Fix 2 (Phase 5 fresh review): a week's store with ticks and a won level game of that week, opened in the next week: the Levels screen says a new week has begun", async ({ page }) => {
  await at(page, "2027-01-12T09:00:00Z"); // Tuesday of week 4
  const won = levelRecord(WEEK, 1, 2, lineFor(WEEK, 1, 2), { id: "2b2b2b2b", result: "won" });
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1]]), [LEVEL_GAME_KEY]: won });
  expect((await readJson(page, LEVELS_KEY)).week).toBe(3); // counting it did not move the store
  await openLevels(page);
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  await expect(page.locator("#levels-new-week")).toBeVisible();
  const store = await readJson(page, LEVELS_KEY);
  expect(store.week).toBe(4);
  expect(store.boards).toEqual(Array(16).fill(false)); // (Phase 6 edit: four boards a level)
  expect(store.games).toMatchObject({ played: 1, won: 1 });
  await page.locator("#back").click();
  await openLevels(page);
  await expect(page.locator("#levels-new-week")).toBeHidden(); // said once
});

test("Fix 3 (Phase 5 fresh review): after the week's end, Restart, Try again, Next board and Next level go to the Levels screen and its new-week words, never to another board", async ({ page }) => {
  const sunday = "2027-01-10T23:50:00Z";
  const monday = "2027-01-11T00:05:00Z";
  // Restart with a game going: no question, no new game
  await at(page, sunday);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4]]) }); // (Phase 6 edit: four boards a level)
  await openLevels(page);
  await boardButton(page, 2, 1).click();
  await playMoves(page, [TURN]);
  await at(page, monday);
  await page.locator("#new-game").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  await expect(page.locator(".level-row[data-level=\"2\"]")).toHaveAttribute("data-state", "locked");
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull(); // the unfinished board of the closed week went quietly
  // Restart's question asked before midnight and answered after it
  await at(page, sunday);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4]]) }); // (Phase 6 edit: four boards a level)
  await openLevels(page);
  await boardButton(page, 2, 1).click();
  await playMoves(page, [TURN]);
  await page.locator("#new-game").click();
  await expect(page.locator("#status")).toHaveText(LEVELS.confirmRestart);
  await at(page, monday);
  await page.locator("#confirm-yes").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator(".level-row[data-level=\"2\"]")).toHaveAttribute("data-state", "locked");
  // another board's question asked before midnight and answered after it: level 2 is not open now
  await at(page, sunday);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4]]) }); // (Phase 6 edit: four boards a level)
  await openLevels(page);
  await boardButton(page, 2, 1).click();
  await playMoves(page, [TURN]);
  await page.locator("#back").click();
  await boardButton(page, 2, 2).click();
  await expect(page.locator("#levels-confirm")).toBeVisible();
  await at(page, monday);
  await page.locator("#levels-confirm-yes").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator(".level-row[data-level=\"2\"]")).toHaveAttribute("data-state", "locked");
  expect(await read(page, LEVEL_GAME_KEY)).toBeNull();
  // Try again after a loss before midnight
  await at(page, sunday);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3], [1, 4]]) }); // (Phase 6 edit: four boards a level)
  const losing = losingMoves(boardDeal(WEEK, 2, 1));
  await finishBoard(page, WEEK, 2, 1, losing, "3c3c3c3c");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-lost");
  await at(page, monday);
  await page.locator("#try-again").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  expect((await readJson(page, LEVEL_GAME_KEY)).result).toBe("lost"); // no new game was started
  // Next board after a win before midnight
  await at(page, sunday);
  await openWith(page, {});
  await finishBoard(page, WEEK, 1, 1);
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-won");
  await at(page, monday);
  await page.locator("#next-board").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator("#levels-new-week")).toHaveText(LEVELS.newWeek);
  // Next level from the level-complete screen: level 2 is not open in the new week
  await at(page, sunday);
  await openWith(page, { [LEVELS_KEY]: progress(WEEK, [[1, 1], [1, 2], [1, 3]]) });
  await finishBoard(page, WEEK, 1, 4); // (Phase 6 edit: four boards a level)
  await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
  await at(page, monday);
  await page.locator("#next-level").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "levels");
  await expect(page.locator(".level-row[data-level=\"2\"]")).toHaveAttribute("data-state", "locked");
  expect((await readJson(page, LEVEL_GAME_KEY)).level).toBe(1);
});

test("Fixes 6 and 7 (Phase 5 fresh review): Statistics shows the total XP when only level games were played; This board shows only while its week lasts", async ({ page }) => {
  await at(page, WEDNESDAY);
  await openWith(page, {});
  await finishBoard(page, WEEK, 1, 1);
  await page.locator("#to-levels").click();
  await page.locator("#back").click();
  await page.locator("#open-stats").click();
  await expect(page.locator("#stats-none")).toBeVisible();
  await expect(page.locator("#stats-rows")).toBeHidden();
  const xp = (await readJson(page, SCORE_KEY)).xp;
  expect(xp).toBe(scoreFor(WEEK, 1, 1));
  await expect(page.locator('#stats-scores-rows [data-row="xp"] dt')).toHaveText(STATS.xp);
  await expect(page.locator('#stats-scores-rows [data-row="xp"] dd')).toHaveText(n(xp));
  expect(await page.locator('[data-row="xp"]:visible').count()).toBe(1); // shown once
  await expect(page.locator("#stats-board-group")).toHaveText(STATS.thisBoard);
  await expect(page.locator("#stats-board-group")).toBeVisible();
  // in the next week last week's board is not shown as this week's
  await at(page, "2027-01-12T09:00:00Z");
  await page.reload();
  await page.locator("#open-stats").click();
  await expect(page.locator("#stats-board-group")).toBeHidden();
  await expect(page.locator("#stats-board-rows")).toBeHidden();
  // with free play games, the total XP is in free play's rows, as before, and only there
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1)) });
  await move(page, DEAL6_LINE.at(-1));
  await page.locator("#finished-stats").click();
  await expect(page.locator('#stats-rows [data-row="xp"]')).toBeVisible();
  expect(await page.locator('[data-row="xp"]:visible').count()).toBe(1);
});
