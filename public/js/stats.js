// The statistics, in plain code with no words. Kept on the device and never trimmed:
// games played, won and lost (a game given up counts as lost), the fewest moves in a win, and the
// games won without hints or undo. Version 1 has one group, free play; levels come later.
// A game counts once it has at least one move and has ended (won, lost or given up). lastCounted
// holds the id of the last game counted, so a reload never counts a game twice.

export function emptyGroup() {
  return { played: 0, won: 0, lost: 0, fewestMoves: null, wonClean: 0 };
}

export function emptyStats() {
  return { version: 1, free: emptyGroup(), lastCounted: null };
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
const keysAre = (o, keys) => o !== null && typeof o === "object" && !Array.isArray(o) && Object.keys(o).sort().join() === [...keys].sort().join();

export function checkGroup(g) {
  if (!keysAre(g, ["played", "won", "lost", "fewestMoves", "wonClean"])) return null;
  if (![g.played, g.won, g.lost, g.wonClean].every(isCount)) return null;
  if (g.won + g.lost !== g.played || g.wonClean > g.won) return null;
  if (g.won === 0 ? g.fewestMoves !== null : !(Number.isSafeInteger(g.fewestMoves) && g.fewestMoves >= 28)) return null;
  return { played: g.played, won: g.won, lost: g.lost, fewestMoves: g.fewestMoves, wonClean: g.wonClean };
}

export function checkStats(data) {
  if (!keysAre(data, ["version", "free", "lastCounted"]) || data.version !== 1) return null;
  if (!(data.lastCounted === null || (typeof data.lastCounted === "string" && /^[0-9a-f]{8}$/.test(data.lastCounted)))) return null;
  const free = checkGroup(data.free);
  if (!free) return null;
  return { version: 1, free, lastCounted: data.lastCounted };
}

// Whether a saved game record should be counted (ended, with at least one move).
export function counts(record) {
  return record.result !== null && record.moves.length > 0;
}

// Returns the statistics with this finished game added, or the same object if it was already counted
// (or does not count).
export function addGame(stats, record) {
  if (!counts(record) || stats.lastCounted === record.id) return stats;
  const g = { ...stats.free };
  g.played += 1;
  if (record.result === "won") {
    g.won += 1;
    g.fewestMoves = g.fewestMoves === null ? record.moves.length : Math.min(g.fewestMoves, record.moves.length);
    if (record.hints === 0 && record.undos === 0) g.wonClean += 1;
  } else {
    g.lost += 1;
  }
  return { version: 1, free: g, lastCounted: record.id };
}

// Win percentage, a whole number (rounded to the nearest), or null with no games.
export function winPercent(group) {
  return group.played === 0 ? null : Math.round((100 * group.won) / group.played);
}

// ---- The score store (Phase 2), family-solitaire:score ----
// { version: 1, xp, free: { bestScore, scoreTotal, scored }, counted }: the total XP (every point
// scored in a finished game, all groups together), and for free play the best score in one game, the
// total and the number of games scored (for the average). Never trimmed. counted holds the ids of the
// last COUNTED_KEPT games added, oldest first, so a reload, or the same game finished in two clients
// (two tabs, or a tab and the installed app), never adds a game twice while it is among them. A game
// that a Version 1 page counted in the statistics is still added here when this version counts it.
// Missing: everything at 0 (games played before Version 2 kept no score). Corrupt: it starts again.

export const COUNTED_KEPT = 20;
const isGameId = (id) => typeof id === "string" && /^[0-9a-f]{8}$/.test(id);

export function emptyScoreGroup() {
  return { bestScore: null, scoreTotal: 0, scored: 0 };
}

export function emptyScores() {
  return { version: 1, xp: 0, free: emptyScoreGroup(), counted: [] };
}

function checkScoreGroup(g) {
  if (!keysAre(g, ["bestScore", "scoreTotal", "scored"])) return null;
  if (!isCount(g.scoreTotal) || !isCount(g.scored)) return null;
  if (g.scored === 0 ? g.bestScore !== null || g.scoreTotal !== 0 : !(isCount(g.bestScore) && g.bestScore <= g.scoreTotal)) return null;
  return { bestScore: g.bestScore, scoreTotal: g.scoreTotal, scored: g.scored };
}

export function checkScores(data) {
  if (!keysAre(data, ["version", "xp", "free", "counted"]) || data.version !== 1 || !isCount(data.xp)) return null;
  const c = data.counted;
  if (!Array.isArray(c) || c.length > COUNTED_KEPT || !c.every(isGameId) || new Set(c).size !== c.length) return null;
  const free = checkScoreGroup(data.free);
  if (!free || data.xp < free.scoreTotal) return null; // XP is every group's points together
  return { version: 1, xp: data.xp, free, counted: [...c] };
}

// Returns the score store with this finished game's score added, or the same object if it was already
// added (or does not count).
export function addScore(scores, record, score) {
  if (!counts(record) || scores.counted.includes(record.id)) return scores;
  const g = scores.free;
  const free = { bestScore: g.bestScore === null ? score : Math.max(g.bestScore, score), scoreTotal: g.scoreTotal + score, scored: g.scored + 1 };
  return { version: 1, xp: scores.xp + score, free, counted: [...scores.counted, record.id].slice(-COUNTED_KEPT) };
}

// Average score of the games scored, a whole number, or null with none.
export function averageScore(group) {
  return group.scored === 0 ? null : Math.round(group.scoreTotal / group.scored);
}

// (Phase 5) A finished game's score, free play's or a level's, added to the XP only, once (counted).
// Since Version 5 the scores are on the new scale (score.js), so free play's group here (Version 2 to
// 4's best, total and count) stays as it was and is no longer shown; the new scale has its own store
// (family-solitaire:scoring, below). Version 4's check still holds: the XP only grows.
export function addGameXp(scores, record, score) {
  if (!counts(record) || scores.counted.includes(record.id)) return scores;
  return { ...scores, xp: scores.xp + score, counted: [...scores.counted, record.id].slice(-COUNTED_KEPT) };
}

// (Phase 5) A level's or a week's reward XP (levels.js decides, once, when the board is ticked).
export function addXp(scores, xp) {
  return xp > 0 ? { ...scores, xp: scores.xp + xp } : scores;
}

// ---- The scores on the new scale (Phase 5), family-solitaire:scoring ----
// { version: 1, best, total, scored, streak, bands, lastFree, lastLevel }: the best score in one game,
// the total and the number of games scored (for the average), the longest streak ever, and bands: the
// games scoring 20,000, 40,000 and 60,000 or more (a game counts in every band it reaches, won or lost),
// over free play and the levels together, from Version 5 on. lastFree and lastLevel (changed after the
// Phase 5 fresh review, which found a shared list of the last 20 ids let a finished game saved in one
// key be added again after 20 games of the other kind): the id of the last game added from each
// stream. Each stream keeps one game saved at a time and counts it before the next, so its last id is
// all the guard needs: a reload, or the same game finished in two clients, adds it once. Missing:
// nothing scored yet. Corrupt: it starts again. The newest copy is the one with more games scored.

export const MAX_STREAK = 28;
export const BANDS = [20000, 40000, 60000];

export function emptyScoring() {
  return { version: 1, best: null, total: 0, scored: 0, streak: 0, bands: [0, 0, 0], lastFree: null, lastLevel: null };
}

export function checkScoring(data) {
  if (!keysAre(data, ["version", "best", "total", "scored", "streak", "bands", "lastFree", "lastLevel"]) || data.version !== 1) return null;
  const bands = data.bands;
  if (!Array.isArray(bands) || bands.length !== BANDS.length || !bands.every(isCount)) return null;
  // each band holds no more games than the one below it, nor than the games scored
  if (bands.some((n, i) => n > (i === 0 ? data.scored : bands[i - 1]))) return null;
  if (bands.some((n, i) => n > 0 && (data.best ?? 0) < BANDS[i])) return null;
  if (!isCount(data.total) || !isCount(data.scored)) return null;
  if (data.scored === 0 ? data.best !== null || data.total !== 0 : !(isCount(data.best) && data.best <= data.total)) return null;
  if (!Number.isInteger(data.streak) || data.streak < 0 || data.streak > MAX_STREAK) return null;
  if (![data.lastFree, data.lastLevel].every((id) => id === null || isGameId(id))) return null;
  return { version: 1, best: data.best, total: data.total, scored: data.scored, streak: data.streak, bands: [...bands], lastFree: data.lastFree, lastLevel: data.lastLevel };
}

// The store with this finished game of a stream ("free" or "level") added (its score and its longest
// streak), or the same object if that stream's last game added is this one.
export function addScoring(store, record, score, streak, stream) {
  const last = stream === "level" ? "lastLevel" : "lastFree";
  if (!counts(record) || store[last] === record.id) return store;
  return {
    version: 1,
    best: store.best === null ? score : Math.max(store.best, score),
    total: store.total + score,
    scored: store.scored + 1,
    streak: Math.max(store.streak, streak),
    bands: store.bands.map((n, i) => (score >= BANDS[i] ? n + 1 : n)),
    lastFree: stream === "level" ? store.lastFree : record.id,
    lastLevel: stream === "level" ? record.id : store.lastLevel,
  };
}

export function averageOf(store) {
  return store.scored === 0 ? null : Math.round(store.total / store.scored);
}
