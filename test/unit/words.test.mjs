// Criterion 8: every word is in the one templates file (public/js/words.js), in the house style (UK
// English, plain words, no em dashes), and set with textContent only. No other shipped code or page
// holds words of its own (the Licences page is static legal text and is exempt, but not from the
// names test).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as WORDS from "../../public/js/words.js";
import { BANNED } from "./banned.mjs";

const pub = (p) => readFileSync(new URL(`../../public/${p}`, import.meta.url), "utf8");
function allStrings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) allStrings(v, out);
  else if (value && typeof value === "object") for (const v of Object.values(value)) allStrings(v, out);
  return out;
}
const strings = allStrings(Object.fromEntries(Object.entries(WORDS).filter(([, v]) => typeof v !== "function")));

// (Phase 2: the owner asked for a score and XP, so "score" is no longer banned; timers, points as a
// word, streaks and days in a row still are.)
test("C8 words: the house style: no em or en dashes, UK spelling, short plain sentences, no banned names, no timers or streaks", () => {
  assert.ok(strings.length > 70);
  for (const s of strings) {
    assert.ok(!s.includes("\u2014") && !s.includes("\u2013"), `dash in: ${s}`);
    assert.ok(!/\bcolor|\bcenter|\bfavorite|\bfavor\b|\bpracticing\b|\banalyz/i.test(s), `US spelling in: ${s}`);
    for (const pattern of BANNED) assert.ok(!pattern.test(s), `banned name in: ${s}`);
    for (const sentence of s.split(/(?<=[.!?])\s+/)) assert.ok(sentence.split(/\s+/).length <= 20, `long sentence: ${sentence}`);
    // (after the Phase 5 fresh review, agreed edit: exactly the row "Longest streak" is allowed, the owner's
    // word for a run of cards played without turning the stock; the ban is against streaks of days or
    // wins, so "streak" stays banned everywhere else, with "in a row", "daily" and the rest)
    if (s !== "Longest streak") assert.ok(!/\bstreak|\bin a row\b|\btimer\b|\bseconds?\b|\bminutes?\b|\bpoints?\b|\bhurry\b|\bdaily\b/i.test(s), `timer or streak in: ${s}`);
  }
});

// (Phase 2 fix round: "This deal can be won.", "Scroll down for more." and the other words no longer
// shown since the message box went were removed from words.js, as the reviewer asked.)
test("C8 words: the exact sentences agreed at the clarify gate", () => {
  const { GAME, HINT, RESULT, UPDATE, VERSION, START, APP } = WORDS;
  assert.equal(APP.name, "Solitaire"); // (Phase 4, agreed wording change: the app is called "Solitaire")
  assert.equal(APP.game, "TriPeaks");
  assert.equal(HINT.lost, "This deal cannot be won from here."); // changed after the fresh review (7)
  assert.equal(WORDS.DEALS.failed, "The deals could not be loaded."); // (Phase 3: no "winnable")
  assert.equal(WORDS.DEALS.tryAgain, "Try again");
  assert.equal(HINT.none, "No hint found.");
  assert.equal(HINT.turn, "Turn the next card.");
  assert.equal(WORDS.fill(HINT.play, { card: WORDS.cardName(26 + 6) }), "Play the 7 of hearts.");
  assert.equal(WORDS.fill(RESULT.won, { moves: 41 }), "You won. All 28 cards cleared in 41 moves.");
  assert.equal(WORDS.fill(RESULT.lost, { left: 3 }), "No more moves. 3 cards left.");
  assert.equal(WORDS.fill(RESULT.gaveUp, { left: 5 }), "You gave up. 5 cards left.");
  assert.equal(UPDATE.readyNumber, "Version {n} is ready.");
  assert.equal(VERSION.line, "Version {n}, {date}");
  // (Phase 3: the switch went; the new buttons and question, agreed at the Phase 3 clarify gate)
  assert.equal(GAME.undoFive, "Undo 5");
  assert.equal(GAME.newGame, "New game");
  assert.equal(GAME.confirmNewGame, "Start a new game? This deal counts as lost.");
  assert.equal(WORDS.STATS.lostNote, "A game left with New game counts as lost.");
  assert.equal(START.play, "Play");
  assert.equal(WORDS.cardName(0), "ace of clubs");
  assert.equal(WORDS.cardName(51), "king of spades");
  assert.equal(WORDS.cardName(13 + 10), "jack of diamonds");
});

const CODE = readdirSync(new URL("../../public/js/", import.meta.url)).filter((f) => f.endsWith(".js") && f !== "words.js").map((f) => `js/${f}`);

test("C8 words: no other shipped code holds words of its own", () => {
  assert.ok(CODE.length >= 12);
  for (const file of [...CODE, "sw.js"]) {
    const code = pub(file).replace(/^\s*(import|\/\/|\*).*$/gm, "").replace(/\/\/.*$/gm, "");
    const literals = code.match(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g) ?? [];
    const wordy = literals.filter((l) => /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(l) && !/^["'`](Inter, system-ui|0 0 100 140|translate\(|\(prefers-reduced-motion|\(display-mode)/.test(l));
    assert.deepEqual(wordy, [], `${file} has text that belongs in words.js`);
  }
});

test("C8 words: the page holds no visible words; everything is set from words.js (its title matches)", () => {
  const html = pub("index.html").replace(/<!--[\s\S]*?-->/g, "");
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.equal(title, WORDS.APP.name);
  const body = html.slice(html.indexOf("<body"));
  const text = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  assert.equal(text, "", "no text between the tags");
  assert.ok(!/aria-label="/.test(body), "labels are set from the templates too");
});

test("C8 words: text is set with textContent, never as HTML", () => {
  for (const file of CODE) {
    const code = pub(file);
    assert.ok(!/\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser/.test(code), `${file} writes HTML`);
  }
});
