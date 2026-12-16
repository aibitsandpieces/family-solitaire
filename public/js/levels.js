// The weekly levels (Phase 5), in plain code with no words: the week's twelve boards, the themes, the
// card backs and the tables, and the progress and rewards kept in family-solitaire:levels.
//
// Each week (week.js) has four levels of three boards. Week w's boards are
// LEVEL_DEALS[12 * (w mod LEVEL_WEEKS) + 3 * (level - 1) + (board - 1)] (level-deals.js: easy deals
// proved winnable, ascending, none in free play's list), so every device gets the same boards for a
// week and none repeats within it. Level 1 is open at the start of the week; the next opens once all
// three boards of the one before are won. Boards can be played again as often as wanted.
//
// Rewards: finishing level n (in any week) unlocks card back n of every theme, and XP_LEVEL XP; all
// four in a week unlock the next table in TABLES and XP_WEEK more. A reward is given in the same write
// that ticks the level's third board, and only if that board was not ticked already, so two tabs or a
// reload never give it twice.
// Phase 6 (Version 6): each level has a fourth board, its level board ("the Spring board"), from a
// second list (LEVEL_BOARD_DEALS[4 * (w mod LEVEL_WEEKS) + (level - 1)]). Winning a level's three boards
// unlocks its card back and opens its level board; winning the level board finishes the level (its XP,
// the level-complete screen, the next level). The level total is boards 1 to 3 only (the owner's
// correction, 16 December 2026): the level board's score stands alone. The progress is kept in a new
// key, family-solitaire:levels-2, with 16 ticks; Version 5's key is read once to carry its progress over
// (fromVersion5) and never written.
import { LEVEL_BOARD_DEALS, LEVEL_DEALS, LEVEL_WEEKS } from "./level-deals.js";
import { checkGroup, emptyGroup } from "./stats.js";

export const LEVEL_COUNT = 4;
export const BOARD_COUNT = 3; // the level's ordinary boards
export const LEVEL_BOARD = 4; // (Phase 6) the level board's number
export const PER_LEVEL = 4; // places a level takes in the ticks (its three boards and its level board)
// (Phase 5 addendum, the owner's change: the XP rewards scale with the new scoring)
export const XP_LEVEL = 5000;
export const XP_WEEK = 10000;
// (Phase 5 addendum) A level's total is the sum of its three boards' best winning scores this week; the
// milestones, never needed for anything: 20,000 after board 1, 40,000 after boards 1 and 2, 60,000 after
// all three.
export const MILESTONES = [20000, 40000, 60000];
export const COUNTED_LEVEL_GAMES = 20;

// The themes, in Settings' order; each theme's four backs are named after its four levels (file names
// only: the words are in words.js, THEMES).
export const THEMES = ["mountain", "seasons", "day", "garden"];
export const BACK_NAMES = {
  mountain: ["foothills", "valley", "ridge", "summit"],
  seasons: ["spring", "summer", "autumn", "winter"],
  day: ["dawn", "morning", "afternoon", "evening"],
  garden: ["seed", "sprout", "bloom", "orchard"],
};
export const DEFAULT_THEME = "mountain";
export const DEFAULT_BACK = "blue";
// "mountain-1" ... "garden-4", after our own blue back
export const BACKS = [DEFAULT_BACK, ...THEMES.flatMap((t) => [1, 2, 3, 4].map((n) => `${t}-${n}`))];
// Classic green first (the default, always there), then the order they unlock in.
export const TABLES = ["green", "blue", "burgundy", "teal", "charcoal", "walnut"];
export const DEFAULT_TABLE = "green";
// The three felt colours of each table: the middle, halfway and the edge.
// (Teal's middle is darker than the approved design page's #24807a, so every word reads at 4.5:1 or
// more; agreed at the Phase 5 clarify gate, question 21.)
export const TABLE_COLOURS = {
  green: ["#2a7339", "#20592c", "#17431f"],
  blue: ["#2b5a8a", "#1f4570", "#142e4d"],
  burgundy: ["#8a2f3f", "#6e2232", "#4a1622"],
  teal: ["#20736e", "#1b6460", "#114541"],
  charcoal: ["#4a4d52", "#383a3e", "#232427"],
  walnut: ["#8a5a36", "#6e4527", "#4a2c17"],
};

// "backs/mountain-2-valley.svg"
export function backFile(back) {
  const [theme, n] = back.split("-");
  return `backs/${theme}-${n}-${BACK_NAMES[theme][Number(n) - 1]}.svg`;
}
export const backLevel = (back) => (back === DEFAULT_BACK ? 0 : Number(back.split("-")[1]));

