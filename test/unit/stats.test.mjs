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
  // (Phase 2: version 2 of the store also has the score fields; these games were added without one)
  assert.deepEqual(s.free, { played: 5, won: 3, lost: 2, fewestMoves: 47, wonClean: 1, bestScore: 0, scoreTotal: 0, scored: 5 });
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
  // (Phase 2: a version 1 store still loads, as version 2 with XP 0 and no scored games)
  const ok = { version: 1, free: { played: 2, won: 1, lost: 1, fewestMoves: 40, wonClean: 1 }, lastCounted: "abcdef01" };
  assert.deepEqual(checkStats(ok), { version: 2, xp: 0, free: { ...ok.free, bestScore: null, scoreTotal: 0, scored: 0 }, lastCounted: "abcdef01" });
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

test("C3 XP (Phase 2): each finished game's score is added once to the XP, with the best and the average score; a version 2 store is checked field by field", async () => {
  const { averageScore, emptyStats: empty } = await import("../../public/js/stats.js");
  let s = empty();
  assert.deepEqual(s, { version: 2, xp: 0, free: { played: 0, won: 0, lost: 0, fewestMoves: null, wonClean: 0, bestScore: null, scoreTotal: 0, scored: 0 }, lastCounted: null });
  assert.equal(averageScore(s.free), null);
  const a = game("000000a1", "won", LINE);
  s = addGame(s, a, 1010);
  assert.equal(addGame(s, a, 1010), s, "never twice");
  s = addGame(s, game("000000a2", "gave-up", [20]), 10);
  s = addGame(s, game("000000a3", "lost", Array(23).fill("s")), 0);
  assert.equal(s.xp, 1020);
  assert.deepEqual([s.free.bestScore, s.free.scoreTotal, s.free.scored], [1010, 1020, 3]);
  assert.equal(averageScore(s.free), 340);
  assert.deepEqual(checkStats(JSON.parse(JSON.stringify(s))), s);
  for (const bad of [
    { ...s, xp: -1 },
    { ...s, xp: 1019 },
    { ...s, free: { ...s.free, scored: 4 } },
    { ...s, free: { ...s.free, bestScore: null } },
    { ...s, free: { ...s.free, bestScore: 2000 } },
    { ...s, free: (({ scored, ...rest }) => rest)(s.free) },
    (({ xp, ...rest }) => rest)(s),
  ]) assert.equal(checkStats(bad), null, JSON.stringify(bad));
});
