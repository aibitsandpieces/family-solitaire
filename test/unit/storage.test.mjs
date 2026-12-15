// Criterion 4: saving. A saved game is checked field by field and replayed through the rules; anything
// corrupt or unknown is thrown away (a fresh start); the undo and hint counts survive; a version 1
// save always loads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scoreOf } from "../../public/js/score.js";
import { Game } from "../../public/js/rules.js";
import {
  GAME_KEY, PREFS_KEY, STATS_KEY, checkGameRecord, checkPrefs, loadGame, loadPrefs, loadStats, newGameId, newGameRecord, safeStorage, saveGame,
} from "../../public/js/storage.js";

const V1 = JSON.parse(readFileSync(new URL("../fixtures/game-v1.json", import.meta.url), "utf8"));

function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

test("C4 saving: the committed version 1 save loads exactly, with its undo and hint counts (every later version must keep this)", () => {
  const store = memory({ [GAME_KEY]: JSON.stringify(V1) });
  const loaded = loadGame(store);
  assert.deepEqual(loaded.record, V1);
  assert.deepEqual(loaded.game.moves, V1.moves);
  assert.equal(loaded.record.undos, 2);
  assert.equal(loaded.record.hints, 1);
  assert.equal(loaded.game.status, "playing");
  assert.equal(store.getItem(GAME_KEY), JSON.stringify(V1), "a good save is left as it is");
});

test("C4 saving: save and load give back exactly the same game", () => {
  const store = memory();
  const record = { ...newGameRecord(6, "deadbeef"), moves: [20, 27, "s"], undos: 4, hints: 3 };
  record.score = scoreOf(Game.fromDeal(6, record.moves)); // (Phase 2: save version 3 keeps the score)
  saveGame(store, record);
  const loaded = loadGame(store);
  assert.deepEqual(loaded.record, record);
  assert.equal(loaded.game.turned, 1);
  assert.ok(loaded.game.isCleared(20) && loaded.game.isCleared(27));
});

const corrupt = {
  "not JSON": "{oops",
  "an array": "[]",
  "null": "null",
  "unknown version": JSON.stringify({ ...V1, version: 2 }),
  "an extra field": JSON.stringify({ ...V1, extra: 1 }),
  "a missing field": JSON.stringify((({ hints, ...rest }) => rest)(V1)),
  "a bad id": JSON.stringify({ ...V1, id: "XYZ" }),
  "deal 0": JSON.stringify({ ...V1, deal: 0 }),
  "a deal too large": JSON.stringify({ ...V1, deal: 1_000_001 }),
  "a bad move": JSON.stringify({ ...V1, moves: [20, "x"] }),
  "an illegal move": JSON.stringify({ ...V1, moves: [0] }),
  "too many moves": JSON.stringify({ ...V1, moves: Array(52).fill("s") }),
  "negative undos": JSON.stringify({ ...V1, undos: -1 }),
  "fractional hints": JSON.stringify({ ...V1, hints: 0.5 }),
  "an unknown result": JSON.stringify({ ...V1, result: "draw" }),
  "won but not won": JSON.stringify({ ...V1, result: "won" }),
  "lost but not lost": JSON.stringify({ ...V1, result: "lost" }),
  "given up with no moves": JSON.stringify({ ...V1, moves: [], result: "gave-up" }),
};

test("C4 saving: anything corrupt or unknown is thrown away and the game starts fresh", () => {
  for (const [name, text] of Object.entries(corrupt)) {
    const store = memory({ [GAME_KEY]: text });
    assert.equal(loadGame(store), null, name);
    assert.equal(store.getItem(GAME_KEY), null, `${name} is removed`);
  }
});

test("C4 saving: a finished game is kept with its result; the result must match the moves", () => {
  const line = [20, 27, 19, 22, "s", "s", 23, "s", 10, 18, 21, 25, "s", 9, 13, 12, 5, "s", 3, "s", 24, 11, "s", 26, 17, 15, "s", 14, "s", "s", 4, "s", 0, "s", 16, "s", 7, "s", 6, "s", "s", "s", 1, "s", "s", 8, 2];
  const won = checkGameRecord({ ...V1, moves: line, result: "won" });
  assert.equal(won.game.status, "won");
  assert.equal(checkGameRecord({ ...V1, moves: line, result: null }), null, "a won game cannot be in progress");
  assert.ok(checkGameRecord({ ...V1, result: "gave-up" }));
});

test("C4 saving: settings: winnable deals only is on by default; a bad value is thrown away", () => {
  assert.deepEqual(loadPrefs(memory()), { version: 1, winnableOnly: true, nextIndex: 0 });
  const good = { version: 1, winnableOnly: false, nextIndex: 12 };
  assert.deepEqual(loadPrefs(memory({ [PREFS_KEY]: JSON.stringify(good) })), good);
  for (const bad of [{ ...good, version: 2 }, { ...good, winnableOnly: "yes" }, { ...good, nextIndex: -1 }, { ...good, more: 1 }]) {
    assert.equal(checkPrefs(bad), null);
    const store = memory({ [PREFS_KEY]: JSON.stringify(bad) });
    assert.equal(loadPrefs(store).winnableOnly, true);
    assert.equal(store.getItem(PREFS_KEY), null);
  }
  assert.equal(loadStats(memory({ [STATS_KEY]: "{" })).free.played, 0);
});

test("C4 saving: a full or blocked storage never stops the game", () => {
  let told = 0;
  const s = safeStorage(() => {
    throw new Error("blocked");
  }, () => told++);
  assert.equal(s.getItem("x"), null);
  s.setItem("x", "1");
  s.removeItem("x");
  assert.equal(told, 1);
  assert.equal(s.failed, true);
  assert.equal(loadGame(s), null);
});

test("C4 saving: game ids are 8 lower-case hex characters", () => {
  let i = 0;
  const id = newGameId({ getRandomValues: (b) => b.fill(171 + i++) });
  assert.equal(id, "abababab");
  assert.match(newGameId(), /^[0-9a-f]{8}$/);
});
