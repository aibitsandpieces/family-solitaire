// Criterion 5: statistics for scripted games: won, lost, given up, with and without hints or undo, the
// fewest moves to win; a game is never counted twice (lastCounted), and a corrupt store starts again.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addGame, checkStats, emptyStats, winPercent } from "../../public/js/stats.js";
import { newGameRecord } from "../../public/js/storage.js";

const LINE = [20, 27, 19, 22, "s", "s", 23, "s", 10, 18, 21, 25, "s", 9, 13, 12, 5, "s", 3, "s", 24, 11, "s", 26, 17, 15, "s", 14, "s", "s", 4, "s", 0, "s", 16, "s", 7, "s", 6, "s", "s", "s", 1, "s", "s", 8, 2];
const game = (id, result, moves, extra = {}) => ({ ...newGameRecord(6, id), moves, result, ...extra });

test("C5 statistics: scripted games give the right numbers", () => {
  let s = emptyStats();
  s = addGame(s, game("00000001", "won", LINE)); // clean win in 47
  s = addGame(s, game("00000002", "won", [...LINE, "s"].slice(0, 47).concat([]), { hints: 1 })); // win with a hint
  s = addGame(s, game("00000003", "won", [...LINE.slice(0, 4), "s", ...LINE.slice(4)], { undos: 2 })); // win in 48 with undo
  s = addGame(s, game("00000004", "lost", Array(23).fill("s"))); // no more moves
  s = addGame(s, game("00000005", "gave-up", [20])); // given up: lost
  assert.deepEqual(s.free, { played: 5, won: 3, lost: 2, fewestMoves: 47, wonClean: 1 });
  assert.equal(winPercent(s.free), 60);
  assert.equal(s.lastCounted, "00000005");
  assert.ok(checkStats(s));
});

test("C5 statistics: the same game is never counted twice; a game with no moves or still going is not counted", () => {
  const won = game("0000000a", "won", LINE);
  const once = addGame(emptyStats(), won);
  assert.equal(addGame(once, won), once, "the same id again changes nothing");
  assert.equal(addGame(emptyStats(), game("0000000b", null, [20])).free.played, 0);
  assert.equal(addGame(emptyStats(), game("0000000c", "gave-up", [])).free.played, 0);
});

test("C5 statistics: fewest moves keeps the smallest win; win percentage is a whole number", () => {
  let s = addGame(emptyStats(), game("00000011", "won", [...LINE.slice(0, 4), "s", ...LINE.slice(4)]));
  assert.equal(s.free.fewestMoves, 48);
  s = addGame(s, game("00000012", "won", LINE));
  assert.equal(s.free.fewestMoves, 47);
  s = addGame(s, game("00000013", "lost", Array(23).fill("s")));
  assert.equal(winPercent(s.free), 67);
  assert.equal(winPercent(emptyStats().free), null);
});

test("C5 statistics: the store is checked field by field; impossible numbers are refused", () => {
  const ok = { version: 1, free: { played: 2, won: 1, lost: 1, fewestMoves: 40, wonClean: 1 }, lastCounted: "abcdef01" };
  assert.deepEqual(checkStats(ok), ok);
  for (const bad of [
    { ...ok, version: 2 },
    { ...ok, free: { ...ok.free, played: 3 } },
    { ...ok, free: { ...ok.free, wonClean: 2 } },
    { ...ok, free: { ...ok.free, fewestMoves: null } },
    { ...ok, free: { ...ok.free, fewestMoves: 27 } },
    { ...ok, free: { ...ok.free, won: 0, played: 1, fewestMoves: 40, wonClean: 0 } },
    { ...ok, lastCounted: "nope" },
    { ...ok, extra: 1 },
  ]) assert.equal(checkStats(bad), null, JSON.stringify(bad));
});

