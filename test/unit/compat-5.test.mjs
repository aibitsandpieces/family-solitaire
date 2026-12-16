// Phase 5, C5 (the stores-across-versions rule): Versions 1 to 4's own storage code (from their
// commits, by git archive) may still be open in another tab, or come back for a moment while an update
// waits. Each throws away any store it cannot read, so Version 5 must only ever write what they read in
// their keys. This runs each version's storage code against everything Version 5 saves, during a level
// game and after one (the new style, levels, level game and scoring keys included, which they never
// read), and checks that nothing is deleted or changed and that they load what they know as it is.
// (Agreed edit, Phase 6: Version 5's data is now written by Version 5's own code, from its commit
// f9665b8 by git archive, since the code in public/ is Version 6's; the checks are unchanged.
// test/unit/compat-6.test.mjs does the same for what Version 6 saves.)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Version 5's own modules (filled in before the tests run)
let Game, dealPosition, solve, longestStreak, scoreOf, addLevelGame, emptyLevels, tickBoard;
let addGame, addGameXp, addScoring, addXp, emptyScoring, emptyStats;
let LEVELS_KEY, LEVEL_GAME_KEY, SCORING_KEY, STYLE_KEY, defaultPrefs, loadLevelGame, loadLevels, loadScoring, loadStyle, newGameRecord;
let newLevelRecord, saveGame, saveLevelGame, saveLevels, saveLook, savePrefs, saveScores, saveScoring, saveStats, saveStyleChoice;
const VERSION_5 = "f9665b808041cb56e4d0a5149e637b68d055e57e";

const VERSIONS = [
  ["89f94bb55046253ff3c4ffcc2353f9f3b8eb1866", "v1"],
  ["8de7475fd56f3f166d7dd2f223e19292abbff9a9", "v2"],
  ["4faf33ec34fde956bf1414973432a37df61f8d4c", "v3"],
  ["47d2bb2678d5e93614e66e8c1e29fb83428a27ff", "v4"],
];
let root;
const code = {};
before(async () => {
  root = mkdtempSync(join(tmpdir(), "family-solitaire-old-code-"));
  const repo = new URL("../../", import.meta.url).pathname;
  for (const [commit, name] of VERSIONS) {
    const tar = join(root, `${name}.tar`);
    execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, `--prefix=${name}/`, commit, "public/js"], { cwd: repo });
    execFileSync("tar", ["-xf", tar, "-C", root]);
    code[name] = await import(pathToFileURL(join(root, name, "public/js/storage.js")).href);
  }
  const tar = join(root, "v5.tar");
  execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, "--prefix=v5/", VERSION_5, "public/js"], { cwd: repo });
  execFileSync("tar", ["-xf", tar, "-C", root]);
  const v5 = async (file) => import(pathToFileURL(join(root, "v5", "public/js", file)).href);
  ({ Game } = await v5("rules.js"));
  ({ dealPosition, solve } = await v5("solver.js"));
  ({ longestStreak, scoreOf } = await v5("score.js"));
  ({ addLevelGame, emptyLevels, tickBoard } = await v5("levels.js"));
  ({ addGame, addGameXp, addScoring, addXp, emptyScoring, emptyStats } = await v5("stats.js"));
  ({
    LEVELS_KEY, LEVEL_GAME_KEY, SCORING_KEY, STYLE_KEY, defaultPrefs, loadLevelGame, loadLevels, loadScoring, loadStyle, newGameRecord,
    newLevelRecord, saveGame, saveLevelGame, saveLevels, saveLook, savePrefs, saveScores, saveScoring, saveStats, saveStyleChoice,
  } = await v5("storage.js"));
  LINE6 = solve(dealPosition(6)).line;
});
after(() => rmSync(root, { recursive: true, force: true }));

function memory() {
  const items = new Map();
  const removed = [];
  return {
    items,
    removed,
    getItem: (k) => (items.has(k) ? items.get(k) : null),
    setItem: (k, v) => items.set(k, String(v)),
    removeItem: (k) => {
      removed.push(k);
      items.delete(k);
    },
  };
}

let LINE6;

