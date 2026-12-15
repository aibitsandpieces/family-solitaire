// What the game keeps on the device (localStorage), each as versioned JSON checked field by field.
// Anything corrupt or unknown is thrown away and a fresh start is used. Every later version must keep
// loading the versions saved before it (see CLAUDE.md).
// safeStorage and loadChecked are copied from family-chess (public/js/storage.js at origin/main
// f094c9e, GPL-3.0-or-later).
import { isDealNumber } from "./deal.js";
import { Game, isMove } from "./rules.js";
import { scoreOf } from "./score.js";
import { checkStats, emptyStats } from "./stats.js";

export const GAME_KEY = "family-solitaire:game";
export const PREFS_KEY = "family-solitaire:prefs";
export const STATS_KEY = "family-solitaire:stats";
export const RESULTS = [null, "won", "lost", "gave-up"];
const MAX_MOVES = 28 + 23;

// Wraps the device storage so a full or blocked storage never stops the game.
// getStorage is a function because even reading window.localStorage can throw.
export function safeStorage(getStorage, onFail = () => {}) {
  let failed = false;
  const fail = () => {
    if (!failed) {
      failed = true;
      onFail();
    }
  };
  const attempt = (action, fallback) => {
    try {
      return action(getStorage());
    } catch {
      fail();
      return fallback;
    }
  };
  return {
    getItem: (key) => attempt((s) => s.getItem(key), null),
    setItem: (key, value) => attempt((s) => s.setItem(key, value), undefined),
    removeItem: (key) => attempt((s) => s.removeItem(key), undefined),
    get failed() {
      return failed;
    },
  };
}

// Reads key and checks it; anything that fails the check is removed and empty() is used.
function loadChecked(storage, key, check, empty) {
  const text = storage.getItem(key);
  if (text === null) return empty();
  let data = null;
  try {
    data = check(JSON.parse(text));
  } catch {
    data = null;
  }
  if (!data) {
    storage.removeItem(key);
    return empty();
  }
  return data;
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
export const hasExactKeys = (o, keys) => o !== null && typeof o === "object" && !Array.isArray(o) && Object.keys(o).sort().join() === [...keys].sort().join();

// ---- The game in progress (or the finished game, until the next deal) ----
// Version 1: { version: 1, id, deal, moves, undos, hints, result }.
// Version 2 (after the Phase 1 fresh review): version 1's fields plus fromList (true when the deal was
// picked from the list of winnable deals). New games are saved as version 2; a version 1 save still
// loads, as it was saved (no fromList: not from the list).
// Version 3 (Phase 2): version 2's fields plus score, which must equal the score worked out from the
// moves. New games are saved as version 3; versions 1 and 2 still load as they were saved, and their
// score is worked out from their moves.

export function newGameId(random = globalThis.crypto) {
  const bytes = new Uint8Array(4);
  random.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function newGameRecord(deal, id, fromList = false) {
  return { version: 3, id, deal, moves: [], undos: 0, hints: 0, result: null, fromList: Boolean(fromList), score: 0 };
}

const V1_KEYS = ["version", "id", "deal", "moves", "undos", "hints", "result"];

// Returns { record, game } for a saved game that is exactly right, or null.
export function checkGameRecord(data) {
  if (data?.version === 1) {
    if (!hasExactKeys(data, V1_KEYS)) return null;
  } else if (data?.version === 2) {
    if (!hasExactKeys(data, [...V1_KEYS, "fromList"]) || typeof data.fromList !== "boolean") return null;
  } else if (data?.version === 3) {
    if (!hasExactKeys(data, [...V1_KEYS, "fromList", "score"]) || typeof data.fromList !== "boolean" || !isCount(data.score)) return null;
  } else return null;
  if (typeof data.id !== "string" || !/^[0-9a-f]{8}$/.test(data.id)) return null;
  if (!isDealNumber(data.deal)) return null;
  if (!Array.isArray(data.moves) || data.moves.length > MAX_MOVES || !data.moves.every(isMove)) return null;
  if (!isCount(data.undos) || !isCount(data.hints)) return null;
  if (!RESULTS.includes(data.result)) return null;
  let game;
  try {
    game = Game.fromDeal(data.deal, data.moves);
  } catch {
    return null; // a move that is not legal
  }
  const status = game.status;
  if (data.result === null && status !== "playing") return null;
  if (data.result === "won" && status !== "won") return null;
  if (data.result === "lost" && status !== "lost") return null;
  if (data.result === "gave-up" && (status !== "playing" || data.moves.length === 0)) return null;
  if (data.version === 3 && data.score !== scoreOf(game)) return null;
  const record = { version: data.version, id: data.id, deal: data.deal, moves: [...data.moves], undos: data.undos, hints: data.hints, result: data.result };
  if (data.version >= 2) record.fromList = data.fromList;
  if (data.version === 3) record.score = data.score;
  return { record, game };
}

export function loadGame(storage) {
  return loadChecked(storage, GAME_KEY, checkGameRecord, () => null);
}

export function saveGame(storage, record) {
  storage.setItem(GAME_KEY, JSON.stringify(record));
}

export function clearGame(storage) {
  storage.removeItem(GAME_KEY);
}

// ---- Settings: { version: 1, winnableOnly, nextIndex } ----

export function defaultPrefs() {
  return { version: 1, winnableOnly: true, nextIndex: 0 };
}

export function checkPrefs(data) {
  if (!hasExactKeys(data, ["version", "winnableOnly", "nextIndex"])) return null;
  if (data.version !== 1 || typeof data.winnableOnly !== "boolean" || !isCount(data.nextIndex)) return null;
  return { version: 1, winnableOnly: data.winnableOnly, nextIndex: data.nextIndex };
}

export function loadPrefs(storage) {
  return loadChecked(storage, PREFS_KEY, checkPrefs, defaultPrefs);
}

export function savePrefs(storage, prefs) {
  storage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

// ---- Statistics (never trimmed) ----

export function loadStats(storage) {
  return loadChecked(storage, STATS_KEY, checkStats, emptyStats);
}

export function saveStats(storage, stats) {
  storage.setItem(STATS_KEY, JSON.stringify(stats));
}
