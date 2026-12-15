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

function checkGroup(g) {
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
