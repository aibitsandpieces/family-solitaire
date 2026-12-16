// Phase 3 (Version 3): no word about winnable or solvable deals anywhere the player can see; every
// animation timing in one settings object (MOTION, in motion.js), with the agreed values; and no
// stylesheet transition left that could move anything.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MOTION } from "../../public/js/motion.js";
import * as WORDS from "../../public/js/words.js";

const pub = (f) => readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8");

test("C3 words (Phase 3): words.js, the page and the Licences page never say winnable or solvable", () => {
  for (const file of ["js/words.js", "index.html", "licences.html"]) {
    const text = file === "js/words.js" ? JSON.stringify(Object.values(WORDS).filter((v) => typeof v === "object")) : pub(file).replace(/<!--[\s\S]*?-->/g, "");
    assert.doesNotMatch(text, /winnab|solvab/i, file);
  }
  // and the switch's words are gone, not just hidden
  assert.equal(WORDS.START.winnableOnly, undefined);
  assert.equal(WORDS.DEALS.loading, undefined);
  assert.equal(WORDS.DEALS.failed, "The deals could not be loaded.");
});

test("C4 animations (Phase 3): every timing lives in MOTION, with the agreed values; no other code or style sets one", () => {
  // (Phase 6, agreed edit (Q21 to Q23): the play and undo 300 ms, the turn over 320 ms on its own ease-out
  // curve with a lift and a perspective, and the peak line's time and fade)
  assert.deepEqual(MOTION, {
    play: 300, turn: 250, reveal: 320, revealGap: 60, undo: 300, undoStep: 90, hintFade: 150, finishFade: 300, shake: 150, noFit: 300,
    ease: "cubic-bezier(.2, .7, .2, 1)", turnEase: "cubic-bezier(.25, .6, .3, 1)", lift: 1.06, perspective: 900, peak: 1500, peakFade: 500,
  });
  for (const file of ["js/app.js", "js/motion.js"]) {
    const code = pub(file).replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(code, /duration:\s*\d/, `${file}: a duration written as a number`);
    assert.doesNotMatch(code, /setTimeout\([^,]+,\s*\d/, `${file}: a timer written as a number`);
  }
  const css = pub("css/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.deepEqual(css.match(/transition\s*:[^;]+/g) ?? [], [], "no transitions in the stylesheet");
  assert.doesNotMatch(css, /@keyframes|animation\s*:/, "no CSS animations");
});
