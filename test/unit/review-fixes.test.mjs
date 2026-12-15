// Unit tests added after the Phase 1 fresh review (2026-12-14): the cover table worked out again from
// the slots' places (21), the solver's limit (16), save version 2 with fromList while version 1 still
// loads as it was (8), and the project's own licence shipped with the game (12).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COVERED_BY, SLOT_PLACE } from "../../public/js/deal.js";
import { STEP_LIMIT, dealPosition, solve } from "../../public/js/solver.js";
import { GAME_KEY, checkGameRecord, loadGame, newGameRecord } from "../../public/js/storage.js";

const repo = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const V1 = JSON.parse(repo("test/fixtures/game-v1.json"));
const V2 = JSON.parse(repo("test/fixtures/game-v2.json"));

test("C1 shape: the cover table, worked out again from where each slot is drawn, is exactly COVERED_BY", () => {
  // a card is covered by every card of the next row down whose left edge is half a card from its own
  const built = SLOT_PLACE.map((p) => SLOT_PLACE.flatMap((q, s) => (q.row === p.row + 1 && Math.abs(q.x - p.x) === 0.5 ? [s] : [])));
  assert.deepEqual(built, COVERED_BY);
  // and the places are the three peaks: rows of 3, 6, 9 and 10, the bottom row ten cards side by side
  assert.deepEqual([0, 1, 2, 3].map((r) => SLOT_PLACE.filter((p) => p.row === r).length), [3, 6, 9, 10]);
  assert.deepEqual(SLOT_PLACE.slice(18).map((p) => p.x), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const [s, list] of COVERED_BY.entries()) assert.equal(list.length, SLOT_PLACE[s].row === 3 ? 0 : 2, `slot ${s}`);
});

test("C2 solver: a limit above half the size of its set of states (or not a whole number) is refused", () => {
  const pos = dealPosition(6);
  assert.equal(solve(pos, { limit: 2 ** 20 }).status, "won");
  for (const bad of [2 ** 20 + 1, 2 ** 21, -1, 1.5, Infinity]) assert.throws(() => solve(pos, { limit: bad }), RangeError, String(bad));
  assert.ok(STEP_LIMIT <= 2 ** 20);
});

test("C4 saving: new games carry fromList (version 3 since Phase 2); version 1 and version 2 saves both load as they were saved", () => {
  assert.deepEqual(newGameRecord(6, "deadbeef", true), { version: 3, id: "deadbeef", deal: 6, moves: [], undos: 0, hints: 0, result: null, fromList: true, score: 0 });
  assert.equal(newGameRecord(6, "deadbeef").fromList, false);
  const memory = (text) => ({ getItem: () => text, setItem() {}, removeItem() {} });
  assert.deepEqual(loadGame(memory(JSON.stringify(V1))).record, V1, "version 1: no fromList (not from the list)");
  assert.deepEqual(loadGame(memory(JSON.stringify(V2))).record, V2);
  assert.equal(GAME_KEY, "family-solitaire:game");
  for (const bad of [
    { ...V2, fromList: "yes" },
    (({ fromList, ...rest }) => rest)(V2),
    { ...V1, fromList: true },
    { ...V2, version: 3 },
  ]) assert.equal(checkGameRecord(bad), null, JSON.stringify(bad));
});

test("C8 licences: the project's own licence is shipped with the game (readable offline) and the Licences page links to it", () => {
  assert.equal(repo("public/LICENSE.txt"), repo("LICENSE"));
  const html = repo("public/licences.html");
  const own = html.slice(html.indexOf('id="licence-family-solitaire"'), html.indexOf("</li>", html.indexOf('id="licence-family-solitaire"')));
  assert.match(own, /<a href="LICENSE\.txt">/);
  assert.ok(!/https?:\/\/www\.gnu\.org/.test(own), "not a link to another site for the licence text");
});
