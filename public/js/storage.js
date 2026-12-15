// What the game keeps on the device (localStorage), each as versioned JSON checked field by field.
// Anything corrupt or unknown is thrown away and a fresh start is used. Every later version must keep
// loading the versions saved before it (see CLAUDE.md).
// safeStorage and loadChecked are copied from family-chess (public/js/storage.js at origin/main
// f094c9e, GPL-3.0-or-later).
import { isDealNumber } from "./deal.js";
import { Game, isMove } from "./rules.js";
import { checkScores, checkStats, emptyScores, emptyStats } from "./stats.js";

export const GAME_KEY = "family-solitaire:game";
export const PREFS_KEY = "family-solitaire:prefs";
export const STATS_KEY = "family-solitaire:stats";
export const SCORE_KEY = "family-solitaire:score";
export const LOOK_KEY = "family-solitaire:look"; // (Phase 4: the table layout and the deck)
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
// Phase 2 keeps version 2: the score is always worked out from the moves (score.js), never saved. (A
// version 3 with the score was tried during the Phase 2 build and dropped before release: Version 1's
// loadGame throws away any version it does not know, so a Version 1 page still open would have deleted
// the game. See CLAUDE.md: never bump a store's version in place; add a new key instead.)

export function newGameId(random = globalThis.crypto) {
  const bytes = new Uint8Array(4);
  random.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function newGameRecord(deal, id, fromList = false) {
  return { version: 2, id, deal, moves: [], undos: 0, hints: 0, result: null, fromList: Boolean(fromList) };
}

const V1_KEYS = ["version", "id", "deal", "moves", "undos", "hints", "result"];

// Returns { record, game } for a saved game that is exactly right, or null.
export function checkGameRecord(data) {
  if (data?.version === 1) {
    if (!hasExactKeys(data, V1_KEYS)) return null;
  } else if (data?.version === 2) {
    if (!hasExactKeys(data, [...V1_KEYS, "fromList"]) || typeof data.fromList !== "boolean") return null;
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
  const record = { version: data.version, id: data.id, deal: data.deal, moves: [...data.moves], undos: data.undos, hints: data.hints, result: data.result };
  if (data.version === 2) record.fromList = data.fromList;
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

// ---- The score store (Phase 2): XP and the scores, in their own key ----
// Kept apart from the statistics so that Version 1 code, which throws away a statistics store whose
// version it does not know, never meets anything new in its own keys.

export function loadScores(storage) {
  return loadChecked(storage, SCORE_KEY, checkScores, emptyScores);
}

export function saveScores(storage, scores) {
  storage.setItem(SCORE_KEY, JSON.stringify(scores));
}

// ---- The look (Phase 4): { version: 1, layout, deck }, in its own key ----
// The table layout ("classic", the default, or "compact") and the deck of court pictures ("modern", the
// default, or "traditional"), chosen in Settings. A new key, so no older version ever meets anything new
// in its own keys; missing or not exactly right means the defaults (a wrong one is removed). Written
// only when the player chooses.

export const LAYOUTS = ["classic", "compact"];
export const DECKS = ["modern", "traditional"];

export function defaultLook() {
  return { version: 1, layout: "classic", deck: "modern" };
}

export function checkLook(data) {
  if (!hasExactKeys(data, ["version", "layout", "deck"])) return null;
  if (data.version !== 1 || !LAYOUTS.includes(data.layout) || !DECKS.includes(data.deck)) return null;
  return { version: 1, layout: data.layout, deck: data.deck };
}

export function loadLook(storage) {
  return loadChecked(storage, LOOK_KEY, checkLook, defaultLook);
}

export function saveLook(storage, look) {
  storage.setItem(LOOK_KEY, JSON.stringify(look));
}