// The deal of a board (level 1 to 4, board 1 to 3, or 4 for the level board) in week w.
export function boardDeal(week, level, board) {
  const w = ((week % LEVEL_WEEKS) + LEVEL_WEEKS) % LEVEL_WEEKS;
  if (board === LEVEL_BOARD) return LEVEL_BOARD_DEALS[LEVEL_COUNT * w + (level - 1)];
  return LEVEL_DEALS[12 * w + BOARD_COUNT * (level - 1) + (board - 1)];
}

// The week's 16 deals, level by level, each level's level board last.
export function weekBoards(week) {
  const out = [];
  for (let level = 1; level <= LEVEL_COUNT; level += 1) for (let board = 1; board <= PER_LEVEL; board += 1) out.push(boardDeal(week, level, board));
  return out;
}

// The place of a board in the ticks and scores.
export const place = (level, board) => PER_LEVEL * (level - 1) + (board - 1);

// ---- Progress: { version: 1, week, boards, scores, backs, weeks, levels, games, counted, bestTotal, reached } ----
// (Phase 6: family-solitaire:levels-2; the same fields as Version 5's family-solitaire:levels, with 16
// ticks and 16 scores, each level's three boards then its level board. backs counts the levels whose
// three boards were won; levels the levels finished by their level board; the level total and its
// milestones are boards 1 to 3 only, as in Version 5.)
// week: the week the ticks are for (null before any); boards: 16 ticks, level 1's four first;
// backs: the highest level ever finished (back n is unlocked when backs >= n); weeks: the weeks with all
// four levels finished (tables unlocked: min(weeks, 5)); levels: every level finished; games: the
// level games' statistics (as free play's group); counted: the ids of the last level games counted;
// scores: each ticked board's best winning score this week (null for a board not won); bestTotal: the
// best total of a level with all three boards won (null before any); reached: the levels (one a week
// each) whose total reached the last milestone, 60,000.

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
const isGameId = (id) => typeof id === "string" && /^[0-9a-f]{8}$/.test(id);
const keysAre = (o, keys) => o !== null && typeof o === "object" && !Array.isArray(o) && Object.keys(o).sort().join() === [...keys].sort().join();
// (Phase 6: backWeeks, the week each level's back was first unlocked, so the level-complete screen can
// say "New card back" truly; null when it was unlocked before Version 6 or not yet)
const LEVEL_KEYS = ["version", "week", "boards", "scores", "backs", "weeks", "levels", "games", "counted", "bestTotal", "reached", "backWeeks"];
const SLOTS = LEVEL_COUNT * PER_LEVEL;
const noScores = () => Array(SLOTS).fill(null);
const noTicks = () => Array(SLOTS).fill(false);

export function emptyLevels(week = null) {
  return { version: 1, week, boards: noTicks(), scores: noScores(), backs: 0, weeks: 0, levels: 0, games: emptyGroup(), counted: [], bestTotal: null, reached: 0, backWeeks: [null, null, null, null] };
}

// A level's three ordinary boards all won (its back unlocked, its level board open).
export const threeDone = (boards, level) => [1, 2, 3].every((b) => boards[place(level, b)]);
// A level finished: its level board won.
export const levelDone = (boards, level) => boards[place(level, LEVEL_BOARD)];
export const isOpen = (boards, level) => level === 1 || levelDone(boards, level - 1);
// Whether a board can be played: its level open, and for the level board its three boards won.
export const boardOpen = (boards, level, board) => isOpen(boards, level) && (board !== LEVEL_BOARD || threeDone(boards, level));
export const weekDone = (boards) => levelDone(boards, LEVEL_COUNT);
// How many levels are finished this week (they finish in order).
export const levelsDone = (boards) => [1, 2, 3, 4].filter((l) => levelDone(boards, l)).length;

