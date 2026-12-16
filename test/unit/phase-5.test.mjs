// Phase 5 (Version 5): the week in UK time (C1), the week's boards (C1), the levels' progress and
// rewards (C2, C4), the stores (C5), the new scoring, its store and the milestones (addenda 1 and 2), the
// card backs (C8), the tables' contrast (C8) and the words (C9). Criterion numbers are the brief's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { DEAL_MAX } from "../../public/js/deal.js";
import { Game, TURN } from "../../public/js/rules.js";
import { EASY, isEasy, dealPosition, solve } from "../../public/js/solver.js";
import { LEVEL_BOARD_DEALS, LEVEL_DEALS, LEVEL_START, LEVEL_WEEKS } from "../../public/js/level-deals.js";
import { LEVEL_COUNT as SCRIPT_COUNT, LEVEL_START as SCRIPT_START, levelDealsText } from "../../scripts/find-level-deals.mjs";
import { daysLeft, ukWeekday, weekNumber } from "../../public/js/week.js";
import {
  BACKS, BACK_NAMES, MILESTONES, TABLES, TABLE_COLOURS, THEMES, XP_LEVEL, XP_WEEK, addLevelGame, backFile, backUnlocked, boardDeal, checkLevels,
  emptyLevels, forWeek, isOpen, levelTotal, newer, recordWin, rewardXp, tableUnlocked, tickBoard, weekBoards,
} from "../../public/js/levels.js";
import { MAX_SCORE, SCORE, longestStreak, scoreOf, scoreSteps } from "../../public/js/score.js";
import { BANDS, addGameXp, addScoring, checkScores, checkScoring, emptyScores, emptyScoring } from "../../public/js/stats.js";
import { LEVEL_GAME_KEY, STYLE_KEY, checkLevelRecord, loadStyle, newLevelRecord, saveStyleChoice } from "../../public/js/storage.js";
import * as WORDS from "../../public/js/words.js";

const at = (iso) => Date.parse(iso);
const FREE = JSON.parse(readFileSync(new URL("../../public/data/deals.json", import.meta.url), "utf8")).deals;

// ---- C1: the week in UK time ----

test("C1 week (Phase 5): week 0 starts at Monday 14 December 2026 00:00 UK time; the edges are UK midnight between Sunday and Monday", () => {
  // winter: UK time is UTC
  assert.equal(weekNumber(at("2026-12-13T23:59:59Z")), -1);
  assert.equal(weekNumber(at("2026-12-14T00:00:00Z")), 0);
  assert.equal(weekNumber(at("2026-12-20T23:59:59Z")), 0, "Sunday 23:59:59");
  assert.equal(weekNumber(at("2026-12-21T00:00:00Z")), 1, "Monday 00:00");
  // summer: UK time is UTC + 1, so the edge is 23:00 UTC on the Sunday
  assert.equal(weekNumber(at("2027-06-20T22:59:59Z")), weekNumber(at("2027-06-14T00:00:00Z")), "Sunday 23:59:59 BST");
  assert.equal(weekNumber(at("2027-06-20T23:00:00Z")), weekNumber(at("2027-06-14T00:00:00Z")) + 1, "Monday 00:00 BST");
  assert.equal(weekNumber(at("2027-06-20T23:00:00Z")), 27);
});

test("C1 week (Phase 5): the weeks holding both clock changes keep their edges (spring: 167 hours long; autumn: 169)", () => {
  // the clocks go forward on Sunday 28 March 2027 at 01:00 UTC
  const spring = weekNumber(at("2027-03-22T00:00:00Z")); // Monday 22 March, still GMT
  assert.equal(weekNumber(at("2027-03-28T00:59:59Z")), spring);
  assert.equal(weekNumber(at("2027-03-28T01:00:00Z")), spring, "the change itself is not an edge");
  assert.equal(weekNumber(at("2027-03-28T22:59:59Z")), spring, "Sunday 23:59:59 BST");
  assert.equal(weekNumber(at("2027-03-28T23:00:00Z")), spring + 1, "Monday 29 March 00:00 BST");
  assert.equal((at("2027-03-28T23:00:00Z") - at("2027-03-22T00:00:00Z")) / 3_600_000, 167);
  // the clocks go back on Sunday 31 October 2027 at 01:00 UTC
  const autumn = weekNumber(at("2027-10-24T23:00:00Z")); // Monday 25 October 00:00 BST
  assert.equal(weekNumber(at("2027-10-24T22:59:59Z")), autumn - 1);
  assert.equal(weekNumber(at("2027-10-31T00:30:00Z")), autumn, "01:30 BST, before the change");
  assert.equal(weekNumber(at("2027-10-31T01:30:00Z")), autumn, "01:30 GMT, after the change");
  assert.equal(weekNumber(at("2027-10-31T23:59:59Z")), autumn, "Sunday 23:59:59 GMT");
  assert.equal(weekNumber(at("2027-11-01T00:00:00Z")), autumn + 1, "Monday 1 November 00:00 GMT");
  assert.equal((at("2027-11-01T00:00:00Z") - at("2027-10-24T23:00:00Z")) / 3_600_000, 169);
});

