// Phase 2 criterion 2: the score. A scripted game (deal 6's winning line) gives exactly the expected
// score after every move: runs of 10, 20, 30..., a turn of the stock ending the run, 100 for each
// peak's top card and, at the win, 50 for each stock card not turned. Undo takes back exactly the
// points of the move it takes back. Saves of versions 1 and 2 load and get their score from their
// moves; a version 3 save's score must match its moves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game, TURN } from "../../public/js/rules.js";
import { SCORE, scoreOf, scoreSteps } from "../../public/js/score.js";
import { checkGameRecord, loadGame, newGameRecord } from "../../public/js/storage.js";

const fixture = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8"));
const LINE = [20, 27, 19, 22, "s", "s", 23, "s", 10, 18, 21, 25, "s", 9, 13, 12, 5, "s", 3, "s", 24, 11, "s", 26, 17, 15, "s", 14, "s", "s", 4, "s", 0, "s", 16, "s", 7, "s", 6, "s", "s", "s", 1, "s", "s", 8, 2];
// Worked out by hand from the rule: the run's 10, 20, 30, 40; turns score nothing and end the run;
// 0 and 1 are peak tops (+100 with their run points); the last move, 2, is a peak top, the second card
// of a run (+20 +100) and wins with 4 stock cards left (+200).
const EXPECTED = [10, 30, 60, 100, 100, 100, 110, 110, 120, 140, 170, 210, 210, 220, 240, 270, 310, 310, 320, 320, 330, 350, 350, 360, 380, 410, 410, 420, 420, 420, 430, 430, 540, 540, 550, 550, 560, 560, 570, 570, 570, 570, 680, 680, 680, 690, 1010];

test("C2 score: the rule's numbers", () => {
  assert.deepEqual(SCORE, { perRunCard: 10, peakTop: 100, perStockCardLeft: 50 });
});

test("C2 score: a scripted game gives exactly the expected score after every move (runs, a turn ending the run, peak tops, the win)", () => {
  const g = Game.fromDeal(6);
  assert.deepEqual(scoreSteps(g.layout, LINE), EXPECTED);
  const won = Game.fromDeal(6, LINE);
  assert.equal(won.status, "won");
  assert.equal(won.stockLeft, 4);
  assert.equal(scoreOf(won), 1010);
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
  assert.equal(scoreOf(h), 60);
});

test("C2 score: saves of versions 1 and 2 load as they were and their score comes from their moves; a version 3 save's score must match", () => {
  const memory = (data) => ({ getItem: () => JSON.stringify(data), setItem() {}, removeItem() {} });
  const v1 = fixture("game-v1.json");
  const v2 = fixture("game-v2.json");
  const v3 = fixture("game-v3.json");
  assert.deepEqual(loadGame(memory(v1)).record, v1);
  assert.equal(scoreOf(loadGame(memory(v1)).game), EXPECTED[v1.moves.length - 1]);
  assert.deepEqual(loadGame(memory(v2)).record, v2);
  assert.equal(scoreOf(loadGame(memory(v2)).game), 30);
  assert.deepEqual(loadGame(memory(v3)).record, v3);
  assert.equal(scoreOf(loadGame(memory(v3)).game), 100);
  assert.equal(checkGameRecord({ ...v3, score: 101 }), null, "a score that does not match the moves");
  assert.equal(checkGameRecord({ ...v3, score: -1 }), null);
  assert.equal(checkGameRecord((({ score, ...rest }) => rest)(v3)), null);
  assert.deepEqual(newGameRecord(6, "deadbeef", true), { version: 3, id: "deadbeef", deal: 6, moves: [], undos: 0, hints: 0, result: null, fromList: true, score: 0 });
});
