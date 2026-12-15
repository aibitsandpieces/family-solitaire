// Phase 2 fix round, 5: Version 1's own code (from its commit, 89f94bb) may still be open in another
// tab, or come back for a moment while an update waits. It throws away any store it cannot read, so
// Version 2 must only ever write what Version 1 can read in Version 1's keys. This runs Version 1's
// storage code against everything Version 2 saves (a game in progress, a finished game, the settings,
// the statistics and the new score store) and checks that nothing is deleted or changed, and that
// Version 1 loads the game and the statistics as they are.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Game } from "../../public/js/rules.js";
import { scoreOf } from "../../public/js/score.js";
import { addGame, addScore, emptyScores, emptyStats } from "../../public/js/stats.js";
import { defaultPrefs, newGameRecord, saveGame, savePrefs, saveScores, saveStats } from "../../public/js/storage.js";

const VERSION_1 = "89f94bb55046253ff3c4ffcc2353f9f3b8eb1866";
const LINE = [20, 27, 19, 22, "s", "s", 23, "s", 10, 18, 21, 25, "s", 9, 13, 12, 5, "s", 3, "s", 24, 11, "s", 26, 17, 15, "s", 14, "s", "s", 4, "s", 0, "s", 16, "s", 7, "s", 6, "s", "s", "s", 1, "s", "s", 8, 2];

let root;
let v1;
before(async () => {
  root = mkdtempSync(join(tmpdir(), "family-solitaire-v1-code-"));
  const repo = new URL("../../", import.meta.url).pathname;
  const tar = join(root, "v1.tar");
  execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, VERSION_1, "public/js"], { cwd: repo });
  execFileSync("tar", ["-xf", tar, "-C", root]);
  v1 = await import(pathToFileURL(join(root, "public/js/storage.js")).href);
});
after(() => rmSync(root, { recursive: true, force: true }));

function memory() {
  const items = new Map();
  const removed = [];
  return {
    items,
    removed,
    getItem: (k) => (items.has(k) ? items.get(k) : null),
    setItem: (k, v) => items.set(k, String(v)),
    removeItem: (k) => {
      removed.push(k);
      items.delete(k);
    },
  };
}

// Everything Version 2 writes, through Version 2's own code.
function savedByVersion2({ finished }) {
  const store = memory();
  const record = { ...newGameRecord(6, "0badc0de", true), moves: finished ? LINE : LINE.slice(0, 12), undos: 1, hints: 2, result: finished ? "won" : null };
  saveGame(store, record);
  savePrefs(store, { ...defaultPrefs(), nextIndex: 3 });
  const earlier = { ...newGameRecord(9, "00000001"), moves: ["s"], result: "gave-up" };
  let stats = addGame(emptyStats(), earlier);
  let scores = addScore(emptyScores(), earlier, 0);
  if (finished) {
    stats = addGame(stats, record);
    scores = addScore(scores, record, scoreOf(Game.fromDeal(6, LINE)));
  }
  saveStats(store, stats);
  saveScores(store, scores);
  return { store, record, stats };
}

for (const finished of [false, true]) {
  test(`C7 stores (fix round 5): Version 1's storage code reads everything Version 2 saves${finished ? " after a finished game" : " during a game"} and deletes or changes nothing`, () => {
    assert.ok(v1.loadGame, "Version 1's storage.js was loaded");
    const { store, record, stats } = savedByVersion2({ finished });
    const before = new Map(store.items);
    assert.deepEqual([...before.keys()].sort(), ["family-solitaire:game", "family-solitaire:prefs", "family-solitaire:score", "family-solitaire:stats"]);
    const game = v1.loadGame(store);
    const prefs = v1.loadPrefs(store);
    const oldStats = v1.loadStats(store);
    assert.deepEqual(store.removed, [], "Version 1 deleted a store");
    assert.deepEqual(store.items, before);
    assert.ok(game, "Version 1 loads the game");
    assert.deepEqual(game.record, record);
    assert.equal(game.game.moves.length, record.moves.length);
    assert.deepEqual(prefs, { version: 1, winnableOnly: true, nextIndex: 3 });
    assert.deepEqual(oldStats, stats);
    // Version 1 counting the finished game again changes nothing (the same lastCounted guard)
    if (finished) assert.equal(v1.loadStats(store).lastCounted, record.id);
  });
}