test("C1 week (Phase 5): the same moment gives the same week whatever the device's time zone; days left count UK days", () => {
  // Monday 00:00 in the UK is Sunday evening in New York and Monday morning in Tokyo and Sydney: the
  // week follows the UK, so it does not matter where the device is (the week reads only Intl's UK date)
  const edge = at("2027-01-04T00:00:00Z");
  for (const zone of ["America/New_York", "Asia/Tokyo", "Australia/Sydney", "UTC", "Europe/London"]) {
    const local = new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "long" }).format(new Date(edge));
    assert.ok(local, zone);
  }
  assert.equal(weekNumber(edge - 1), 2);
  assert.equal(weekNumber(edge), 3);
  assert.equal(daysLeft(edge), 7);
  assert.equal(ukWeekday(edge), 0);
  assert.equal(daysLeft(edge - 1), 1, "Sunday 23:59:59: the last day");
  assert.equal(daysLeft(at("2027-01-09T12:00:00Z")), 2, "Saturday");
  // the module asks Intl for the UK date, never the device's own date
  const code = readFileSync(new URL("../../public/js/week.js", import.meta.url), "utf8");
  assert.match(code, /timeZone: WEEK_ZONE/);
  assert.match(code, /WEEK_ZONE = "Europe\/London"/);
  assert.ok(!/getDay\(|getDate\(|getHours\(|getTimezoneOffset/.test(code), "no device-time reads");
});

// ---- C1: the week's boards ----

test("C1 boards (Phase 5): the list is the first 3,120 easy deals from 500,001 upwards, ascending, regenerated in CI; no board is a free play deal", () => {
  assert.equal(LEVEL_START, 500_001);
  assert.equal(SCRIPT_START, LEVEL_START);
  assert.equal(LEVEL_WEEKS, 260);
  assert.equal(LEVEL_DEALS.length, SCRIPT_COUNT);
  assert.equal(LEVEL_DEALS.length, 12 * LEVEL_WEEKS);
  assert.ok(LEVEL_DEALS.every((n, i) => Number.isInteger(n) && n >= LEVEL_START && n <= DEAL_MAX && (i === 0 || n > LEVEL_DEALS[i - 1])));
  const free = new Set(FREE);
  assert.ok(LEVEL_DEALS.every((n) => !free.has(n)), "never a free play deal");
  assert.ok(Math.max(...FREE) < LEVEL_START);
  // the committed file is exactly what the script writes for this list
  assert.equal(readFileSync(new URL("../../public/js/level-deals.js", import.meta.url), "utf8"), levelDealsText(LEVEL_DEALS, LEVEL_BOARD_DEALS)); // (Phase 6, the brief: a fourth board a level)
  const ci = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8");
  assert.match(ci, /npm run levels:check/);
});

test("C1 boards (Phase 5): each week has 12 boards, none repeated; the same week always gives the same boards (the rule's own numbers)", () => {
  for (let week = -3; week < LEVEL_WEEKS + 3; week += 1) {
    const boards = weekBoards(week);
    assert.equal(boards.length, 16); // (Phase 6, the brief: a fourth board a level)
    assert.equal(new Set(boards).size, 16, `week ${week}`);
    assert.deepEqual(weekBoards(week), boards);
  }
  assert.deepEqual(weekBoards(0).filter((_, i) => i % 4 !== 3), LEVEL_DEALS.slice(0, 12)); // (Phase 6, the brief: a fourth board a level)
  assert.equal(boardDeal(1, 1, 1), LEVEL_DEALS[12]);
  assert.equal(boardDeal(1, 2, 3), LEVEL_DEALS[12 + 3 + 2]);
  assert.equal(boardDeal(LEVEL_WEEKS, 1, 1), LEVEL_DEALS[0], "after 260 weeks the list starts again");
  assert.equal(boardDeal(-1, 4, 3), LEVEL_DEALS[LEVEL_DEALS.length - 1]);
});

test("C1 boards (Phase 5): every board of a sample of 20 weeks is proved winnable and easy, and its winning line replays through the rules", () => {
  const weeks = [0, 1, 2, 3, 13, 26, 39, 52, 77, 100, 128, 150, 175, 199, 211, 230, 247, 255, 258, 259];
  for (const week of weeks) {
    for (const n of weekBoards(week)) {
      const result = solve(dealPosition(n));
      assert.equal(result.status, "won", `deal ${n}`);
      const g = Game.fromDeal(n, result.line);
      assert.equal(g.status, "won", `deal ${n}'s line wins`);
      assert.ok(isEasy(n).easy, `deal ${n} is easy`);
    }
  }
  assert.equal(EASY.wins, 100);
});

// ---- C2, C4: progress and rewards ----

const won = (store, week, level, board, score = 10_000) => tickBoard(store, week, level, board, score);
function finishLevels(store, week, levels) {
  let s = store;
  const ticks = [];
  for (let level = 1; level <= levels; level += 1) {
    for (let board = 1; board <= 4; board += 1) { // (Phase 6, the brief: a fourth board a level)
      const t = won(s, week, level, board);
      ticks.push(t);
      s = t.store;
    }
  }
  return { store: s, ticks };
}

test("C2 levels (Phase 5): level 1 is open at the start of the week; each next level opens once all three boards of the one before are won", () => {
  let s = emptyLevels(5);
  assert.deepEqual([1, 2, 3, 4].map((l) => isOpen(s.boards, l)), [true, false, false, false]);
  // a board of a level that is not open is never ticked
  assert.equal(won(s, 5, 2, 1).ticked, false);
  s = won(s, 5, 1, 1).store;
  s = won(s, 5, 1, 3).store;
  assert.deepEqual([1, 2, 3, 4].map((l) => isOpen(s.boards, l)), [true, false, false, false]);
  s = won(s, 5, 1, 2).store;
  assert.deepEqual([1, 2, 3, 4].map((l) => isOpen(s.boards, l)), [true, false, false, false]); // (Phase 6, the brief: a fourth board a level)
  s = won(s, 5, 1, 4).store;
  assert.deepEqual([1, 2, 3, 4].map((l) => isOpen(s.boards, l)), [true, true, false, false]);
  assert.ok(checkLevels(JSON.parse(JSON.stringify(s))));
});

test("C2 levels (Phase 5): a board can be won again (nothing changes); a loss costs nothing; another week's board ticks nothing", () => {
  let s = won(emptyLevels(5), 5, 1, 1).store;
  const again = won(s, 5, 1, 1);
  assert.equal(again.ticked, false);
  assert.equal(again.store, s);
  // a lost board is only a statistic: no tick is taken away
  const lost = addLevelGame(s, { id: "0000000c", result: "lost", moves: ["s"], hints: 0, undos: 0 });
  assert.deepEqual(lost.boards, s.boards);
  assert.deepEqual(lost.games, { played: 1, won: 0, lost: 1, fewestMoves: null, wonClean: 0 });
  // a game of a closed week ticks nothing in this week
  s = forWeek(s, 6);
  assert.equal(won(s, 5, 1, 2).ticked, false);
});

test("C2 levels (Phase 5): at the week's end the ticks close and the rewards stay", () => {
  const { store } = finishLevels(emptyLevels(5), 5, 2);
  const next = forWeek(store, 6);
  assert.equal(next.week, 6);
  assert.deepEqual(next.boards, Array(16).fill(false)); // (Phase 6, the brief: a fourth board a level)
  assert.deepEqual(next.scores, Array(16).fill(null));
  assert.equal(next.backs, 2);
  assert.equal(next.levels, 2);
  assert.deepEqual([1, 2].map((l) => isOpen(next.boards, l)), [true, false]);
  assert.equal(forWeek(next, 6), next, "the same week changes nothing");
  // a clock moved back is another week too: its ticks start again, its rewards stay (a known case)
  assert.equal(forWeek(store, 4).backs, 2);
});

test("C4 unlocks (Phase 5): finishing level n unlocks back n of every theme; a week with all four unlocks the next table, in order; the XP rewards", () => {
  let s = emptyLevels(0);
  assert.ok(backUnlocked(s, "blue"));
  assert.ok(!backUnlocked(s, "mountain-1"));
  const { store, ticks } = finishLevels(s, 0, 4);
  const finishing = ticks.filter((t) => t.level);
  // (Phase 6, the brief: the back is unlocked by the three boards, the level finished by its level board)
  assert.deepEqual(ticks.filter((t) => t.back).map((t) => [t.back, t.firstBack]), [[1, true], [2, true], [3, true], [4, true]]);
  assert.deepEqual(finishing.map((t) => t.level), [1, 2, 3, 4]);
  for (const back of BACKS) assert.ok(backUnlocked(store, back), back);
  assert.equal(finishing.at(-1).weekDone, true);
  assert.equal(finishing.at(-1).table, "blue");
  assert.equal(XP_LEVEL, 5000);
  assert.equal(XP_WEEK, 10000);
  assert.deepEqual(ticks.map(rewardXp), [0, 0, 0, 5000, 0, 0, 0, 5000, 0, 0, 0, 5000, 0, 0, 0, 15000]); // (Phase 6, the brief: a fourth board a level)
  // the tables in order, one a completed week; after all five, nothing more
  s = store;
  const tables = ["blue"];
  for (let week = 1; week <= 6; week += 1) {
    const r = finishLevels(forWeek(s, week), week, 4);
    s = r.store;
    tables.push(r.ticks.at(-1).table);
    assert.equal(r.ticks.filter((t) => t.back).every((t) => !t.firstBack), true, "the backs were unlocked before"); // (Phase 6, the brief: a fourth board a level)
  }
  assert.deepEqual(tables, ["blue", "burgundy", "teal", "charcoal", "walnut", null, null]);
  assert.deepEqual(TABLES, ["green", "blue", "burgundy", "teal", "charcoal", "walnut"]);
  assert.ok(TABLES.every((t) => tableUnlocked(s, t)));
  assert.equal(s.weeks, 7);
  // backs only by level: finishing level 1 alone unlocks back 1 of every theme
  const one = finishLevels(emptyLevels(9), 9, 1).store;
  assert.deepEqual(BACKS.filter((b) => backUnlocked(one, b)), ["blue", "mountain-1", "seasons-1", "day-1", "garden-1"]);
});

test("C4 unlocks (Phase 5): each reward is given once: a second client (or a reload) finishing the same level adds nothing; the newer copy wins", () => {
  const before = won(won(won(emptyLevels(3), 3, 1, 1).store, 3, 1, 2).store, 3, 1, 3).store; // (Phase 6, the brief: a fourth board a level)
  const tabA = won(before, 3, 1, 4);
  assert.equal(rewardXp(tabA), 5000);
  // tab B reads the store tab A wrote (always read fresh before a write) and wins the same board
  const tabB = won(JSON.parse(JSON.stringify(tabA.store)), 3, 1, 4);
  assert.equal(tabB.ticked, false);
  assert.equal(rewardXp(tabB), 0);
  assert.equal(newer(tabA.store, before), tabA.store);
  assert.equal(newer(before, tabA.store), tabA.store);
  assert.equal(newer(emptyLevels(), before), before, "with storage blocked the page's own copy goes on");
});

test("C5 stores (Phase 5): family-solitaire:levels is checked field by field", () => {
  const good = JSON.parse(JSON.stringify(finishLevels(emptyLevels(2), 2, 1).store));
  assert.deepEqual(checkLevels(good), good);
  const bad = [
    { ...good, version: 2 },
    { ...good, extra: 1 },
    { ...good, week: 1.5 },
    { ...good, boards: good.boards.slice(1) },
    // a level 2 board with level 1 not finished (its score there, so only the order is wrong)
    { ...good, boards: [false, false, false, false, true, ...good.boards.slice(5)], scores: [null, null, null, null, 10_000, ...good.scores.slice(5)], backs: 1, levels: 1, bestTotal: null }, // (Phase 6, the brief: a fourth board a level)
    // (Phase 6) a level board won before its three boards
    { ...good, boards: [false, false, false, true, ...good.boards.slice(4)], scores: [null, null, null, 10_000, ...good.scores.slice(4)], backs: 0, levels: 1, bestTotal: null },
    { ...good, backs: 5 },
    { ...good, backs: 0 }, // less than this week shows
    { ...good, levels: 0 },
    { ...good, weeks: -1 },
    { ...good, scores: good.scores.map(() => null) }, // a ticked board with no score
    { ...good, bestTotal: null },
    { ...good, reached: 1 }, // 60,000 reached with no total that high
    { ...good, games: { ...good.games, won: 1 } },
    { ...good, counted: ["nothex!!"] },
    { ...emptyLevels(null), boards: [true, ...Array(15).fill(false)], scores: [100, ...Array(15).fill(null)] }, // (Phase 6, the brief: a fourth board a level)
  ];
  for (const b of bad) assert.equal(checkLevels(b), null, JSON.stringify(b).slice(0, 120));
});

test("C5 stores (Phase 5): a level game record is checked field by field and replayed; its deal must be its board's", () => {
  const r = newLevelRecord(4, 2, 3, "abcdef01");
  assert.deepEqual(r, { version: 1, id: "abcdef01", week: 4, level: 2, board: 3, deal: boardDeal(4, 2, 3), moves: [], undos: 0, hints: 0, result: null });
  assert.ok(checkLevelRecord(r));
  const line = solve(dealPosition(r.deal)).line;
  assert.ok(checkLevelRecord({ ...r, moves: line, result: "won" }));
  for (const bad of [
    { ...r, deal: boardDeal(4, 2, 2) },
    { ...r, level: 5 },
    { ...r, board: 0 },
    { ...r, week: "4" },
    { ...r, result: "gave-up", moves: [TURN] },
    { ...r, result: "won" },
    { ...r, moves: line },
    { ...r, version: 2 },
    { ...r, fromList: true },
    { ...r, id: "ABCDEF01" },
  ]) assert.equal(checkLevelRecord(bad), null, JSON.stringify(bad).slice(0, 100));
  assert.equal(LEVEL_GAME_KEY, "family-solitaire:level-game-2"); // (Phase 6, Q2: a new key; Version 5's is read only)
});

test("C5 stores (Phase 5): the style store is read tolerantly: unknown values show the default and are kept; a choice changes only its own field", () => {
  const memory = (initial) => {
    const map = new Map(Object.entries(initial));
    return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
  };
  assert.equal(STYLE_KEY, "family-solitaire:style");
  const empty = memory({});
  assert.deepEqual(loadStyle(empty), { version: 1, theme: "mountain", back: "blue", table: "green" });
  assert.equal(empty.map.size, 0, "reading writes nothing");
  const future = JSON.stringify({ version: 1, theme: "ocean", back: "ocean-5", table: "marble", sound: true });
  const later = memory({ [STYLE_KEY]: future });
  assert.deepEqual(loadStyle(later), { version: 1, theme: "mountain", back: "blue", table: "green" });
  assert.equal(later.map.get(STYLE_KEY), future, "kept exactly, never removed or rewritten");
  saveStyleChoice(later, { theme: "day" });
  assert.deepEqual(JSON.parse(later.map.get(STYLE_KEY)), { version: 1, theme: "day", back: "ocean-5", table: "marble", sound: true });
  const odd = memory({ [STYLE_KEY]: "not json" });
  assert.deepEqual(loadStyle(odd), { version: 1, theme: "mountain", back: "blue", table: "green" });
  assert.equal(odd.map.get(STYLE_KEY), "not json");
  saveStyleChoice(odd, { table: "teal" });
  assert.deepEqual(JSON.parse(odd.map.get(STYLE_KEY)), { version: 1, theme: "mountain", back: "blue", table: "teal" });
  // a locked back or table is not shown, whatever the store says (levels.js decides)
  assert.ok(!backUnlocked(emptyLevels(), "garden-4"));
  assert.ok(!tableUnlocked(emptyLevels(), "walnut"));
});

// ---- Addendum 1: the new scoring ----

// A layout where every peak card can be played in one streak: the bottom row first, then each row
// above, each card one rank above the one before (the waste starts with an ace of clubs).
function oneStreakLayout(tops = [0, 1, 2]) {
  const order = [];
  for (let s = 18; s < 28; s += 1) order.push(s);
  for (let s = 9; s < 18; s += 1) order.push(s);
  for (let s = 3; s < 9; s += 1) order.push(s);
  order.push(...tops);
  const used = new Set([0]);
  const peak = Array(28);
  order.forEach((slot, k) => {
    const rank = (k + 1) % 13;
    let suit = 0;
    while (used.has(suit * 13 + rank)) suit += 1;
    used.add(suit * 13 + rank);
    peak[slot] = suit * 13 + rank;
  });
  // the stock's first card is a 3, so after a turn the bottom row's third card (a 4) can be played
  const rest = [...Array(52).keys()].filter((c) => !used.has(c));
  const three = rest.find((c) => c % 13 === 2);
  const stock = [three, ...rest.filter((c) => c !== three)];
  return { layout: { peak, waste: 0, stock }, order };
}

test("Addendum 1 scoring (Phase 5): the k-th card of a streak scores 100 + 200 x (k - 1); a turn ends the streak; peaks 500, 1,000, 5,000 in the order cleared; 84,900 at most", () => {
  assert.deepEqual(SCORE, { streakFirst: 100, streakStep: 200, peaks: [500, 1000, 5000] });
  const { layout, order } = oneStreakLayout();
  assert.equal(layout.stock.length, 23);
  const steps = scoreSteps(layout, order);
  const each = steps.map((t, i) => t - (i ? steps[i - 1] : 0));
  assert.deepEqual(each.slice(0, 5), [100, 300, 500, 700, 900]);
  assert.deepEqual(each.slice(-3), [100 + 200 * 25 + 500, 100 + 200 * 26 + 1000, 100 + 200 * 27 + 5000]);
  assert.equal(steps.at(-1), 84_900);
  assert.equal(MAX_SCORE, 84_900);
  assert.equal(100 * 28 * 28 + 6500, 84_900);
  const g = new Game(layout, order);
  assert.equal(g.status, "won");
  assert.equal(scoreOf(g), 84_900);
  assert.equal(longestStreak(g), 28);
  // a turn ends the streak: the next card scores 100 again; no bonus for stock cards left at a win
  const broken = scoreSteps(layout, [18, 19, TURN, 20]); // the 2, the 3, a turn (a 3), the 4
  assert.deepEqual(broken, [100, 400, 400, 500]);
  // peaks score by the order cleared, not by which peak: the right peak first, then the left, then the middle
  const other = oneStreakLayout([2, 0, 1]);
  const late = scoreSteps(other.layout, other.order);
  assert.deepEqual(late.slice(-3).map((t, i) => t - late.at(-4 + i)), [100 + 200 * 25 + 500, 100 + 200 * 26 + 1000, 100 + 200 * 27 + 5000]);
  assert.equal(late.at(-1), 84_900);
  // and deal 6's line clears 0, then 1, then 2
  const line = solve(dealPosition(6)).line;
  const six = scoreSteps(Game.fromDeal(6).layout, line);
  const tops = line.map((m, i) => [m, six[i] - (i ? six[i - 1] : 0)]).filter(([m]) => m === 0 || m === 1 || m === 2);
  assert.deepEqual(tops.map(([m]) => m), [0, 1, 2]);
  assert.deepEqual(tops.map(([, p]) => p), [100 + 500, 100 + 1000, 300 + 5000]);
});

test("Addendum 1 scoring (Phase 5): undo takes back exactly the points of the moves it takes back; the longest streak follows the moves", () => {
  const { layout, order } = oneStreakLayout();
  const g = new Game(layout, order.slice(0, 10));
  const steps = scoreSteps(layout, order);
  for (let i = 9; i >= 0; i -= 1) {
    assert.equal(scoreOf(g), steps[i]);
    assert.equal(longestStreak(g), i + 1);
    g.undo();
  }
  assert.equal(scoreOf(g), 0);
  assert.equal(longestStreak(g), 0);
});

test("Addendum 1 stores (Phase 5): family-solitaire:score only gains XP (Version 4's check still passes); the new scale has its own checked store with the longest run and the bands", () => {
  const rec = (id, result, moves = [TURN]) => ({ id, result, moves, hints: 0, undos: 0 });
  const old = { version: 1, xp: 600, free: { bestScore: 500, scoreTotal: 600, scored: 2 }, counted: ["aaaaaaaa"] };
  const s = addGameXp(old, rec("0000000a", "won"), 45_000);
  assert.deepEqual(s, { version: 1, xp: 45_600, free: old.free, counted: ["aaaaaaaa", "0000000a"] });
  assert.equal(addGameXp(s, rec("0000000a", "won"), 45_000), s, "added once");
  assert.ok(checkScores(s));
  let n = emptyScoring();
  // (after the Phase 5 fresh review: a last id for each stream, in place of one list of 20 for both)
  assert.deepEqual(n, { version: 1, best: null, total: 0, scored: 0, streak: 0, bands: [0, 0, 0], lastFree: null, lastLevel: null });
  n = addScoring(n, rec("00000001", "lost"), 19_999, 4, "free");
  n = addScoring(n, rec("00000002", "won"), 20_000, 9, "level");
  n = addScoring(n, rec("00000003", "won"), 61_000, 7, "level");
  n = addScoring(n, rec("00000004", "lost"), 40_500, 2, "free");
  assert.equal(addScoring(n, rec("00000004", "lost"), 40_500, 2, "free"), n, "a game is added once");
  assert.equal(addScoring(n, rec("00000003", "won"), 61_000, 7, "level"), n, "a level game is added once");
  assert.equal(addScoring(n, rec("00000005", null), 40_500, 2, "free"), n, "an unfinished game is not added");
  assert.deepEqual(BANDS, [20_000, 40_000, 60_000]);
  assert.deepEqual(n, { version: 1, best: 61_000, total: 141_499, scored: 4, streak: 9, bands: [3, 2, 1], lastFree: "00000004", lastLevel: "00000003" });
  // a game saved in one stream is never added again however many games the other stream adds
  let m = n;
  for (let i = 0; i < 25; i += 1) m = addScoring(m, rec(`1000${String(i).padStart(4, "0")}`, "lost"), 100, 1, "level");
  assert.equal(addScoring(m, rec("00000004", "lost"), 40_500, 2, "free"), m);
  assert.deepEqual(checkScoring(JSON.parse(JSON.stringify(n))), n);
  for (const bad of [
    { ...n, bands: [3, 2] },
    { ...n, bands: [5, 2, 1] }, // more than the games scored
    { ...n, bands: [3, 1, 2] }, // a band above holds more than the one below
    { ...n, best: 50_000, bands: [3, 2, 1] }, // a game of 60,000 with a best below it
    { ...n, streak: 29 },
    { ...n, best: null },
    { ...n, scored: 0 },
    { ...n, lastFree: "x" },
    { ...n, lastLevel: 7 },
    { ...n, counted: [] },
    { ...n, version: 2 },
    { ...n, extra: 0 },
  ]) assert.equal(checkScoring(bad), null, JSON.stringify(bad).slice(0, 100));
});

test("Addendum 1 milestones (Phase 5): a level's total is the sum of its boards' best winning scores this week; the best total and the levels reaching 60,000 (once a level a week)", () => {
  assert.deepEqual(MILESTONES, [20_000, 40_000, 60_000]);
  let s = emptyLevels(1);
  const win = (level, board, score) => {
    s = tickBoard(s, 1, level, board, score).store;
  };
  win(1, 1, 22_000);
  assert.equal(levelTotal(s.scores, 1), 22_000);
  assert.equal(s.bestTotal, null, "no total of a whole level yet");
  win(1, 2, 18_000);
  win(1, 1, 15_000); // a lower score later keeps the best
  assert.equal(s.scores[0], 22_000);
  win(1, 3, 19_000);
  assert.equal(levelTotal(s.scores, 1), 59_000);
  assert.equal(s.bestTotal, 59_000);
  assert.equal(s.reached, 0);
  win(1, 2, 19_500); // a better replay takes the total over 60,000
  assert.equal(levelTotal(s.scores, 1), 60_500);
  assert.equal(s.bestTotal, 60_500);
  assert.equal(s.reached, 1);
  win(1, 3, 30_000); // higher again: still one level reaching 60,000
  assert.equal(s.reached, 1);
  assert.equal(s.bestTotal, 71_500);
  win(1, 4, 40_000); // (Phase 6, the owner's correction) the level board opens level 2; its score is never in the total
  assert.equal(levelTotal(s.scores, 1), 71_500);
  assert.equal(s.bestTotal, 71_500);
  win(2, 1, 30_000);
  win(2, 2, 30_000);
  win(2, 3, 1_000); // the third board's first win takes level 2 to 61,000
  assert.equal(s.reached, 2);
  assert.ok(checkLevels(JSON.parse(JSON.stringify(s))));
  // a new week starts the totals again; the best and the count stay
  const next = forWeek(s, 2);
  assert.equal(levelTotal(next.scores, 1), 0);
  assert.equal(next.bestTotal, 71_500);
  assert.equal(next.reached, 2);
  // a board of another week, or not ticked, keeps no score
  assert.equal(recordWin(next, 1, 1, 1, 50_000), next);
  assert.equal(recordWin(next, 2, 1, 1, 50_000), next);
  // the tick keeps the board's score in the same write
  const t = tickBoard(next, 2, 1, 1, 50_000);
  assert.equal(t.store.scores[0], 50_000);
});

// ---- C8: the card backs and the tables ----

// the approved backs' SHA-256, taken from the approved files themselves (test/fixtures/backs-sha256.json)
const APPROVED = JSON.parse(readFileSync(new URL("../fixtures/backs-sha256.json", import.meta.url), "utf8"));
const backsDir = new URL("../../public/backs/", import.meta.url);

test("C8 backs (Phase 5): the 16 approved backs, byte for byte, each named for its theme and level; nothing in them can run or fetch", () => {
  const files = readdirSync(backsDir).sort();
  assert.deepEqual(files, Object.keys(APPROVED).sort());
  assert.equal(files.length, 16);
  const approved = APPROVED;
  for (const file of files) {
    const bytes = readFileSync(new URL(file, backsDir));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), approved[file], file);
    const text = bytes.toString("utf8");
    assert.match(text, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="100" height="150" viewBox="0 0 100 150">/);
    assert.ok(!/<script|<foreignObject|<text|<image|<use|href|on\w+=|@import|javascript:/i.test(text), `${file} has something that can run, fetch or show words`);
    for (const m of text.matchAll(/url\(([^)]*)\)/g)) assert.match(m[1], /^#[\w-]+$/, `${file}: only its own ids`);
  }
  // each back of BACKS is one of these files, named after its theme's level
  for (const back of BACKS.slice(1)) assert.ok(files.includes(backFile(back).slice("backs/".length)), back);
  for (const theme of THEMES) assert.deepEqual(BACK_NAMES[theme], WORDS.THEMES[theme].levels.map((n) => n.toLowerCase()));
  // the drawings' scripts are kept for the record, never shipped
  assert.deepEqual(readdirSync(new URL("../../assets/backs/", import.meta.url)).sort(), ["all16.py", "styles.py"]);
  // the fan's edges use the same files
  const css = readFileSync(new URL("../../public/css/app.css", import.meta.url), "utf8");
  for (const back of BACKS.slice(1)) assert.ok(css.includes(`body[data-back="${back}"] .stock-edge { background-image: url("../${backFile(back)}"); }`), back);
});

