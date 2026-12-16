// Phase 6, the stores-across-versions rule (clarify Q2 and Q3): Versions 1 to 5's own storage code
// (from their commits, by git archive) may still be open in another tab, or come back for a moment
// while an update waits. Each throws away any store it cannot read. Version 6 keeps the levels' progress
// and the level game in new keys (family-solitaire:levels-2 and family-solitaire:level-game-2), because
// a level now has four boards; Version 5's two keys are only ever read, to carry its progress over.
// This runs every older version's storage code against everything Version 6 saves, during a level game
// and after one, and checks that nothing is deleted or changed and that they load what they know as it
// is; and that Version 6 carries Version 5's progress over without writing Version 5's keys.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Game } from "../../public/js/rules.js";
import { dealPosition, solve } from "../../public/js/solver.js";
import { longestStreak, scoreOf } from "../../public/js/score.js";
import { addLevelGame, checkLevels, emptyLevels, fromVersion5, rewardXp, tickBoard } from "../../public/js/levels.js";
import { seededRandom } from "../../public/js/random.js";
import { addGame, addGameXp, addScoring, addXp, emptyScoring, emptyStats } from "../../public/js/stats.js";
import {
  LEVELS_KEY, LEVELS_V5_KEY, LEVEL_GAME_KEY, LEVEL_GAME_V5_KEY, SCORING_KEY, defaultPrefs, loadLevelGame, loadLevels, loadScoring,
  loadStyle, newGameRecord, newLevelRecord, saveGame, saveLevelGame, saveLevels, saveLook, savePrefs, saveScores, saveScoring,
  saveStats, saveStyleChoice,
} from "../../public/js/storage.js";

const VERSIONS = [
  ["89f94bb55046253ff3c4ffcc2353f9f3b8eb1866", "v1"],
  ["8de7475fd56f3f166d7dd2f223e19292abbff9a9", "v2"],
  ["4faf33ec34fde956bf1414973432a37df61f8d4c", "v3"],
  ["47d2bb2678d5e93614e66e8c1e29fb83428a27ff", "v4"],
  ["f9665b808041cb56e4d0a5149e637b68d055e57e", "v5"],
];
let root;
const code = {};
const v5 = {};
before(async () => {
  root = mkdtempSync(join(tmpdir(), "family-solitaire-old-code-"));
  const repo = new URL("../../", import.meta.url).pathname;
  for (const [commit, name] of VERSIONS) {
    const tar = join(root, `${name}.tar`);
    execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, `--prefix=${name}/`, commit, "public/js"], { cwd: repo });
    execFileSync("tar", ["-xf", tar, "-C", root]);
    code[name] = await import(pathToFileURL(join(root, name, "public/js/storage.js")).href);
  }
  v5.levels = await import(pathToFileURL(join(root, "v5", "public/js/levels.js")).href);
  v5.solver = await import(pathToFileURL(join(root, "v5", "public/js/solver.js")).href);
  v5.score = await import(pathToFileURL(join(root, "v5", "public/js/score.js")).href);
  v5.rules = await import(pathToFileURL(join(root, "v5", "public/js/rules.js")).href);
});
after(() => rmSync(root, { recursive: true, force: true }));

function memory(initial = []) {
  const items = new Map(initial);
  const removed = [];
  const written = [];
  return {
    items,
    removed,
    written,
    getItem: (k) => (items.has(k) ? items.get(k) : null),
    setItem: (k, v) => {
      written.push(k);
      items.set(k, String(v));
    },
    removeItem: (k) => {
      removed.push(k);
      items.delete(k);
    },
  };
}

const LINE6 = solve(dealPosition(6)).line;
const winLine = (deal) => solve(dealPosition(deal)).line;

// Everything Version 6 writes, through Version 6's own code: a free play game (finished), the
// statistics, the old score store, the new scale's store, prefs, the look, the style, the levels'
// progress (level 1 finished: its three boards and its level board) and a level game (in progress, or
// just won) on level 2.
function savedByVersion6({ finished }) {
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
  for (const board of [1, 2, 3, 4]) {
    const rec0 = newLevelRecord(3, 1, board, `0000000${board}`);
    const line = winLine(rec0.deal);
    const rec = { ...rec0, moves: line, result: "won" };
    const s = scoreOf(Game.fromDeal(rec.deal, line));
    levels = addLevelGame(levels, rec);
    const tick = tickBoard(levels, 3, 1, board, s);
    levels = tick.store;
    scores = addXp(addGameXp(scores, rec, s), rewardXp(tick));
    scoring = addScoring(scoring, rec, s, longestStreak(Game.fromDeal(rec.deal, line)), "level");
  }
  const level = newLevelRecord(3, 2, 1, "0000000f");
  const levelLine = winLine(level.deal);
  const levelGame = finished ? { ...level, moves: levelLine, result: "won" } : { ...level, moves: levelLine.slice(0, 5), undos: 1, hints: 1 };
  saveLevelGame(store, levelGame);
  saveStats(store, stats);
  saveScores(store, scores);
  saveScoring(store, scoring);
  saveLevels(store, levels);
  return { store, free, stats, scores, levels };
}

