// Criterion 3: a hint is always a move from which the solver proves a win, or one of the two exact
// messages "This deal can no longer be won." and "No hint found."; never anything else.
// The hint is the first move of the solver's line from the current position (public/js/app.js asks
// the solver in js/solver-worker.js). Checked here on positions reached by seeded play on real deals.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game, TURN } from "../../public/js/rules.js";
import { seededRandom } from "../../public/js/random.js";
import { solve } from "../../public/js/solver.js";
import { HINT } from "../../public/js/words.js";
import { bruteForce } from "./brute.mjs";

const pub = (f) => readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8");

// Positions on deals 1 to 40, after seeded play that sometimes turns the stock when it could play.
function positions() {
  const out = [];
  for (let deal = 1; deal <= 40; deal += 1) {
    const random = seededRandom(7000 + deal);
    const g = Game.fromDeal(deal);
    for (let step = 0; step < 45 && g.status === "playing"; step += 1) {
      if (step % 5 === 0) out.push({ deal, g: Game.fromDeal(deal, g.moves) });
      const options = g.playableSlots();
      g.apply(options.length > 0 && (random() < 0.8 || g.stockLeft === 0) ? options[Math.floor(random() * options.length)] : TURN);
    }
  }
  return out;
}

test("C3 hints: from every position the answer is a move after which a win is proved, or a proved loss; the brute-force search agrees", () => {
  const all = positions();
  assert.ok(all.length > 300);
  let won = 0;
  let lost = 0;
  for (const { deal, g } of all) {
    const r = solve(g.position());
    assert.notEqual(r.status, "unknown");
    if (r.status === "won") {
      won += 1;
      const first = r.line[0];
      assert.ok(first === TURN ? g.stockLeft > 0 : g.canPlay(first), "the hinted move is legal");
      const after = Game.fromDeal(deal, [...g.moves, first]);
      assert.equal(solve(after.position()).status, "won", "the deal is still winnable after the hinted move");
    } else {
      lost += 1;
      if (g.stockLeft <= 12) assert.equal(bruteForce(g).status, "lost", "the independent search agrees it cannot be won");
    }
  }
  assert.ok(won > 50 && lost > 50, `${won} won, ${lost} lost`);
});

test("C3 hints: the only words a hint can show are the exact ones agreed", () => {
  assert.equal(HINT.lost, "This deal can no longer be won.");
  assert.equal(HINT.none, "No hint found.");
  assert.equal(HINT.turn, "Turn the next card.");
  assert.equal(HINT.play, "Play the {card}.");
  // the game shows a played card only when the solver said "won" and the move is legal; "lost" only on
  // a proved loss; everything else (unknown, a failed worker, no answer in time) is "No hint found."
  const app = pub("js/app.js");
  assert.match(app, /answer\?\.status === "won"/);
  assert.match(app, /answer\?\.status === "lost"/);
  assert.match(app, /hint = \{ kind: "none" \};/);
  const worker = pub("js/solver-worker.js");
  assert.match(worker, /result\.status === "won" && result\.line\.length > 0 \? result\.line\[0\] : null/);
});
