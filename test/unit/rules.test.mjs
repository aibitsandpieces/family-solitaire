// Criterion 1: the rules. Legal and illegal plays (the king and the ace going round), cards turning
// face up when both cards covering them are gone, turning the stock, a win and "No more moves", on
// hand-built positions and on real deals.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COVERED_BY, SLOT_PLACE, dealCards, rankOf } from "../../public/js/deal.js";
import { Game, TURN, isMove } from "../../public/js/rules.js";
import { solve, dealPosition } from "../../public/js/solver.js";
import { R, fill, layout } from "./helpers.mjs";

// Every peak card a 7 except the slots given; the waste an ace; the stock all aces.
const sevens = (changes = {}) => {
  const peak = fill(28, R[7]);
  for (const [slot, rank] of Object.entries(changes)) peak[slot] = rank;
  return peak;
};

test("C1 rules: at the start only the bottom row (slots 18 to 27) is face up", () => {
  const g = new Game(layout(sevens(), R.A, fill(23, R.A)));
  for (let s = 0; s < 28; s += 1) assert.equal(g.isFaceUp(s), s >= 18, `slot ${s}`);
  assert.equal(g.stockLeft, 23);
  assert.equal(g.status, "playing");
});

test("C1 rules: the shape: each card above the bottom row is covered by the two cards that overlap it", () => {
  assert.deepEqual(COVERED_BY.slice(0, 9), [[3, 4], [5, 6], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14], [15, 16], [16, 17]]);
  for (let j = 0; j < 9; j += 1) assert.deepEqual(COVERED_BY[9 + j], [18 + j, 19 + j]);
  for (let s = 0; s < 28; s += 1) {
    for (const c of COVERED_BY[s]) {
      assert.equal(SLOT_PLACE[c].row, SLOT_PLACE[s].row + 1);
      assert.equal(Math.abs(SLOT_PLACE[c].x - SLOT_PLACE[s].x), 0.5, `slot ${c} overlaps half of slot ${s}`);
    }
  }
});

test("C1 rules: a face-up card one rank higher or lower than the open card can be played; others cannot", () => {
  const g = new Game(layout(sevens({ 18: R[6], 19: R[8], 20: R[7], 21: R[5], 22: R[9] }), R[7], fill(23, R.A)));
  assert.ok(g.canPlay(18), "6 on 7");
  assert.ok(g.canPlay(19), "8 on 7");
  assert.ok(!g.canPlay(20), "7 on 7: same rank");
  assert.ok(!g.canPlay(21), "5 on 7: two apart");
  assert.ok(!g.canPlay(22), "9 on 7: two apart");
  assert.deepEqual(g.playableSlots(), [18, 19]);
  assert.ok(g.apply(18));
  assert.equal(rankOf(g.wasteCard), R[6]);
  assert.ok(!g.apply(22), "an illegal play is refused (9 on 6)");
  assert.deepEqual(g.moves, [18]);
});

test("C1 rules: the king and the ace go round: K on A and A on K are allowed, Q on A and 2 on K are not", () => {
  const onAce = new Game(layout(sevens({ 18: R.K, 19: R.Q, 20: R[2] }), R.A, fill(23, R[5])));
  assert.ok(onAce.canPlay(18), "K on A");
  assert.ok(!onAce.canPlay(19), "Q on A");
  assert.ok(onAce.canPlay(20), "2 on A");
  const onKing = new Game(layout(sevens({ 18: R.A, 19: R[2], 20: R.Q }), R.K, fill(23, R[5])));
  assert.ok(onKing.canPlay(18), "A on K");
  assert.ok(!onKing.canPlay(19), "2 on K");
  assert.ok(onKing.canPlay(20), "Q on K");
  // a run that goes round: K, A, 2 then back down 2, A, K
  const run = new Game(layout(sevens({ 18: R.A, 19: R[2], 20: R.K }), R.Q, fill(23, R[5])));
  for (const s of [20, 18, 19]) assert.ok(run.apply(s), `slot ${s}`);
});