// Phase 2 (fix round 5): XP and the scores live in their own store, family-solitaire:score, so the
// statistics keep the shape Version 1 knows.
test("C3 XP (Phase 2): each finished game's score is added once to the score store, with the best and the average score; the store is checked field by field", async () => {
  const { addScore, averageScore, checkScores, emptyScores } = await import("../../public/js/stats.js");
  let s = emptyScores();
  assert.deepEqual(s, { version: 1, xp: 0, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: [] });
  assert.equal(averageScore(s.free), null);
  const a = game("000000a1", "won", LINE);
  s = addScore(s, a, 1010);
  assert.equal(addScore(s, a, 1010), s, "never twice");
  assert.equal(addScore(s, game("000000a9", null, [20]), 10), s, "a game still going is not added");
  s = addScore(s, game("000000a2", "gave-up", [20]), 10);
  s = addScore(s, game("000000a3", "lost", Array(23).fill("s")), 0);
  assert.equal(s.xp, 1020);
  assert.deepEqual(s.counted, ["000000a1", "000000a2", "000000a3"]);
  assert.deepEqual(s.free, { bestScore: 1010, scoreTotal: 1020, scored: 3 });
  assert.equal(averageScore(s.free), 340);
  assert.deepEqual(checkScores(JSON.parse(JSON.stringify(s))), s);
  assert.deepEqual(checkScores({ ...s, xp: 5000 }), { ...s, xp: 5000 }, "XP may be more than free play's total");
  for (const bad of [
    { ...s, version: 2 },
    { ...s, xp: -1 },
    { ...s, xp: 1019 },
    { ...s, free: { ...s.free, bestScore: null } },
    { ...s, free: { ...s.free, bestScore: 2000 } },
    { ...s, free: { ...s.free, scored: 0 } },
    { ...s, free: (({ scored, ...rest }) => rest)(s.free) },
    { ...s, counted: ["nothex!!"] },
    { ...s, counted: ["000000a1", "000000a1"] },
    { ...s, counted: Array.from({ length: 21 }, (_, i) => i.toString(16).padStart(8, "0")) },
    { ...s, counted: "000000a3" },
    (({ counted, ...rest }) => ({ ...rest, lastCounted: "000000a3" }))(s),
    (({ xp, ...rest }) => rest)(s),
    { ...s, extra: 1 },
  ]) assert.equal(checkScores(bad), null, JSON.stringify(bad));
  // the statistics keep Version 1's shape exactly
  const stats = addGame(emptyStats(), a);
  assert.deepEqual(Object.keys(stats).sort(), ["free", "lastCounted", "version"]);
  assert.equal(stats.version, 1);
  assert.deepEqual(Object.keys(stats.free).sort(), ["fewestMoves", "lost", "played", "wonClean", "won"].sort());
});

// Re-check R2: one game held open in two clients (two tabs, or a tab and the installed app). Client A
// finishes it, then plays and finishes another; client B, still showing the first game, finishes it too.
// A guard that kept only the last id would add the first game twice; the last 20 ids add it once.
test("C3 XP (re-check R2): a game finished in two clients adds its score to the XP once", async () => {
  const { addScore, checkScores, emptyScores, COUNTED_KEPT } = await import("../../public/js/stats.js");
  const shared = game("0000c0de", "won", LINE);
  let stored = emptyScores();
  stored = addScore(stored, shared, 1010); // client A finishes the shared game
  stored = addScore(stored, game("0000a002", "gave-up", [20]), 10); // client A, its next game
  const fromB = addScore(stored, shared, 1010); // client B finishes the same game later
  assert.equal(fromB, stored, "the shared game is not added again");
  assert.equal(fromB.xp, 1020);
  assert.equal(fromB.free.scored, 2);
  // the ids kept are the last COUNTED_KEPT, oldest dropped first
  assert.equal(COUNTED_KEPT, 20);
  let s = emptyScores();
  for (let i = 0; i < 25; i += 1) s = addScore(s, game(i.toString(16).padStart(8, "0"), "gave-up", [20]), 10);
  assert.equal(s.counted.length, 20);
  assert.equal(s.counted[0], "00000005");
  assert.equal(s.counted.at(-1), "00000018");
  assert.deepEqual(checkScores(JSON.parse(JSON.stringify(s))), s);
  assert.equal(addScore(s, game("00000018", "gave-up", [20]), 10), s);
});
