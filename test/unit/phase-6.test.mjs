// Phase 6 (Version 6): the level board, its list, the progress with four boards a level, the level total
// of boards 1 to 3 (the owner's correction), the new keys and the words. Rules agreed at the clarify gate:
// docs/phases/phase-6-clarify.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LEVEL_BOARD_DEALS, LEVEL_BOARD_START, LEVEL_DEALS, LEVEL_WEEKS } from "../../public/js/level-deals.js";
import { LEVEL_BOARD_COUNT, LEVEL_BOARD_START as SCRIPT_BOARD_START } from "../../scripts/find-level-deals.mjs";
import {
  BOARD_COUNT, LEVEL_BOARD, MILESTONES, PER_LEVEL, boardDeal, boardOpen, checkLevels, emptyLevels, fromVersion5, isOpen, levelDone,
  levelTotal, place, rewardXp, runningTotal, threeDone, tickBoard, weekBoards,
} from "../../public/js/levels.js";
import { LEVELS_KEY, LEVELS_V5_KEY, LEVEL_GAME_KEY, LEVEL_GAME_V5_KEY, checkLevelRecord, newLevelRecord } from "../../public/js/storage.js";
import { GAME, HEADER, LEVELS, LEVEL_DONE } from "../../public/js/words.js";

const FREE = JSON.parse(readFileSync(new URL("../../public/data/deals.json", import.meta.url), "utf8")).deals;

test("Q1 boards (Phase 6): the level boards are the first 1,040 easy deals from 600,001, ascending, apart from boards 1 to 3 and from free play; week w's level board for level l is LEVEL_BOARD_DEALS[4 w + l - 1]", () => {
  assert.equal(LEVEL_BOARD_START, 600_001);
  assert.equal(SCRIPT_BOARD_START, LEVEL_BOARD_START);
  assert.equal(LEVEL_BOARD_DEALS.length, LEVEL_BOARD_COUNT);
  assert.equal(LEVEL_BOARD_DEALS.length, 4 * LEVEL_WEEKS);
  assert.ok(LEVEL_BOARD_DEALS.every((n, i) => Number.isInteger(n) && n >= LEVEL_BOARD_START && (i === 0 || n > LEVEL_BOARD_DEALS[i - 1])));
  const others = new Set([...FREE, ...LEVEL_DEALS]);
  assert.ok(LEVEL_BOARD_DEALS.every((n) => !others.has(n)));
  assert.ok(Math.max(...LEVEL_DEALS) < LEVEL_BOARD_START, "boards 1 to 3 all come before the level boards");
  for (const week of [0, 1, 5, 259, 260, -1]) {
    const w = ((week % LEVEL_WEEKS) + LEVEL_WEEKS) % LEVEL_WEEKS;
    for (const level of [1, 2, 3, 4]) {
      assert.equal(boardDeal(week, level, LEVEL_BOARD), LEVEL_BOARD_DEALS[4 * w + level - 1]);
      // boards 1 to 3 are Version 5's, so this week's Version 5 ticks and level game still name the same deals
      for (const board of [1, 2, 3]) assert.equal(boardDeal(week, level, board), LEVEL_DEALS[12 * w + 3 * (level - 1) + board - 1]);
    }
    assert.deepEqual(weekBoards(week).filter((_, i) => i % 4 === 3), [1, 2, 3, 4].map((l) => boardDeal(week, l, LEVEL_BOARD)));
  }
  assert.equal(PER_LEVEL, 4);
  assert.equal(BOARD_COUNT, 3);
  assert.equal(place(2, 4), 7);
});

