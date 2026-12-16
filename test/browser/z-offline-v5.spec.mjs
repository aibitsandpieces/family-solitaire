// Phase 6, item 6 (Q24): a player on Version 5 (the release merged at f9665b8, taken from git) gets
// Version 6 the agreed way: "Version 6 is ready." and "Use it now" on the start screen. Everything saved
// is kept byte for byte (Version 5's levels progress this week and its level game in progress included),
// this week's Version 5 progress shows in Version 6 (a level Version 5 finished as Finished), the new keys
// are written only once something changes, and Version 5's two keys are never written. Then, with no
// internet, the level game goes on and is won, then board 3 and the level board: the level is finished
// offline.
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PUBLIC_DIR } from "../../scripts/build-sw.mjs";
import { Game } from "../../public/js/rules.js";
import { dealPosition, solve } from "../../public/js/solver.js";
import { scoreOf } from "../../public/js/score.js";
import { boardDeal } from "../../public/js/levels.js";
import { RELEASE } from "../../public/js/version.js";
import { versionLine } from "../../public/js/version-line.js";
import { DEAL6_LINE, GAME_KEY, PREFS_KEY, SCORE_KEY, STATS_KEY, openWith, playMoves, record, table } from "./helpers.mjs";
import { ownServer, storageSnapshot, workerInCharge } from "./offline-helpers.mjs";

const VERSION_5 = "f9665b8"; // Phase 5 merged into main: Version 5, 15 December 2026
const LOOK_KEY = "family-solitaire:look";
const STYLE_KEY = "family-solitaire:style";
const SCORING_KEY = "family-solitaire:scoring";
const V5_LEVELS = "family-solitaire:levels";
const V5_GAME = "family-solitaire:level-game";
const LEVELS_KEY = "family-solitaire:levels-2";
const LEVEL_GAME_KEY = "family-solitaire:level-game-2";
const WEDNESDAY = "2027-01-06T12:00:00Z"; // week 3
const WEEK = 3;
const lineFor = (level, board) => solve(dealPosition(boardDeal(WEEK, level, board))).line;
const scoreFor = (level, board) => scoreOf(Game.fromDeal(boardDeal(WEEK, level, board), lineFor(level, board)));

let root;
let versionFive;
let v5Levels;
let v5Storage;
test.beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "family-solitaire-v5-"));
  const repo = new URL("../../", import.meta.url).pathname;
  const tar = join(root, "v5.tar");
  execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, VERSION_5, "public"], { cwd: repo });
  execFileSync("tar", ["-xf", tar, "-C", root]);
  versionFive = join(root, "public");
  v5Levels = await import(pathToFileURL(join(versionFive, "js", "levels.js")).href);
  v5Storage = await import(pathToFileURL(join(versionFive, "js", "storage.js")).href);
});
test.afterAll(() => rmSync(root, { recursive: true, force: true }));

const OLD_STATS = { version: 1, free: { played: 2, won: 1, lost: 1, fewestMoves: 50, wonClean: 0 }, lastCounted: "aaaaaaab" };
const OLD_SCORES = { version: 1, xp: 20_600, free: { bestScore: 500, scoreTotal: 600, scored: 2 }, counted: ["aaaaaaaa", "aaaaaaab"] };
const OLD_PREFS = { version: 1, winnableOnly: true, nextIndex: 4 };
const OLD_LOOK = { version: 1, layout: "classic", deck: "traditional" };
const OLD_STYLE = { version: 1, theme: "seasons", back: "blue", table: "green" };
const OLD_SCORING = { version: 1, best: 20_000, total: 60_000, scored: 4, streak: 9, bands: [1, 0, 0], lastFree: null, lastLevel: "5eed2100" };

