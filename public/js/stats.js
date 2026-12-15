// The statistics, in plain code with no words. Kept on the device and never trimmed:
// games played, won and lost (a game given up counts as lost), the fewest moves in a win, the games
// won without hints or undo and, since Phase 2, the score: the total XP (every point scored in a
// finished game), the best score in one game, and the average. Free play is the one group for now;
// levels come later.
// A game counts once it has at least one move and has ended (won, lost or given up). lastCounted
// holds the id of the last game counted, so a reload never counts a game twice.
// Version 1 (Phase 1) still loads: its XP starts at 0 and it has no scored games (old games kept no
// score that could be added).

export function emptyGroup() {
  return { played: 0, won: 0, lost: 0, fewestMoves: null, wonClean: 0, bestScore: null, scoreTotal: 0, scored: 0 };
}

export function emptyStats() {
  return { version: 2, xp: 0, free: emptyGroup(), lastCounted: null };
}

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
const keysAre = (o, keys) => o !== null && typeof o === "object" && !Array.isArray(o) && Object.keys(o).sort().join() === [...keys].sort().join();
const V1_GROUP = ["played", "won", "lost", "fewestMoves", "wonClean"];

function checkGroup(g, version) {
  if (!keysAre(g, version === 1 ? V1_GROUP : [...V1_GROUP, "bestScore", "scoreTotal", "scored"])) return null;
  if (![g.played, g.won, g.lost, g.wonClean].every(isCount)) return null;
  if (g.won + g.lost !== g.played || g.wonClean > g.won) return null;
  if (g.won === 0 ? g.fewestMoves !== null : !(Number.isSafeInteger(g.fewestMoves) && g.fewestMoves >= 28)) return null;
  const out = { played: g.played, won: g.won, lost: g.lost, fewestMoves: g.fewestMoves, wonClean: g.wonClean, bestScore: null, scoreTotal: 0, scored: 0 };
  if (version === 1) return out;
  if (!isCount(g.scoreTotal) || !isCount(g.scored) || g.scored > g.played) return null;
  if (g.scored === 0 ? g.bestScore !== null || g.scoreTotal !== 0 : !(isCount(g.bestScore) && g.bestScore <= g.scoreTotal)) return null;
  return { ...out, bestScore: g.bestScore, scoreTotal: g.scoreTotal, scored: g.scored };
}

export function checkStats(data) {
  const version = data?.version;
  if (version === 1) {
    if (!keysAre(data, ["version", "free", "lastCounted"])) return null;
  } else if (version === 2) {
    if (!keysAre(data, ["version", "xp", "free", "lastCounted"]) || !isCount(data.xp)) return null;
  } else return null;
  if (!(data.lastCounted === null || (typeof data.lastCounted === "string" && /^[0-9a-f]{8}$/.test(data.lastCounted)))) return null;
  const free = checkGroup(data.free, version);
  if (!free) return null;
  const xp = version === 1 ? 0 : data.xp;
  if (xp < free.scoreTotal) return null; // XP is every group's points together
  return { version: 2, xp, free, lastCounted: data.lastCounted };
}

// Whether a saved game record should be counted (ended, with at least one move).
export function counts(record) {
  return record.result !== null && record.moves.length > 0;
}

// Returns the statistics with this finished game (and its score) added, or the same object if it was
// already counted (or does not count).
export function addGame(stats, record, score = 0) {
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
  g.scored += 1;
  g.scoreTotal += score;
  g.bestScore = g.bestScore === null ? score : Math.max(g.bestScore, score);
  return { version: 2, xp: stats.xp + score, free: g, lastCounted: record.id };
}

// Win percentage, a whole number (rounded to the nearest), or null with no games.
export function winPercent(group) {
  return group.played === 0 ? null : Math.round((100 * group.won) / group.played);
}

// Average score of the games scored, a whole number, or null with none.
export function averageScore(group) {
  return group.scored === 0 ? null : Math.round(group.scoreTotal / group.scored);
}