// The contrast of every word and mark, worked out from app.css over each table's lightest felt (as
// look.test does for Classic green), with look.test's own helpers.
const lookSrc = readFileSync(new URL("./look.test.mjs", import.meta.url), "utf8");
const css = readFileSync(new URL("../../public/css/app.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
function rule(selector) {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1].trim() === selector) return m[2];
  throw new Error(`no rule ${selector}`);
}
const prop = (selector, name) => rule(selector).match(new RegExp(`(?:^|;|\\s)${name}\\s*:\\s*([^;]+)`))[1].trim();
const VARS = Object.fromEntries([...rule(":root").matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)].map((m) => [m[1], m[2].trim()]));
function colour(value) {
  const v = value.trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) return colour(VARS[ref[1]]);
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
  const p = v.match(/^rgba?\(([^)]+)\)$/)[1].split(",").map((x) => Number(x.trim()));
  return [p[0], p[1], p[2], p[3] ?? 1];
}
function over(...layers) {
  let out = colour(layers[0]).slice(0, 3);
  for (const layer of layers.slice(1)) {
    const [r, g, b, a] = colour(layer);
    out = [r, g, b].map((c, i) => c * a + out[i] * (1 - a));
  }
  return out;
}
const lum = (rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("C8 tables (Phase 5): every table's three colours are the approved ones (Teal's middle darkened for contrast), the same in app.css and levels.js", () => {
  assert.ok(lookSrc.includes("over(felt"), "the same method as look.test");
  const approved = {
    green: ["#2a7339", "#20592c", "#17431f"],
    blue: ["#2b5a8a", "#1f4570", "#142e4d"],
    burgundy: ["#8a2f3f", "#6e2232", "#4a1622"],
    teal: ["#20736e", "#1b6460", "#114541"], // the design page's middle was #24807a
    charcoal: ["#4a4d52", "#383a3e", "#232427"],
    walnut: ["#8a5a36", "#6e4527", "#4a2c17"],
  };
  assert.deepEqual(TABLE_COLOURS, approved);
  assert.deepEqual(Object.keys(approved), TABLES);
  assert.deepEqual([VARS["--felt-light"], VARS["--felt-mid"], VARS["--felt-dark"]], approved.green);
  for (const table of TABLES.slice(1)) {
    const r = rule(`html[data-table="${table}"]`);
    assert.deepEqual(["--felt-light", "--felt-mid", "--felt-dark"].map((v) => r.match(new RegExp(`${v}:\\s*(#[0-9a-f]{6})`))[1]), approved[table], table);
    assert.match(rule(`.table-swatch[data-table="${table}"]`), new RegExp(`--a: ${approved[table][0]}; --b: ${approved[table][1]}; --c: ${approved[table][2]}`));
  }
  // Walnut's grain only darkens the wood, so the middle stays its lightest point
  const grain = rule('html[data-table="walnut"] body');
  for (const m of grain.matchAll(/rgba\(([^)]+)\)/g)) assert.deepEqual(m[1].split(",").slice(0, 3).map((x) => Number(x.trim())), [0, 0, 0]);
});