test("Q24 update (Phase 6): from Version 5 to Version 6 through \"Use it now\"; everything saved kept byte for byte, this week's Version 5 progress shown; the new keys only once used; then the level finished offline with its level board", async ({ browser }) => {
  test.setTimeout(240_000);
  // Version 5's progress this week, written by Version 5's own code: level 1 finished, level 2's first
  // board won, and its second board in progress
  let levels = v5Levels.emptyLevels(WEEK);
  for (const [level, board] of [[1, 1], [1, 2], [1, 3], [2, 1]]) levels = v5Levels.tickBoard(levels, WEEK, level, board, scoreFor(level, board)).store;
  const line22 = lineFor(2, 2);
  const levelGame = { ...v5Storage.newLevelRecord(WEEK, 2, 2, "5eed2200"), moves: line22.slice(0, 4) };
  let dir = versionFive;
  const site = await ownServer({ dir: () => dir });
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(WEDNESDAY));
  try {
    const game = record(6, DEAL6_LINE.slice(0, 3), { version: 2, id: "0000eeee", fromList: true });
    await openWith(page, {
      [STATS_KEY]: OLD_STATS, [SCORE_KEY]: OLD_SCORES, [PREFS_KEY]: OLD_PREFS, [LOOK_KEY]: OLD_LOOK, [STYLE_KEY]: OLD_STYLE,
      [SCORING_KEY]: OLD_SCORING, [V5_LEVELS]: levels, [V5_GAME]: levelGame, [GAME_KEY]: game,
    }, site.url);
    await workerInCharge(page);
    // Version 5's own page (it opens on the free game in progress): three boards a level, and it reads its progress
    await expect(table(page)).toHaveAttribute("data-moves", "3");
    await page.locator("#back").click();
    await page.locator("#open-levels").click();
    await expect(page.locator('.level-row[data-level="1"] .board-button')).toHaveCount(3);
    await expect(page.locator('.level-row[data-level="2"] .board-button[data-board="1"]')).toHaveAttribute("data-won", "true");
    await page.locator("#back").click();

    // Version 6 is put up; Version 5 finds it and offers it on its start screen
    dir = PUBLIC_DIR;
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect(page.locator("#update-offer")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    expect(RELEASE.number).toBe(6);
    await expect(page.locator("#update-offer-text")).toHaveText("Version 6 is ready.");
    const saved = await storageSnapshot(page);
    expect(Object.keys(saved).sort()).toEqual([GAME_KEY, LOOK_KEY, PREFS_KEY, SCORE_KEY, SCORING_KEY, STATS_KEY, STYLE_KEY, V5_GAME, V5_LEVELS].sort());
    await page.locator("#update-use").click();

    // Version 6, on the start screen, with everything saved kept exactly and no new key
    await expect(page.locator("#version-line")).toHaveText(versionLine(RELEASE), { timeout: 30_000 });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    expect(await storageSnapshot(page)).toEqual(saved);
    await expect(page.locator("#xp-text")).toHaveText("20,600 XP");
    // the free game goes on as it was
    await page.locator("#play").click();
    await expect(table(page)).toHaveAttribute("data-moves", "3");
    await page.locator("#back").click();
    // this week's progress: level 1 finished (as every finished level), level 2's board 1 won, board 2 in progress
    await page.locator("#open-levels").click();
    await expect(page.locator('.level-row[data-level="1"] .board-button')).toHaveCount(4);
    await expect(page.locator('.level-row[data-level="1"]')).toHaveAttribute("data-state", "finished");
    await expect(page.locator('.level-row[data-level="1"] .level-status')).toHaveText("Finished");
    await expect(page.locator('.level-row[data-level="1"] .board-button[data-board="4"]')).toHaveAttribute("data-won", "true");
    await expect(page.locator('.level-row[data-level="2"] .board-button[data-board="1"]')).toHaveAttribute("data-won", "true");
    await expect(page.locator('.level-row[data-level="2"] .board-button[data-board="2"]')).toHaveAttribute("data-playing", "true");
    await expect(page.locator('.level-row[data-level="1"] .level-name')).toHaveText("Level 1: Spring"); // the theme kept
    expect(await storageSnapshot(page)).toEqual(saved);
    await page.locator('.level-row[data-level="2"] .board-button[data-board="2"]').click();
    await expect(table(page)).toHaveAttribute("data-moves", "4");
    expect(await storageSnapshot(page)).toEqual(saved);

    // no internet: the level game goes on and is won, then board 3, then the level board
    await context.setOffline(true);
    await site.stop();
    await page.reload();
    await expect(page.locator("#version-line")).toHaveCount(1);
    await expect(page.locator("body")).toHaveAttribute("data-kind", "level");
    await expect(table(page)).toHaveAttribute("data-moves", "4");
    await playMoves(page, line22.slice(4));
    await expect(table(page)).toHaveAttribute("data-state", "won");
    await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-won");
    await page.locator("#next-board").click();
    await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 2, 3)));
    await playMoves(page, lineFor(2, 3));
    await expect(table(page)).toHaveAttribute("data-state", "won");
    await expect(page.locator("#actions")).toHaveAttribute("data-row", "level-board-open");
    await page.locator("#play-level-board").click();
    await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(WEEK, 2, 4)));
    await expect(page.locator("body")).toHaveAttribute("data-back", "seasons-2"); // the level's back, this board only
    await playMoves(page, lineFor(2, 4));
    await expect(page.locator("body")).toHaveAttribute("data-screen", "level-done");
    const after = await storageSnapshot(page);
    // Version 5's two keys are exactly as they were; the new keys hold the progress
    for (const key of [V5_LEVELS, V5_GAME, GAME_KEY, STATS_KEY, PREFS_KEY, LOOK_KEY, STYLE_KEY]) expect(after[key], key).toBe(saved[key]);
    const store = JSON.parse(after[LEVELS_KEY]);
    expect(store.boards.slice(0, 8)).toEqual([true, true, true, true, true, true, true, true]);
    expect(store.scores[3]).toBeNull(); // level 1's level board, finished under Version 5: no score
    expect(store.levels).toBe(levels.levels + 1);
    expect(store.backs).toBe(2);
    expect(JSON.parse(after[LEVEL_GAME_KEY])).toMatchObject({ week: WEEK, level: 2, board: 4, result: "won" });
    const gained = scoreFor(2, 2) + scoreFor(2, 3) + scoreFor(2, 4) + 5000;
    expect(JSON.parse(after[SCORE_KEY]).xp).toBe(20_600 + gained);
    await page.reload();
    await expect(page.locator("#xp-text")).toHaveText(`${(20_600 + gained).toLocaleString("en-GB")} XP`);
  } finally {
    await context.close();
    await site.stop().catch(() => null);
  }
});