test("Q5 progress (Phase 6): three boards open the level board and unlock the back at once; the level board finishes the level and pays the reward once; the next level then opens", () => {
  let s = emptyLevels(3);
  assert.equal(boardOpen(s.boards, 1, LEVEL_BOARD), false);
  assert.equal(tickBoard(s, 3, 1, LEVEL_BOARD, 10_000).ticked, false, "a level board before its three boards is refused");
  const ticks = [];
  for (const board of [1, 2, 3]) {
    const t = tickBoard(s, 3, 1, board, 10_000 * board);
    s = t.store;
    ticks.push(t);
  }
  assert.deepEqual(ticks.map((t) => [t.ticked, Boolean(t.back), Boolean(t.level)]), [[true, false, false], [true, false, false], [true, true, false]]);
  assert.equal(ticks[2].back, 1);
  assert.equal(ticks[2].firstBack, true);
  assert.equal(rewardXp(ticks[2]), 0, "no reward before the level board");
  assert.equal(s.backs, 1);
  assert.deepEqual(s.backWeeks, [3, null, null, null]);
  assert.ok(threeDone(s.boards, 1));
  assert.equal(levelDone(s.boards, 1), false);
  assert.equal(isOpen(s.boards, 2), false);
  assert.equal(boardOpen(s.boards, 1, LEVEL_BOARD), true);
  const last = tickBoard(s, 3, 1, LEVEL_BOARD, 7_000);
  assert.equal(last.level, 1);
  assert.equal(rewardXp(last), 5000);
  assert.equal(last.store.levels, 1);
  assert.ok(isOpen(last.store.boards, 2));
  assert.ok(checkLevels(JSON.parse(JSON.stringify(last.store))));
  // won again: no second reward
  const again = tickBoard(last.store, 3, 1, LEVEL_BOARD, 9_000);
  assert.equal(again.ticked, false);
  assert.equal(rewardXp(again), 0);
  assert.equal(again.store.scores[place(1, LEVEL_BOARD)], 9_000, "its best winning score is kept");
});

test("Owner's correction (Phase 6): the level total and the running total are boards 1 to 3 only; the level board's score never counts in them, the best total or the levels reaching 60,000", () => {
  assert.deepEqual(MILESTONES, [20_000, 40_000, 60_000]);
  let s = emptyLevels(3);
  for (const [board, score] of [[1, 21_000], [2, 19_000], [3, 15_000]]) s = tickBoard(s, 3, 1, board, score).store;
  assert.equal(levelTotal(s.scores, 1), 55_000);
  assert.equal(s.bestTotal, 55_000);
  assert.equal(s.reached, 0);
  s = tickBoard(s, 3, 1, LEVEL_BOARD, 40_000).store;
  assert.equal(s.scores[place(1, LEVEL_BOARD)], 40_000);
  assert.equal(levelTotal(s.scores, 1), 55_000);
  assert.equal(s.bestTotal, 55_000);
  assert.equal(s.reached, 0);
  // as a board goes: the other two boards' best plus this board's score
  assert.equal(runningTotal(s.scores, 1, 2, 3_000), 21_000 + 15_000 + 3_000);
  assert.equal(runningTotal(s.scores, 1, 1, 0), 34_000);
  assert.equal(runningTotal(emptyLevels(3).scores, 1, 1, 500), 500);
  // a better replay of board 3 takes the total past 60,000: counted once
  s = tickBoard(s, 3, 1, 3, 25_000).store;
  assert.equal(levelTotal(s.scores, 1), 65_000);
  assert.equal(s.reached, 1);
  assert.equal(s.bestTotal, 65_000);
  assert.ok(checkLevels(JSON.parse(JSON.stringify(s))));
});

test("Q2 stores (Phase 6): the levels' store has 16 ticks and scores and the week each back was first unlocked; a store that breaks the four-board rules is thrown away", () => {
  let good = emptyLevels(3);
  for (const board of [1, 2, 3, 4]) good = tickBoard(good, 3, 1, board, 20_000).store;
  assert.ok(checkLevels(JSON.parse(JSON.stringify(good))));
  const bad = [
    { ...good, boards: good.boards.slice(0, 12), scores: good.scores.slice(0, 12) }, // Version 5's shape
    { ...good, backWeeks: [3, null, null] },
    { ...good, backWeeks: [3, 3, null, null] }, // a week for a back not unlocked
    { ...good, backWeeks: ["3", null, null, null] },
    { ...good, backs: 0, backWeeks: [null, null, null, null] }, // three boards won and no back
    { ...good, levels: 0 }, // a level board won and no level finished
    { ...emptyLevels(3), boards: [false, false, false, true, ...Array(12).fill(false)], scores: [null, null, null, 9, ...Array(12).fill(null)], levels: 1 },
  ];
  for (const b of bad) assert.equal(checkLevels(JSON.parse(JSON.stringify(b))), null, JSON.stringify(b).slice(0, 120));
  // a level board's tick may have no score: a level Version 5 finished (clarify Q4 and Q30)
  const carried = { ...good, scores: good.scores.map((v, i) => (i === 3 ? null : v)) };
  assert.ok(checkLevels(carried));
  const unscored = { ...good, scores: good.scores.map((v, i) => (i === 0 ? null : v)) };
  assert.equal(checkLevels(unscored), null, "boards 1 to 3 always keep their score");
});