export function checkLevels(data) {
  if (!keysAre(data, LEVEL_KEYS) || data.version !== 1) return null;
  if (!(data.week === null || Number.isSafeInteger(data.week))) return null;
  const b = data.boards;
  if (!Array.isArray(b) || b.length !== SLOTS || !b.every((x) => typeof x === "boolean")) return null;
  if (data.week === null && b.some(Boolean)) return null;
  // a board is ticked only where it could be played: a level that was open, and a level board only
  // once its three boards were won
  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    for (let board = 1; board <= PER_LEVEL; board += 1) if (b[place(level, board)] && !boardOpen(b, level, board)) return null;
  }
  if (!Number.isSafeInteger(data.backs) || data.backs < 0 || data.backs > LEVEL_COUNT) return null;
  if (![data.weeks, data.levels].every(isCount)) return null;
  const done = levelsDone(b);
  const three = [1, 2, 3, 4].filter((l) => threeDone(b, l)).length;
  if (data.backs < three || data.levels < done || data.levels < LEVEL_COUNT * data.weeks) return null;
  if (weekDone(b) && data.weeks < 1) return null;
  const games = checkGroup(data.games);
  if (!games) return null;
  const c = data.counted;
  if (!Array.isArray(c) || c.length > COUNTED_LEVEL_GAMES || !c.every(isGameId) || new Set(c).size !== c.length) return null;
  const sc = data.scores;
  // a ticked board has its best winning score; a level board ticked when Version 5's progress was carried
  // over (its level finished under Version 5) may have none
  if (!Array.isArray(sc) || sc.length !== b.length || !sc.every((x, i) => (b[i] ? isCount(x) || (x === null && i % PER_LEVEL === PER_LEVEL - 1) : x === null))) return null;
  if (!(data.bestTotal === null || isCount(data.bestTotal)) || !isCount(data.reached)) return null;
  // (after the Phase 6 fresh review: reached counts levels across every week, so it is not bounded by
  // backs; only a level that reached 60,000 makes it more than 0)
  if (data.reached > 0 && (data.bestTotal ?? 0) < MILESTONES[2]) return null;
  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    if (threeDone(b, level) && sc.slice(place(level, 1), place(level, 4)).every((x) => x !== null) && (data.bestTotal === null || data.bestTotal < levelTotal(sc, level))) return null;
  }
  const bw = data.backWeeks;
  if (!Array.isArray(bw) || bw.length !== LEVEL_COUNT || !bw.every((x, k) => x === null || (Number.isSafeInteger(x) && data.backs > k))) return null;
  return { version: 1, week: data.week, boards: [...b], scores: [...sc], backs: data.backs, weeks: data.weeks, levels: data.levels, games, counted: [...c], bestTotal: data.bestTotal, reached: data.reached, backWeeks: [...bw] };
}

// The store as it stands in week w: a store for another week keeps its rewards and starts the week's
// ticks again (the week before closed, or the clock moved).
export function forWeek(store, week) {
  if (store.week === week) return store;
  return { ...store, week, boards: noTicks(), scores: noScores() };
}

// A level's total this week: the sum of its three boards' best winning scores (boards not won count 0).
// The level board's score is never part of it (the owner's correction, 16 December 2026).
export function levelTotal(scores, level) {
  return [1, 2, 3].reduce((sum, b) => sum + (scores[place(level, b)] ?? 0), 0);
}

// The level total shown while board b of a level is played: the other two boards' best winning scores
// this week, plus this board's score as it goes (so a board played again is never counted twice).
export function runningTotal(scores, level, board, score) {
  return [1, 2, 3].filter((x) => x !== board).reduce((sum, x) => sum + (scores[place(level, x)] ?? 0), score);
}

// Keeps a winning score of a board of week w that is ticked (its best this week), and the level's
// total: the best total, and one more level reaching the last milestone when its total first gets there.
export function recordWin(store, week, level, board, score) {
  const i = place(level, board);
  if (store.week !== week || !store.boards[i] || (store.scores[i] !== null && store.scores[i] >= score)) return store;
  const before = levelTotal(store.scores, level);
  const scores = [...store.scores];
  scores[i] = score;
  const next = { ...store, scores };
  if (board === LEVEL_BOARD) return next; // the level board's score stands alone
  if (threeDone(store.boards, level)) {
    const total = levelTotal(scores, level);
    next.bestTotal = Math.max(store.bestTotal ?? 0, total);
    const last = MILESTONES[MILESTONES.length - 1];
    // (before the last board's first win, before is the other two boards' sum: below 60,000 or not)
    const wasDone = store.scores.slice(place(level, 1), place(level, 4)).every((x) => x !== null);
    if (total >= last && !(wasDone && before >= last)) next.reached = store.reached + 1;
  }
  return next;
}

// Whether the store shows any progress in its own week (a tick), so a new week can be said to begin.
export const hasTicks = (store) => store.boards.some(Boolean);

// The newer of two copies (storage's and the page's): the later week, then the more levels finished,
// ticks and level games played (they only grow within a week). Ties go to the first (storage's).
export function newer(a, b) {
  const rank = (s) => [s.week ?? -Infinity, s.levels, s.boards.filter(Boolean).length, s.games.played];
  const ra = rank(a);
  const rb = rank(b);
  for (let i = 0; i < ra.length; i += 1) if (ra[i] !== rb[i]) return ra[i] > rb[i] ? a : b;
  return a;
}