test("C8 tables (Phase 5): every word colour and mark is at least 4.5:1 on every table, the quieter words included, by look.test's method", () => {
  const strip = prop(".strip", "background");
  const tools = prop(".panel", "background");
  const square = prop(".square-button", "background");
  const white = over(prop(":root", "color"));
  const muted = over(prop(".muted", "color"));
  for (const table of TABLES) {
    const felt = TABLE_COLOURS[table][0];
    const pairs = [
      ["white on the felt", white, over(felt)],
      ["quieter words on the felt", muted, over(felt)],
      ["white in the header strip", white, over(felt, strip)],
      ["white on the back button", over(prop(".square-button", "color")), over(felt, strip, square)],
      ["white in the XP pill", white, over(felt, strip, prop(".pill", "background"))],
      ["white on a glass button or box", over(prop(".big-button, .small-button, .action", "color")), over(felt, prop(".big-button, .small-button, .action", "background"))],
      ["pale row names on Statistics", over(prop(".stats-row dt", "color")), over(felt, prop(".stats-rows", "background"))],
      ["white in the panel", white, over(felt, tools)],
      ["the hint ring on the felt", over("var(--ring)"), over(felt)],
      ["the hint ring on the band", over("var(--ring)"), over(felt, prop(".band", "background"))],
      ["the gold star in the XP pill", over(prop(".star", "fill")), over(felt, strip, prop(".pill", "background"))],
      ["quieter words on a level row", over(prop(".level-status", "color")), over(felt, prop(".level-row", "background"))],
    ];
    for (const [name, fg, bg] of pairs) {
      const r = ratio(fg, bg);
      assert.ok(r >= 4.5, `${table}: ${name}: ${r.toFixed(2)}:1`);
    }
  }
  // Teal's middle is just dark enough, with a small margin
  const teal = ratio(muted, over(TABLE_COLOURS.teal[0]));
  assert.ok(teal >= 4.6 && teal < 4.8, teal.toFixed(3));
  assert.ok(ratio(muted, over("#24807a")) < 4.5, "the design page's middle was too light for the quieter words");
});