for (const finished of [false, true]) {
  test(`Q2 stores (Phase 6): Versions 1 to 5's storage code read everything Version 6 saves${finished ? " after a level game" : " during a level game"} and delete or change nothing`, () => {
    const { store, free, stats, scores, levels } = savedByVersion6({ finished });
    const before = new Map(store.items);
    assert.deepEqual([...before.keys()].sort(), [
      "family-solitaire:game", "family-solitaire:level-game-2", "family-solitaire:levels-2", "family-solitaire:look", "family-solitaire:prefs",
      "family-solitaire:score", "family-solitaire:scoring", "family-solitaire:stats", "family-solitaire:style",
    ]);
    assert.equal(levels.boards.filter(Boolean).length, 4, "level 1's three boards and its level board");
    assert.equal(levels.levels, 1);
    for (const [, name] of VERSIONS) {
      const old = code[name];
      assert.ok(old.loadGame, `${name}'s storage.js was loaded`);
      assert.deepEqual(old.loadGame(store).record, free, `${name} loads free play's game`);
      assert.deepEqual(old.loadPrefs(store), { version: 1, winnableOnly: true, nextIndex: 3 });
      assert.deepEqual(old.loadStats(store), stats);
      if (old.loadScores) assert.deepEqual(old.loadScores(store), scores, `${name} reads the score store as it is`);
      if (old.loadLook) assert.deepEqual(old.loadLook(store), { version: 1, layout: "compact", deck: "traditional" });
      if (old.loadStyle) assert.deepEqual(old.loadStyle(store), { version: 1, theme: "seasons", back: "seasons-1", table: "green" });
      if (old.loadScoring) assert.deepEqual(old.loadScoring(store), JSON.parse(before.get(SCORING_KEY)), `${name} reads the scoring store`);
      // Version 5 finds no levels of its own (its keys are not there) and so shows a fresh week; it writes nothing by reading
      if (old.loadLevels) assert.equal(old.loadLevels(store).boards.filter(Boolean).length, 0);
      if (old.loadLevelGame) assert.equal(old.loadLevelGame(store), null);
      assert.deepEqual(store.removed, [], `${name} deleted a store`);
      assert.deepEqual(store.items, before, `${name} changed a store`);
    }
    assert.ok(code.v5.loadLevels && !code.v4.loadLevels);
    // and Version 6 reads its own keys back as they were saved
    assert.deepEqual(loadLevels(store), JSON.parse(before.get(LEVELS_KEY)));
    assert.deepEqual(loadLevelGame(store).record, JSON.parse(before.get(LEVEL_GAME_KEY)));
    assert.deepEqual(loadScoring(store), JSON.parse(before.get(SCORING_KEY)));
    assert.deepEqual(loadStyle(store), { version: 1, theme: "seasons", back: "seasons-1", table: "green" });
  });
}

// Version 5's progress, written by Version 5's own code: level 1 finished (its three boards), level 2's
// first board won, and a level game in progress on level 2, board 2.
function savedByVersion5() {
  const { emptyLevels: empty5, tickBoard: tick5, addLevelGame: add5 } = v5.levels;
  const store = memory();
  const save = code.v5;
  let levels = empty5(3);
  const won = [[1, 1], [1, 2], [1, 3], [2, 1]];
  for (const [level, board] of won) {
    const rec0 = save.newLevelRecord(3, level, board, `0000000${board + 3 * level}`);
    const line = v5.solver.solve(v5.solver.dealPosition(rec0.deal)).line;
    const rec = { ...rec0, moves: line, result: "won" };
    levels = add5(levels, rec);
    levels = tick5(levels, 3, level, board, v5.score.scoreOf(v5.rules.Game.fromDeal(rec.deal, line))).store;
  }
  const game0 = save.newLevelRecord(3, 2, 2, "0000000e");
  const game = { ...game0, moves: v5.solver.solve(v5.solver.dealPosition(game0.deal)).line.slice(0, 3) };
  save.saveLevels(store, levels);
  save.saveLevelGame(store, game);
  store.written.length = 0;
  return { store, levels, game };
}

