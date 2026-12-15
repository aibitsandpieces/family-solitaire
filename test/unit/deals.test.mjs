// Criterion 2: deals are the same for a given number on every run and machine; the solver gives the
// same answer every time, proves the known winnable and unwinnable fixtures (the unwinnable ones
// checked again by an independent search), and every deal offered with "Winnable deals only" on is
// winnable: a sample of the shipped list is solved again and its winning line replayed through the
// rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEAL_MAX, dealCards, isDealNumber, shuffledCards } from "../../public/js/deal.js";
import { Game } from "../../public/js/rules.js";
import { EASY, STEP_LIMIT, dealPosition, isEasy, playoutWins, solve } from "../../public/js/solver.js";
import { COUNT, RULE, dealsText } from "../../scripts/find-deals.mjs";
import { bruteForce } from "./brute.mjs";

const FIXTURES = JSON.parse(readFileSync(new URL("../fixtures/deals.json", import.meta.url), "utf8"));
const LIST_TEXT = readFileSync(new URL("../../public/data/deals.json", import.meta.url), "utf8");
const LIST = JSON.parse(LIST_TEXT);

test("C2 deals: the same number always gives the same 52 cards (fixed snapshots of deals 1 and 1,000,000)", () => {
  for (const [n, cards] of Object.entries(FIXTURES.snapshots)) {
    assert.deepEqual(shuffledCards(Number(n)), cards, `deal ${n}`);
    assert.deepEqual(shuffledCards(Number(n)), shuffledCards(Number(n)));
  }
  for (const n of [1, 2, 500, 99_999, DEAL_MAX]) {
    const cards = shuffledCards(n);
    assert.equal(new Set(cards).size, 52, `deal ${n} has every card once`);
    const { peak, waste, stock } = dealCards(n);
    assert.deepEqual([...peak, waste, ...stock], cards, "peaks 0 to 27, then the waste, then the stock top first");
  }
  assert.notDeepEqual(shuffledCards(1), shuffledCards(2));
});

test("C2 deals: deal numbers are whole numbers from 1 to 1,000,000; anything else is refused", () => {
  for (const bad of [0, -1, 1.5, DEAL_MAX + 1, "7", null]) {
    assert.ok(!isDealNumber(bad), String(bad));
    assert.throws(() => shuffledCards(bad));
  }
});

test("C2 solver: the fixture deals get exactly the same answer, line and step count on every run", () => {
  for (const { deal, steps, wins } of FIXTURES.winnable) {
    const a = solve(dealPosition(deal));
    const b = solve(dealPosition(deal));
    assert.equal(a.status, "won", `deal ${deal}`);
    assert.equal(a.steps, steps, `deal ${deal} steps`);
    assert.deepEqual(a, b);
    assert.equal(playoutWins(dealPosition(deal), EASY.playouts, EASY.seedOffset + deal), wins, `deal ${deal} playouts`);
    const g = Game.fromDeal(deal, a.line);
    assert.equal(g.status, "won", `deal ${deal}: the line wins when replayed through the rules`);
  }
});

test("C2 solver: the unwinnable fixture deals are proved lost, and an independent search over the rules agrees, state for state", () => {
  for (const { deal, steps } of FIXTURES.unwinnable) {
    const r = solve(dealPosition(deal));
    assert.equal(r.status, "lost", `deal ${deal}`);
    assert.equal(r.steps, steps);
    assert.equal(r.line, null);
    const brute = bruteForce(Game.fromDeal(deal));
    assert.equal(brute.status, "lost", `deal ${deal} by the independent search`);
    assert.equal(brute.states, steps, `deal ${deal}: both looked at every reachable state`);
  }
});

test("C2 solver: with too small a limit it says \"unknown\", never won or lost", () => {
  const winnable = solve(dealPosition(8), { limit: 1000 });
  assert.equal(winnable.status, "unknown");
  assert.equal(winnable.line, null);
  assert.equal(winnable.steps, 1000);
  const lost = solve(dealPosition(139), { limit: 50_000 });
  assert.equal(lost.status, "unknown");
  assert.equal(STEP_LIMIT, 1_000_000);
});

test("C2 easy rule: proved winnable and the seeded player wins at least 100 of 200 games", () => {
  assert.deepEqual(EASY, { playouts: 200, wins: 100, seedOffset: 1_000_000 });
  for (const { deal, wins } of FIXTURES.winnable) assert.equal(isEasy(deal).easy, wins >= 100, `deal ${deal}`);
  for (const { deal } of FIXTURES.unwinnable) assert.equal(isEasy(deal).easy, false);
});

test("C2 deal list: public/data/deals.json is the committed format: 5,000 easy deal numbers, ascending, with its rule", () => {
  assert.equal(LIST.version, 1);
  assert.equal(LIST.rule, RULE);
  assert.equal(LIST.stepLimit, STEP_LIMIT);
  assert.equal(LIST.playouts, EASY.playouts);
  assert.equal(LIST.wins, EASY.wins);
  assert.equal(LIST.seedOffset, EASY.seedOffset);
  assert.equal(LIST.count, COUNT);
  assert.equal(LIST.deals.length, COUNT);
  LIST.deals.forEach((n, i) => {
    assert.ok(isDealNumber(n));
    if (i > 0) assert.ok(n > LIST.deals[i - 1], "ascending, no repeats");
  });
  assert.equal(dealsText(LIST.deals), LIST_TEXT, "written by scripts/find-deals.mjs");
  // the first numbers are exactly the easy deals from 1 upwards (the full check is npm run deals:check)
  const first = [];
  for (let n = 1; first.length < 15; n += 1) if (isEasy(n).easy) first.push(n);
  assert.deepEqual(LIST.deals.slice(0, 15), first);
});

test("C2 deal list: a sample of 100 listed deals (every 50th) is solved again: each is won, its line replays to a win through the rules, and it passes the easy rule", () => {
  const sample = LIST.deals.filter((_, i) => i % 50 === 0);
  assert.equal(sample.length, 100);
  for (const n of sample) {
    const r = isEasy(n);
    assert.equal(r.status, "won", `deal ${n}`);
    assert.ok(r.easy, `deal ${n} is easy`);
    const g = Game.fromDeal(n);
    for (const move of r.line) assert.ok(g.apply(move), `deal ${n}: move ${move} is legal`);
    assert.equal(g.status, "won", `deal ${n}`);
  }
});
