// The rules of TriPeaks, in plain code with no words.
// A game is a layout (the cards as dealt) and the list of moves made: a move is a peak slot number
// (0 to 27, that card played onto the waste) or "s" (the next stock card turned onto the waste).
// Everything else (which cards are gone or face up, the waste, what can be played, won or lost) is
// worked out from those, so undo is simply taking the last move off the list.
import { ALL_CLEARED, COVERED_BY, PEAK_COUNT, STOCK_COUNT, dealCards, rankOf, ranksTouch } from "./deal.js";

export const TURN = "s";

export function isMove(move) {
  return move === TURN || (Number.isInteger(move) && move >= 0 && move < PEAK_COUNT);
}

export class Game {
  // layout: { peak: [28 cards], waste: card, stock: [23 cards, top first] }
  constructor(layout, moves = []) {
    this.layout = layout;
    this.moves = [];
    this.cleared = 0; // bit s set: the card in slot s is gone
    this.turned = 0; // how many stock cards have been turned
    this.waste = [layout.waste]; // bottom first; the last is the open card
    for (const move of moves) {
      if (!this.apply(move)) throw new Error(`illegal-move:${JSON.stringify(move)}`);
    }
  }

  static fromDeal(n, moves = []) {
    return new Game(dealCards(n), moves);
  }

  isCleared(slot) {
    return (this.cleared & (2 ** slot)) !== 0;
  }

  // Face up: still there and not covered (both covering cards gone).
  isFaceUp(slot) {
    return !this.isCleared(slot) && COVERED_BY[slot].every((c) => this.isCleared(c));
  }

  get wasteCard() {
    return this.waste[this.waste.length - 1];
  }

  get stockLeft() {
    return STOCK_COUNT - this.turned;
  }

  get nextStockCard() {
    return this.turned < STOCK_COUNT ? this.layout.stock[this.turned] : null;
  }

  canPlay(slot) {
    return Number.isInteger(slot) && slot >= 0 && slot < PEAK_COUNT && this.isFaceUp(slot) && ranksTouch(rankOf(this.layout.peak[slot]), rankOf(this.wasteCard));
  }

  canTurn() {
    return this.status === "playing" && this.turned < STOCK_COUNT;
  }

  playableSlots() {
    const out = [];
    for (let s = 0; s < PEAK_COUNT; s += 1) if (this.canPlay(s)) out.push(s);
    return out;
  }

  get peaksLeft() {
    let n = 0;
    for (let s = 0; s < PEAK_COUNT; s += 1) if (!this.isCleared(s)) n += 1;
    return n;
  }

  // "won" when every peak card is gone, "lost" when the stock is empty and nothing can be played.
  get status() {
    if (this.cleared === ALL_CLEARED) return "won";
    if (this.turned === STOCK_COUNT && this.playableSlots().length === 0) return "lost";
    return "playing";
  }

  // Makes the move if it is legal; returns true if it was made.
  apply(move) {
    if (this.status !== "playing") return false;
    if (move === TURN) {
      if (this.turned >= STOCK_COUNT) return false;
      this.waste.push(this.layout.stock[this.turned]);
      this.turned += 1;
    } else {
      if (!this.canPlay(move)) return false;
      this.cleared += 2 ** move;
      this.waste.push(this.layout.peak[move]);
    }
    this.moves.push(move);
    return true;
  }

  // Takes back the last move; returns the move, or null if there was none.
  undo() {
    if (this.moves.length === 0) return null;
    const moves = this.moves.slice(0, -1);
    const last = this.moves[this.moves.length - 1];
    const again = new Game(this.layout, moves);
    Object.assign(this, { moves: again.moves, cleared: again.cleared, turned: again.turned, waste: again.waste });
    return last;
  }

  // What the solver needs: ranks only (suits never matter for play).
  position() {
    return {
      peakRanks: this.layout.peak.map(rankOf),
      stockRanks: this.layout.stock.map(rankOf),
      cleared: this.cleared,
      turned: this.turned,
      wasteRank: rankOf(this.wasteCard),
    };
  }
}
