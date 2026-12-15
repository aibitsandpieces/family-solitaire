// The score, in plain code with no words. It depends only on the deal and the moves, so it is worked
// out again from them whenever it is needed (undo takes back exactly the points of the move it takes
// back, and a save of an older version gets its score from its moves).
// - A card played scores 10 times its place in the current run: the run is the cards played since the
//   last turn of the stock (or the start), so 10, 20, 30 and so on. Turning the stock ends the run.
// - Clearing the top card of a peak (slots 0, 1 and 2) scores a bonus of 100.
// - A win scores a bonus of 50 for each stock card not yet turned.
// No points are taken away for hints or undo.
import { Game, TURN } from "./rules.js";

export const SCORE = { perRunCard: 10, peakTop: 100, perStockCardLeft: 50 };
export const PEAK_TOPS = [0, 1, 2];

// The score after each move: an array as long as the moves, each entry the total so far.
export function scoreSteps(layout, moves) {
  const game = new Game(layout);
  const totals = [];
  let total = 0;
  let run = 0;
  for (const move of moves) {
    if (!game.apply(move)) throw new Error(`illegal-move:${JSON.stringify(move)}`);
    if (move === TURN) {
      run = 0;
    } else {
      run += 1;
      total += SCORE.perRunCard * run;
      if (PEAK_TOPS.includes(move)) total += SCORE.peakTop;
    }
    if (game.status === "won") total += SCORE.perStockCardLeft * game.stockLeft;
    totals.push(total);
  }
  return totals;
}

// The score of a game (a Game, worked out from its layout and moves).
export function scoreOf(game) {
  const steps = scoreSteps(game.layout, game.moves);
  return steps.length === 0 ? 0 : steps[steps.length - 1];
}