// Ticks a board won in week w with this score. Returns { store, ticked, back, firstBack, level,
// weekDone, table } where ticked is false when the board was already ticked (then only a better score
// is kept), or the week is not the store's or the board cannot be played (then the store is the same).
// back is the level whose three boards this tick completed (0 if none: its back is unlocked now and its
// level board opens; firstBack tells whether the back was unlocked for the first time); level is the
// level finished by this tick (its level board won; 0 if none); table is the table unlocked now.
export function tickBoard(store, week, level, board, score) {
  const none = { store, ticked: false, back: 0, firstBack: false, level: 0, weekDone: false, table: null };
  if (store.week !== week || !boardOpen(store.boards, level, board)) return none;
  const i = place(level, board);
  if (store.boards[i]) return { ...none, store: recordWin(store, week, level, board, score) };
  const boards = [...store.boards];
  boards[i] = true;
  let next = { ...store, boards };
  const out = { store: next, ticked: true, back: 0, firstBack: false, level: 0, weekDone: false, table: null };
  if (board !== LEVEL_BOARD && threeDone(boards, level)) {
    out.back = level;
    out.firstBack = store.backs < level;
    const backWeeks = [...store.backWeeks];
    if (out.firstBack) backWeeks[level - 1] = week;
    next = { ...next, backs: Math.max(store.backs, level), backWeeks };
  }
  if (board === LEVEL_BOARD) {
    out.level = level;
    next = { ...next, levels: store.levels + 1 };
    if (level === LEVEL_COUNT) {
      out.weekDone = true;
      next = { ...next, weeks: store.weeks + 1 };
      out.table = next.weeks < TABLES.length ? TABLES[next.weeks] : null;
    }
  }
  out.store = recordWin(next, week, level, board, score);
  return out;
}

// ---- Version 5's progress carried over (Phase 6) ----
// Version 5's family-solitaire:levels { version: 1, week, boards (12), scores (12), backs, weeks, levels,
// games, counted, bestTotal, reached }, checked enough to be carried over; anything else is not used
// (and never removed: Version 5's code may still read it). Its boards 1 to 3 are Version 6's boards 1 to
// 3 (the same deals); a level Version 5 finished (its three boards) counts as finished: its level board
// is shown as won, with no score, and no reward is paid again.
const V5_KEYS = ["version", "week", "boards", "scores", "backs", "weeks", "levels", "games", "counted", "bestTotal", "reached"];

export function fromVersion5(data) {
  if (!keysAre(data, V5_KEYS) || data.version !== 1) return null;
  const b = data.boards;
  const sc = data.scores;
  if (!Array.isArray(b) || b.length !== 12 || !b.every((x) => typeof x === "boolean")) return null;
  if (!Array.isArray(sc) || sc.length !== 12 || !sc.every((x, k) => (b[k] ? isCount(x) : x === null))) return null;
  const store = emptyLevels(data.week);
  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    for (let board = 1; board <= BOARD_COUNT; board += 1) {
      store.boards[place(level, board)] = b[BOARD_COUNT * (level - 1) + (board - 1)];
      store.scores[place(level, board)] = sc[BOARD_COUNT * (level - 1) + (board - 1)];
    }
    if (threeDone(store.boards, level)) store.boards[place(level, LEVEL_BOARD)] = true;
  }
  return checkLevels({ ...store, backs: data.backs, weeks: data.weeks, levels: data.levels, games: data.games, counted: data.counted, bestTotal: data.bestTotal, reached: data.reached, backWeeks: [null, null, null, null] });
}

// The XP a tick's rewards add.
export const rewardXp = (tick) => (tick.level ? XP_LEVEL : 0) + (tick.weekDone ? XP_WEEK : 0);

// Unlocked: back n of every theme once backs >= n; the first min(weeks, 5) tables after green.
export const backUnlocked = (store, back) => BACKS.includes(back) && backLevel(back) <= store.backs;
export const tableUnlocked = (store, table) => TABLES.includes(table) && TABLES.indexOf(table) <= store.weeks;

// A finished level game (won or "No more moves", with at least one move) added to the level games'
// statistics, once (counted holds the last ids added); the same object if it was already added.
export function addLevelGame(store, record) {
  if (record.result === null || record.moves.length === 0 || store.counted.includes(record.id)) return store;
  const g = { ...store.games };
  g.played += 1;
  if (record.result === "won") {
    g.won += 1;
    g.fewestMoves = g.fewestMoves === null ? record.moves.length : Math.min(g.fewestMoves, record.moves.length);
    if (record.hints === 0 && record.undos === 0) g.wonClean += 1;
  } else g.lost += 1;
  return { ...store, games: g, counted: [...store.counted, record.id].slice(-COUNTED_LEVEL_GAMES) };
}
