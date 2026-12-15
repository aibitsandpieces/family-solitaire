// Phase 2 criterion 2: the score. A scripted game (deal 6's winning line) gives exactly the expected
// score after every move: runs of 10, 20, 30..., a turn of the stock ending the run, 100 for each
// peak's top card and, at the win, 50 for each stock card not turned. Undo takes back exactly the
// points of the move it takes back. Saves of versions 1 and 2 load and get their score from their
// moves; the score is never saved (fix round 5: the save stays version 2).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game, TURN } from "../../public/js/rules.js";
import { SCORE, scoreOf, scoreSteps } from "../../public/js/score.js";
import { checkGameRecord, loadGame, newGameRecord } from "../../public/js/storage.js";

const fixture = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8"));
const LINE = [20, 27, 19, 22, "s", "s", 23, "s", 10, 18, 21, 25, "s", 9, 13, 12, 5, "s", 3, "s", 24, 11, "s", 26, 17, 15, "s", 14, "s", "s", 4, "s", 0, "s", 16, "s", 7, "s", 6, "s", "s", "s", 1, "s", "s", 8, 2];
// (Phase 5 addendum, agreed edit: the owner's new scoring.) Worked out by hand from the rule: the
// streak's 100, 300, 500, 700; turns score nothing and end the streak; 0 is the first peak cleared
// (+100 for its streak place, +500), 1 the second (+100, +1,000); the last move, 2, is the third peak
// and the second card of its streak (+300, +5,000). No bonus for the 4 stock cards left.
const EXPECTED = [100, 400, 900, 1600, 1600, 1600, 1700, 1700, 1800, 2100, 2600, 3300, 3300, 3400, 3700, 4200, 4900, 4900, 5000, 5000, 5100, 5400, 5400, 5500, 5800, 6300, 6300, 6400, 6400, 6400, 6500, 6500, 7100, 7100, 7200, 7200, 7300, 7300, 7400, 7400, 7400, 7400, 8500, 8500, 8500, 8600, 13900];

test("C2 score: the rule's numbers", () => {
  assert.deepEqual(SCORE, { streakFirst: 100, streakStep: 200, peaks: [500, 1000, 5000] }); // (Phase 5, agreed edit)
});

test("C2 score: a scripted game gives exactly the expected score after every move (runs, a turn ending the run, peak tops, the win)", () => {
  const g = Game.fromDeal(6);
  assert.deepEqual(scoreSteps(g.layout, LINE), EXPECTED);
  const won = Game.fromDeal(6, LINE);
  assert.equal(won.status, "won");
  assert.equal(won.stockLeft, 4);
  assert.equal(scoreOf(won), 13900); // (Phase 5, agreed edit: was 1010 on the old scale)
  assert.equal(scoreOf(Game.fromDeal(6)), 0);
});

test("C2 score: undo takes back exactly the points of the move it takes back", () => {
  const g = Game.fromDeal(6, LINE.slice(0, 12));
  for (let i = 11; i >= 0; i -= 1) {
    assert.equal(scoreOf(g), EXPECTED[i]);
    g.undo();
  }
  assert.equal(scoreOf(g), 0);
  // a run broken by a turn and then undone carries on as one run
  const h = Game.fromDeal(6, [20, 27, TURN]);
  h.undo();
  h.apply(19);
  assert.equal(scoreOf(h), 900); // (Phase 5, agreed edit: 100 + 300 + 500, was 60)
});

test("C2 score: saves of versions 1 and 2 load as they were and their score comes from their moves; new games stay version 2, with no score saved (fix round 5)", () => {
  const memory = (data) => ({ getItem: () => JSON.stringify(data), setItem() {}, removeItem() {} });
  const v1 = fixture("game-v1.json");
  const v2 = fixture("game-v2.json");
  assert.deepEqual(loadGame(memory(v1)).record, v1);
  assert.equal(scoreOf(loadGame(memory(v1)).game), EXPECTED[v1.moves.length - 1]);
  assert.deepEqual(loadGame(memory(v2)).record, v2);
  assert.equal(scoreOf(loadGame(memory(v2)).game), 400); // (Phase 5, agreed edit: was 30)
  assert.deepEqual(newGameRecord(6, "deadbeef", true), { version: 2, id: "deadbeef", deal: 6, moves: [], undos: 0, hints: 0, result: null, fromList: true });
  // a save with a score field (the version 3 tried during the build) is not a save this game writes
  assert.equal(checkGameRecord({ ...v2, version: 3, score: 30 }), null);
  assert.equal(checkGameRecord({ ...v2, score: 30 }), null);
});