test("Q2, Q4, Q30 carry-over (Phase 6): Version 5's twelve ticks map board for board; a level Version 5 finished gets its level board ticked with no score; anything else of Version 5's carries as it was", () => {
  const v5 = {
    version: 1, week: 3,
    boards: [true, true, true, true, false, false, ...Array(6).fill(false)],
    scores: [21_000, 19_000, 25_000, 8_000, null, null, ...Array(6).fill(null)],
    backs: 2, weeks: 0, levels: 3, games: { played: 6, won: 4, lost: 2, fewestMoves: 40, wonClean: 1 }, counted: ["aaaaaaaa", "bbbbbbbb"], bestTotal: 65_000, reached: 1,
  };
  const s = fromVersion5(JSON.parse(JSON.stringify(v5)));
  assert.deepEqual(s.boards, [true, true, true, true, true, false, false, false, ...Array(8).fill(false)]);
  assert.deepEqual(s.scores, [21_000, 19_000, 25_000, null, 8_000, null, null, null, ...Array(8).fill(null)]);
  assert.deepEqual(s.backWeeks, [null, null, null, null]);
  for (const k of ["week", "backs", "weeks", "levels", "games", "counted", "bestTotal", "reached"]) assert.deepEqual(s[k], v5[k], k);
  assert.equal(levelDone(s.boards, 1), true);
  assert.equal(isOpen(s.boards, 2), true);
  assert.equal(levelDone(s.boards, 2), false);
  // anything Version 5 itself would not have saved is not carried
  assert.equal(fromVersion5({ ...v5, boards: v5.boards.slice(0, 9) }), null);
  assert.equal(fromVersion5({ ...v5, version: 2 }), null);
  assert.equal(fromVersion5(null), null);
});

test("Q2, Q3 keys (Phase 6): the new keys, Version 5's two named apart; a level game may be on its level board, with the level board's own deal", () => {
  assert.equal(LEVELS_KEY, "family-solitaire:levels-2");
  assert.equal(LEVEL_GAME_KEY, "family-solitaire:level-game-2");
  assert.equal(LEVELS_V5_KEY, "family-solitaire:levels");
  assert.equal(LEVEL_GAME_V5_KEY, "family-solitaire:level-game");
  const r = newLevelRecord(3, 2, LEVEL_BOARD, "abcdef02");
  assert.equal(r.deal, boardDeal(3, 2, LEVEL_BOARD));
  assert.ok(checkLevelRecord(r));
  assert.equal(checkLevelRecord({ ...r, deal: boardDeal(3, 2, 3) }), null);
  assert.equal(checkLevelRecord({ ...r, board: 5, deal: boardDeal(3, 2, LEVEL_BOARD) }), null);
  // the source files never write Version 5's keys
  const storage = readFileSync(new URL("../../public/js/storage.js", import.meta.url), "utf8");
  assert.doesNotMatch(storage, /setItem\(LEVELS_V5_KEY|setItem\(LEVEL_GAME_V5_KEY|removeItem\(LEVELS_V5_KEY|removeItem\(LEVEL_GAME_V5_KEY/);
});

test("Q9, Q11, Q13, Q16, Q17 words (Phase 6): the new words, literal and plain", () => {
  assert.equal(HEADER.level, "Level: {n}");
  assert.equal(HEADER.board, "Board: {n}");
  assert.equal(GAME.peak, "Peak cleared: {n}.");
  assert.equal(LEVELS.levelBoard, "{name} board");
  assert.equal(LEVELS.levelBoardTitle, "Level {n}: {name} board");
  assert.equal(LEVELS.levelBoardLocked, "Win boards 1, 2 and 3 to open the {name} board.");
  assert.equal(LEVELS.levelBoardOpen, "The {name} board is open.");
  assert.equal(LEVELS.playLevelBoard, "Play the {name} board");
  assert.equal(LEVELS.cardBacks, "Card backs");
  assert.equal(LEVEL_DONE.levelBoardScore, "Score for the {name} board: {n}.");
  assert.equal(LEVEL_DONE.useBack, "Use this card back");
  assert.equal(LEVEL_DONE.usingBack, "Using this card back");
  assert.equal(LEVEL_DONE.useTable, "Use this table");
  assert.equal(LEVEL_DONE.usingTable, "Using this table");
  // no 80,000 milestone, no line about four-board totals (the owner's correction)
  const words = readFileSync(new URL("../../public/js/words.js", import.meta.url), "utf8");
  assert.doesNotMatch(words, /80,000|four boards/i);
});