// ---- C9: the words ----

test("C9 words (Phase 5): the new words, exactly as agreed; no countdown, no challenge, event, badge or quest", () => {
  const { LEVELS, LEVEL_DONE, SETTINGS, STATS, THEMES: T, TABLE_NAMES, START } = WORDS;
  assert.equal(START.levels, "Levels");
  assert.deepEqual(Object.values(T).map((t) => t.name), ["A walk up a mountain", "The seasons", "Through the day", "A garden growing"]);
  assert.deepEqual(Object.values(T).map((t) => t.levels), [["Foothills", "Valley", "Ridge", "Summit"], ["Spring", "Summer", "Autumn", "Winter"], ["Dawn", "Morning", "Afternoon", "Evening"], ["Seed", "Sprout", "Bloom", "Orchard"]]);
  assert.deepEqual(Object.values(TABLE_NAMES), ["Classic green", "Deep blue", "Burgundy", "Teal", "Charcoal", "Walnut wood"]);
  assert.equal(LEVELS.ends, "Open until the end of Sunday, UK time.");
  assert.equal(WORDS.fill(LEVELS.daysLeft, { n: 3 }), "3 days left, counting today.");
  assert.equal(LEVELS.lastDay, "Today is the last day of this week's levels.");
  assert.equal(LEVELS.weekDone, "All four levels finished this week.");
  assert.equal(LEVELS.newWeek, "A new week has begun, with new boards for every level.");
  assert.equal(WORDS.fill(LEVELS.gameTitle, { n: 2, name: "Valley", b: 1 }), "Level 2: Valley, board 1 of 3");
  assert.equal(WORDS.fill(LEVELS.switchBoard, { b: 2, name: "Foothills", old: 1 }), "Start board 2 of Foothills? Your game on board 1 will end.");
  assert.equal(LEVELS.confirmRestart, "Start this board again?");
  assert.equal(WORDS.fill(SETTINGS.backLocked, { n: 2 }), "Finish level 2 in any week to unlock these four.");
  assert.equal(SETTINGS.tableLocked, "Finish all four levels in a week to unlock the next table.");
  assert.equal(SETTINGS.allTables, "Every table is unlocked.");
  assert.equal(WORDS.fill(LEVEL_DONE.xp, { n: "5,000" }), "5,000 XP added.");
  assert.equal(WORDS.fill(LEVEL_DONE.levelTotal, { n: "61,000" }), "Level total: 61,000.");
  assert.equal(STATS.newScoring, "Scores from Version 5 use the new scoring.");
  assert.equal(WORDS.fill(STATS.band, { n: "20,000" }), "Games scoring 20,000 or more");
  assert.deepEqual([STATS.boardsPlayed, STATS.boardsWon, STATS.boardsLost], ["Boards played", "Boards won", "Boards lost"]);
  assert.equal(STATS.reached, "Levels reaching 60,000");
  assert.equal(STATS.bestTotal, "Best level total");
  assert.equal(STATS.streak, "Longest streak"); // (after the fresh review: the owner's word)
  assert.equal(LEVEL_DONE.inSettings, "You can choose it in Settings.");
  const all = JSON.stringify(Object.fromEntries(Object.entries(WORDS).filter(([, v]) => typeof v !== "function")));
  assert.ok(!/challenge|\bevents?\b|\bbadges?\b|\bquests?\b|countdown|achievement/i.test(all));
  assert.ok(!/\b\d+:\d\d\b/.test(all), "no clock times");
});
