// The score, in plain code with no words. It depends only on the deal and the moves, so it is worked
// out again from them whenever it is needed (undo takes back exactly the points of the move it takes
// back, and a save of an older version gets its score from its moves).
// Phase 5 (the owner's change, 15 December 2026): the well-known TriPeaks scoring (its rules, not
// anyone's art or names):
// - A streak is the cards played since the last turn of the stock (or the start). The k-th card of a
//   streak scores 100 + 200 x (k - 1): 100, 300, 500, 700 and so on, so a streak of n cards scores
//   100 x n x n. Turning the stock ends the streak.
// - Clearing a peak (playing its top card, slot 0, 1 or 2) scores 500 for the first peak cleared in the
//   game, 1,000 for the second and 5,000 for the third.
// No bonus for stock cards left; no points taken away for hints or undo. The most a deal can score is
// one streak of all 28 cards: 78,400 + 6,500 = 84,900.
// (Versions 2 to 4 scored 10 x the card's place in the run, 100 a peak top and 50 a stock card left at
// a win; those scores stay in family-solitaire:score as they were, no longer shown.)
import { Game, TURN } from "./rules.js";

export const SCORE = { streakFirst: 100, streakStep: 200, peaks: [500, 1000, 5000] };
export const PEAK_TOPS = [0, 1, 2];
export const MAX_SCORE = 84_900;

// The score after each move: an array as long as the moves, each entry the total so far.
export function scoreSteps(layout, moves) {
  return walk(layout, moves).totals;
}

function walk(layout, moves) {
  const game = new Game(layout);
  const totals = [];
  let total = 0;
  let streak = 0;
  let longest = 0;
  let peaks = 0;
  for (const move of moves) {
    if (!game.apply(move)) throw new Error(`illegal-move:${JSON.stringify(move)}`);
    if (move === TURN) {
      streak = 0;
    } else {
      streak += 1;
      longest = Math.max(longest, streak);
      total += SCORE.streakFirst + SCORE.streakStep * (streak - 1);
      if (PEAK_TOPS.includes(move)) {
        total += SCORE.peaks[peaks];
        peaks += 1;
      }
    }
    totals.push(total);
  }
  return { totals, longest, streak };
}

// The score of a game (a Game, worked out from its layout and moves).
export function scoreOf(game) {
  const steps = scoreSteps(game.layout, game.moves);
  return steps.length === 0 ? 0 : steps[steps.length - 1];
}

// The longest streak in a game: the most cards played in a row without turning the stock.
export function longestStreak(game) {
  return walk(game.layout, game.moves).longest;
}