test("C1 rules: a face-down card cannot be played even when its rank fits; it turns face up when both covering cards are gone", () => {
  // slot 9 (covered by 18 and 19) is an 8 on a 7: not playable until 18 and 19 are gone
  const g = new Game(layout(sevens({ 9: R[6], 18: R[8], 19: R[7] }), R[7], fill(23, R.A)));
  assert.ok(!g.isFaceUp(9));
  assert.ok(!g.canPlay(9));
  assert.ok(g.apply(18)); // 8 on 7
  assert.ok(!g.isFaceUp(9), "one covering card is still there");
  assert.ok(g.apply(19)); // 7 on 8
  assert.ok(g.isFaceUp(9), "both covering cards are gone");
  assert.ok(g.canPlay(9), "6 on 7");
  // a top card needs both cards of row 2 under it gone, not row 3
  assert.ok(!g.isFaceUp(0));
});

test("C1 rules: tapping the stock turns its next card onto the waste; nothing to turn once it is empty", () => {
  const stock = Array.from({ length: 23 }, (_, i) => i % 13);
  const g = new Game(layout(sevens(), R.A, stock));
  assert.equal(rankOf(g.nextStockCard), 0);
  assert.ok(g.apply(TURN));
  assert.equal(rankOf(g.wasteCard), 0);
  assert.equal(g.stockLeft, 22);
  assert.ok(g.apply(TURN));
  assert.equal(rankOf(g.wasteCard), 1);
  assert.equal(g.waste.length, 3, "the first waste card and two turned");
  for (let i = 2; i < 23; i += 1) if (g.status === "playing") g.apply(TURN);
  assert.equal(g.stockLeft, 0);
  assert.equal(g.nextStockCard, null);
  assert.ok(!g.apply(TURN), "no stock card left");
});

test("C1 rules: \"No more moves\": the stock is empty and nothing can be played; no move is accepted after", () => {
  const g = new Game(layout(sevens(), R.A, fill(23, R.A)));
  for (let i = 0; i < 22; i += 1) assert.ok(g.apply(TURN));
  assert.equal(g.status, "playing", "one stock card is left");
  assert.ok(g.apply(TURN));
  assert.equal(g.status, "lost");
  assert.ok(!g.apply(TURN));
  assert.ok(!g.apply(18));
  // not lost while a card can still be played, even with the stock empty
  const h = new Game(layout(sevens({ 18: R[2] }), R.A, fill(23, R.A)));
  for (let i = 0; i < 23; i += 1) h.apply(TURN);
  assert.equal(h.status, "playing");
  assert.ok(h.apply(18));
  assert.equal(h.status, "lost");
});

test("C1 rules: won when all 28 peak cards are cleared, on a real deal's winning line", () => {
  const result = solve(dealPosition(6));
  assert.equal(result.status, "won");
  const g = Game.fromDeal(6);
  for (const move of result.line) {
    assert.equal(g.status, "playing");
    assert.ok(g.apply(move), `move ${move}`);
  }
  assert.equal(g.status, "won");
  assert.equal(g.peaksLeft, 0);
  assert.ok(!g.apply(TURN), "nothing after a win");
});

test("C1 rules: undo takes back exactly the last move, a play or a turn", () => {
  const g = new Game(layout(sevens({ 18: R[8], 9: R[9], 19: R[7] }), R[7], fill(23, R.A)));
  const states = [];
  const snap = () => JSON.stringify({ c: g.cleared, t: g.turned, w: g.waste, m: g.moves });
  states.push(snap());
  g.apply(18);
  states.push(snap());
  g.apply(TURN);
  states.push(snap());
  assert.equal(g.undo(), TURN);
  assert.equal(snap(), states[1]);
  assert.equal(g.undo(), 18);
  assert.equal(snap(), states[0]);
  assert.equal(g.undo(), null);
});

test("C1 rules: a game built from a list of moves refuses an illegal one; moves are slot numbers or \"s\"", () => {
  assert.throws(() => Game.fromDeal(6, [0]), /illegal/);
  assert.ok(isMove(0) && isMove(27) && isMove("s"));
  for (const bad of [-1, 28, 1.5, "1", null, "t"]) assert.ok(!isMove(bad), String(bad));
  const { peak } = dealCards(6);
  assert.equal(peak.length, 28);
});
