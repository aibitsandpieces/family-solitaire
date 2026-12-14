// The solver: proves, in plain code, whether a TriPeaks position can still be won.
//
// It searches every line of play depth first. A state is (which peak cards are gone, how many stock
// cards are turned, the rank of the open waste card): suits never matter for play, so two states
// with the same three are the same. Each state is looked at once; a state already seen cannot lead
// to a win (or the search would have stopped there).
//
// Moves are tried in a fixed order: the playable peak cards by slot number, then turning the stock.
// So the same position always gives the same answer and the same line, on every device.
//
// The amount of work is limited by a count of states looked at (STEP_LIMIT), never by time, so the
// answer does not depend on how fast the device is:
// - "won": a winning line was found (the whole line is returned; every move in it is legal);
// - "lost": every reachable state was looked at and none wins (a proof that it cannot be won);
// - "unknown": the limit was reached first. The game then says nothing rather than guess.
//
// The solver knows the face-down cards and the stock order: that is the only way to prove anything.
//
// The easy rule (isEasy): a deal is easy when the solver proves it can be won and a seeded player who
// plays whenever they can (a random playable peak card; the stock only when nothing can be played)
// wins at least EASY.wins of EASY.playouts games. This share is the game's estimate of how many ways
// there are to win; the winning sequences themselves are not counted.
import { ALL_CLEARED, COVERED_BY, PEAK_COUNT, STOCK_COUNT, dealCards, rankOf, ranksTouch } from "./deal.js";
import { seededRandom } from "./random.js";

export const STEP_LIMIT = 1_000_000;
export const EASY = { playouts: 200, wins: 100, seedOffset: 1_000_000 };
const TURN = "s";

// A set of states in typed arrays (open addressing), reused between searches: a slot belongs to the
// current search only if its stamp is the current one, so nothing needs clearing.
const BITS = 21;
const SIZE = 2 ** BITS;
const MASK = SIZE - 1;
let keys = null;
let stamps = null;
let stamp = 0;

function freshSet() {
  if (!keys) {
    keys = new Float64Array(SIZE);
    stamps = new Uint32Array(SIZE);
  }
  stamp += 1;
  if (stamp === 0xffffffff) {
    stamps.fill(0);
    stamp = 1;
  }
}

// Adds key; returns false if it was already there.
function addKey(key) {
  const lo = key % 4294967296;
  const hi = Math.floor(key / 4294967296);
  let h = Math.imul(lo ^ Math.imul(hi + 0x7f4a7c15, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  let i = h & MASK;
  for (;;) {
    if (stamps[i] !== stamp) {
      stamps[i] = stamp;
      keys[i] = key;
      return true;
    }
    if (keys[i] === key) return false;
    i = (i + 1) & MASK;
  }
}

// A covering bit mask per slot: the slot is free when all its covering bits are set.
const COVER_MASK = COVERED_BY.map((list) => list.reduce((m, s) => m + 2 ** s, 0));
const BIT = Array.from({ length: PEAK_COUNT }, (_, s) => 2 ** s);

// pos: { peakRanks: [28], stockRanks: [23], cleared, turned, wasteRank } (Game.position()).
export function solve(pos, { limit = STEP_LIMIT } = {}) {
  // the set of states would fill up past half its size (and its search slow to a crawl)
  if (!(Number.isInteger(limit) && limit >= 0 && limit <= SIZE / 2)) throw new RangeError(String(limit));
  const { peakRanks, stockRanks } = pos;
  freshSet();
  let steps = 0;
  let hitLimit = false;
  const line = [];

  const dfs = (cleared, turned, waste) => {
    if (cleared === ALL_CLEARED) return true;
    if (steps >= limit) {
      hitLimit = true;
      return false;
    }
    if (!addKey((cleared * 24 + turned) * 13 + waste)) return false;
    steps += 1;
    for (let s = 0; s < PEAK_COUNT; s += 1) {
      if ((cleared & BIT[s]) !== 0 || (cleared & COVER_MASK[s]) !== COVER_MASK[s]) continue;
      if (!ranksTouch(peakRanks[s], waste)) continue;
      line.push(s);
      if (dfs(cleared + BIT[s], turned, peakRanks[s])) return true;
      line.pop();
      if (hitLimit) return false;
    }
    if (turned < STOCK_COUNT) {
      line.push(TURN);
      if (dfs(cleared, turned + 1, stockRanks[turned])) return true;
      line.pop();
    }
    return false;
  };

  const won = dfs(pos.cleared, pos.turned, pos.wasteRank);
  if (won) return { status: "won", line: line.slice(), steps };
  return { status: hitLimit ? "unknown" : "lost", line: null, steps };
}

export function dealPosition(n) {
  const { peak, waste, stock } = dealCards(n);
  return { peakRanks: peak.map(rankOf), stockRanks: stock.map(rankOf), cleared: 0, turned: 0, wasteRank: rankOf(waste) };
}

// How many of `games` games a player who plays whenever they can wins, with seeded random choices.
export function playoutWins(pos, games, seed) {
  const random = seededRandom(seed);
  const { peakRanks, stockRanks } = pos;
  let wins = 0;
  for (let g = 0; g < games; g += 1) {
    let cleared = pos.cleared;
    let turned = pos.turned;
    let waste = pos.wasteRank;
    for (;;) {
      if (cleared === ALL_CLEARED) {
        wins += 1;
        break;
      }
      const options = [];
      for (let s = 0; s < PEAK_COUNT; s += 1) {
        if ((cleared & BIT[s]) === 0 && (cleared & COVER_MASK[s]) === COVER_MASK[s] && ranksTouch(peakRanks[s], waste)) options.push(s);
      }
      if (options.length > 0) {
        const s = options[Math.floor(random() * options.length)];
        cleared += BIT[s];
        waste = peakRanks[s];
      } else if (turned < STOCK_COUNT) {
        waste = stockRanks[turned];
        turned += 1;
      } else break;
    }
  }
  return wins;
}

// The easy rule for deal number n: { status, steps, line, wins, easy }.
export function isEasy(n, { limit = STEP_LIMIT } = {}) {
  const pos = dealPosition(n);
  const result = solve(pos, { limit });
  const wins = result.status === "won" ? playoutWins(pos, EASY.playouts, EASY.seedOffset + n) : null;
  return { ...result, wins, easy: result.status === "won" && wins >= EASY.wins };
}