test("Q2 stores (Phase 6): Version 6 carries Version 5's progress and level game over by reading them; Version 5's keys are never written or removed", () => {
  const { store, levels: old, game } = savedByVersion5();
  const before = new Map(store.items);
  assert.deepEqual([...before.keys()].sort(), [LEVEL_GAME_V5_KEY, LEVELS_V5_KEY].sort());
  const levels = loadLevels(store);
  // boards 1 to 3 keep their ticks and scores; a level Version 5 finished counts as finished (clarify Q30),
  // its level board ticked with no score, so no reward is paid twice
  assert.equal(levels.week, 3);
  assert.deepEqual(levels.boards, [true, true, true, true, true, false, false, false, ...Array(8).fill(false)]);
  assert.deepEqual(levels.scores.slice(0, 3), old.scores.slice(0, 3));
  assert.equal(levels.scores[3], null);
  assert.equal(levels.scores[4], old.scores[3]);
  assert.equal(levels.backs, old.backs);
  assert.equal(levels.levels, old.levels);
  assert.deepEqual(levels.backWeeks, [null, null, null, null]);
  assert.deepEqual(levels.counted, old.counted, "games Version 5 counted are never counted again");
  assert.deepEqual(levels.games, old.games);
  // a tick after the carry-over gives no second reward for level 1
  const tick = tickBoard(levels, 3, 1, 4, 30_000);
  assert.equal(tick.ticked, false, "level 1's level board is already ticked");
  assert.equal(rewardXp(tick), 0);
  // the level game in progress goes on (boards 1 to 3 have the same deals in both versions)
  assert.deepEqual(loadLevelGame(store, 3).record, game); // (after the Phase 6 fresh review: this week, given)
  // reading wrote and removed nothing, and Version 5's keys are as they were
  assert.deepEqual(store.written, []);
  assert.deepEqual(store.removed, []);
  assert.deepEqual(store.items, before);
  // Version 6 saves to its own keys; Version 5's stay byte for byte, and Version 5's code still reads them
  saveLevels(store, tick.store);
  saveLevelGame(store, { ...game, moves: [...game.moves, "s"] });
  assert.equal(store.items.get(LEVELS_V5_KEY), before.get(LEVELS_V5_KEY));
  assert.equal(store.items.get(LEVEL_GAME_V5_KEY), before.get(LEVEL_GAME_V5_KEY));
  assert.deepEqual(code.v5.loadLevels(store), old);
  assert.deepEqual(code.v5.loadLevelGame(store).record, game);
  assert.deepEqual(store.removed, []);
  // once Version 6 has its own key, it reads that, never Version 5's again
  assert.deepEqual(loadLevels(store), tick.store);
});

test("Q2 stores (Phase 6): a Version 5 level game must be on boards 1 to 3 (Version 5 had no level board), and a corrupt Version 5 store is ignored, never removed", () => {
  const good = savedByVersion5();
  const bad = memory([[LEVELS_V5_KEY, "{not json"], [LEVEL_GAME_V5_KEY, JSON.stringify({ ...good.game, board: 4 })]]);
  const levels = loadLevels(bad);
  assert.equal(levels.boards.filter(Boolean).length, 0);
  assert.equal(loadLevelGame(bad), null);
  assert.deepEqual(bad.removed, []);
  assert.deepEqual(bad.written, []);
  assert.equal(bad.items.size, 2);
});

// (After the Phase 6 fresh review) Version 5's own code plays 400 seeded players over 8 weeks each; every
// store it saves, at every step, is carried over by Version 6 (fromVersion5 never refuses what Version 5
// itself makes), and the carried store is one Version 6's own check accepts.
test("Fix 1 (after the Phase 6 fresh review): every store Version 5's own code makes over many weeks is carried over by Version 6", () => {
  const L5 = v5.levels;
  let stores = 0;
  for (let seed = 1; seed <= 400; seed += 1) {
    const r = seededRandom(seed);
    let s = L5.emptyLevels();
    let id = 0;
    for (let week = 0; week < 8; week += 1) {
      s = L5.forWeek(s, week);
      const n = Math.floor(r() * 30);
      for (let k = 0; k < n; k += 1) {
        const level = 1 + Math.floor(r() * 4);
        const board = 1 + Math.floor(r() * 3);
        if (!L5.isOpen(s.boards, level)) continue;
        const won = r() < 0.8;
        s = L5.addLevelGame(s, { id: (id += 1).toString(16).padStart(8, "0"), week, level, board, moves: Array(30).fill(1), result: won ? "won" : "lost", hints: 0, undos: 0 });
        if (won) s = L5.tickBoard(s, week, level, board, Math.floor(r() * 40_000)).store;
        assert.ok(L5.checkLevels(JSON.parse(JSON.stringify(s))), "Version 5 accepts its own store");
        const carried = fromVersion5(JSON.parse(JSON.stringify(s)));
        assert.ok(carried, `seed ${seed}, week ${week}: ${JSON.stringify(s).slice(0, 200)}`);
        assert.ok(checkLevels(JSON.parse(JSON.stringify(carried))));
        stores += 1;
      }
    }
  }
  assert.ok(stores > 10_000, `${stores} stores`);
});
