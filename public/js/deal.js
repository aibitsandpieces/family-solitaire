// The cards, the shape of the three peaks and the deal generator. Plain code, no words.
//
// A card is a number 0 to 51: suit * 13 + rank. Suits in the order clubs (0), diamonds (1),
// hearts (2), spades (3); rank 0 is the ace, 1 to 9 the two to the ten, 10 the jack, 11 the queen,
// 12 the king.
//
// The deal for a deal number n (a whole number from 1 to 1,000,000):
// 1. Start from the cards in order 0, 1, ..., 51.
// 2. Shuffle them with Fisher-Yates driven by mulberry32 seeded with n: for i from 51 down to 1,
//    take r = the next random number (0 <= r < 1), j = floor(r * (i + 1)), and swap places i and j.
// 3. Places 0 to 27 of the shuffled cards go to the peak slots 0 to 27 (below), place 28 is the first
//    card on the waste, and places 29 to 51 are the stock, top first (place 29 is turned first).
//
// The peak slots: row 1 (the three tops) is slots 0 to 2, row 2 slots 3 to 8, row 3 slots 9 to 17
// and row 4 (the bottom row, face up at the start) slots 18 to 27, each row from left to right.
// A card is covered by the two cards of the row below that overlap it, and turns face up (and can be
// played) when both are gone.
import { seededRandom } from "./random.js";

export const DEAL_MIN = 1;
export const DEAL_MAX = 1_000_000;
export const PEAK_COUNT = 28;
export const STOCK_COUNT = 23;
export const ALL_CLEARED = 2 ** PEAK_COUNT - 1;

export const rankOf = (card) => card % 13;
export const suitOf = (card) => Math.floor(card / 13);

// COVERED_BY[slot]: the two slots that cover it (none for the bottom row).
export const COVERED_BY = (() => {
  const out = [];
  for (let p = 0; p < 3; p += 1) out[p] = [3 + 2 * p, 4 + 2 * p];
  for (let q = 0; q < 6; q += 1) {
    const p = Math.floor(q / 2);
    const k = q % 2;
    out[3 + q] = [9 + 3 * p + k, 10 + 3 * p + k];
  }
  for (let j = 0; j < 9; j += 1) out[9 + j] = [18 + j, 19 + j];
  for (let i = 18; i < 28; i += 1) out[i] = [];
  return out;
})();

// Where each slot is drawn: its row (0 at the top) and its left edge in card widths ("pitches")
// from the left of the table. The bottom row's ten cards sit side by side; each card above sits
// over the middle of the two that cover it.
export const SLOT_PLACE = (() => {
  const out = [];
  for (let p = 0; p < 3; p += 1) out[p] = { row: 0, x: 3 * p + 1.5 };
  for (let q = 0; q < 6; q += 1) out[3 + q] = { row: 1, x: 3 * Math.floor(q / 2) + (q % 2) + 1 };
  for (let j = 0; j < 9; j += 1) out[9 + j] = { row: 2, x: j + 0.5 };
  for (let i = 0; i < 10; i += 1) out[18 + i] = { row: 3, x: i };
  return out;
})();

export function isDealNumber(n) {
  return Number.isInteger(n) && n >= DEAL_MIN && n <= DEAL_MAX;
}

// The shuffled cards for deal number n.
export function shuffledCards(n) {
  if (!isDealNumber(n)) throw new RangeError(String(n)); // not a deal number
  const cards = Array.from({ length: 52 }, (_, i) => i);
  const random = seededRandom(n);
  for (let i = 51; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

// { peak: 28 cards by slot, waste: the first waste card, stock: 23 cards, top first }
export function dealCards(n) {
  const cards = shuffledCards(n);
  return { peak: cards.slice(0, 28), waste: cards[28], stock: cards.slice(29) };
}

// One rank up or down, the king and the ace going round.
export function ranksTouch(a, b) {
  const d = (a - b + 13) % 13;
  return d === 1 || d === 12;
}