// Everything Version 5 writes, through Version 5's own code: a free play game (finished), the
// statistics, the old score store (only its XP grows), the new scale's store, prefs, the look, the
// style, the levels' progress (level 1 finished) and a level game (in progress, or just won).
function savedByVersion5({ finished }) {
  const store = memory();
  const free = { ...newGameRecord(6, "0badc0de", true), moves: LINE6, result: "won" };
  saveGame(store, free);
  savePrefs(store, { ...defaultPrefs(), nextIndex: 3 });
  saveLook(store, { version: 1, layout: "compact", deck: "traditional" });
  const freeScore = scoreOf(Game.fromDeal(6, LINE6));
  const stats = addGame(emptyStats(), free);
  let scores = addGameXp({ version: 1, xp: 600, free: { bestScore: 500, scoreTotal: 600, scored: 2 }, counted: ["aaaaaaaa"] }, free, freeScore);
  let scoring = addScoring(emptyScoring(), free, freeScore, longestStreak(Game.fromDeal(6, LINE6)), "free");
  saveStyleChoice(store, { theme: "seasons" });
  saveStyleChoice(store, { back: "seasons-1" });
  let levels = emptyLevels(3);
  for (const board of [1, 2, 3]) {
    const deal = newLevelRecord(3, 1, board, `0000000${board}`).deal;
    const line = solve(dealPosition(deal)).line;
    const rec = { ...newLevelRecord(3, 1, board, `0000000${board}`), moves: line, result: "won" };
    const s = scoreOf(Game.fromDeal(deal, line));
    levels = addLevelGame(levels, rec);
    const tick = tickBoard(levels, 3, 1, board, s);
    levels = tick.store;
    scores = addXp(addGameXp(scores, rec, s), tick.level ? 5000 : 0);
    scoring = addScoring(scoring, rec, s, longestStreak(Game.fromDeal(deal, line)), "level");
  }
  const level = newLevelRecord(3, 2, 1, "0000000f");
  const levelLine = solve(dealPosition(level.deal)).line;
  const levelGame = finished ? { ...level, moves: levelLine, result: "won" } : { ...level, moves: levelLine.slice(0, 5), undos: 1, hints: 1 };
  saveLevelGame(store, levelGame);
  saveStats(store, stats);
  saveScores(store, scores);
  saveScoring(store, scoring);
  saveLevels(store, levels);
  return { store, free, stats, scores };
}

for (const finished of [false, true]) {
  test(`C5 stores (Phase 5): Versions 1 to 4's storage code read everything Version 5 saves${finished ? " after a level game" : " during a level game"} and delete or change nothing`, () => {
    const { store, free, stats, scores } = savedByVersion5({ finished });
    const before = new Map(store.items);
    assert.deepEqual([...before.keys()].sort(), [
      "family-solitaire:game", "family-solitaire:level-game", "family-solitaire:levels", "family-solitaire:look", "family-solitaire:prefs",
      "family-solitaire:score", "family-solitaire:scoring", "family-solitaire:stats", "family-solitaire:style",
    ]);
    for (const [, name] of VERSIONS) {
      const old = code[name];
      assert.ok(old.loadGame, `${name}'s storage.js was loaded`);
      const game = old.loadGame(store);
      const prefs = old.loadPrefs(store);
      const oldStats = old.loadStats(store);
      assert.deepEqual(game.record, free, `${name} loads free play's game`);
      assert.deepEqual(prefs, { version: 1, winnableOnly: true, nextIndex: 3 });
      assert.deepEqual(oldStats, stats);
      if (old.loadScores) assert.deepEqual(old.loadScores(store), scores, `${name} reads the score store as it is`);
      if (old.loadLook) assert.deepEqual(old.loadLook(store), { version: 1, layout: "compact", deck: "traditional" });
      assert.deepEqual(store.removed, [], `${name} deleted a store`);
      assert.deepEqual(store.items, before, `${name} changed a store`);
    }
    assert.ok(code.v4.loadLook && !code.v3.loadLook && code.v2.loadScores && !code.v1.loadScores);
    // and Version 5 reads its own new keys back as they were saved
    assert.deepEqual(loadStyle(store), { version: 1, theme: "seasons", back: "seasons-1", table: "green" });
    assert.deepEqual(loadLevels(store), JSON.parse(before.get(LEVELS_KEY)));
    assert.deepEqual(loadLevelGame(store).record, JSON.parse(before.get(LEVEL_GAME_KEY)));
    assert.deepEqual(loadScoring(store), JSON.parse(before.get(SCORING_KEY)));
    assert.equal(JSON.parse(before.get(STYLE_KEY)).theme, "seasons");
    assert.ok(scores.xp > 600 + 3 * 5000 - 5000, "the XP holds the level reward");
  });
}
