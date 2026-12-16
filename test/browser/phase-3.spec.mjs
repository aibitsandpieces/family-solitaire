// Phase 3 (Version 3): Undo 5 (moves, undo count and score exact; off with nothing to undo and after
// the end), no words about winnable or solvable deals on any screen, taps that are never lost or
// delayed by an animation (also during Undo 5's steps), the animations themselves (what each shows,
// their timings from MOTION, only transform and opacity), and none at all with reduced motion.
import { test, expect } from "@playwright/test";
import { Game, TURN } from "../../public/js/rules.js";
import { MOTION } from "../../public/js/motion.js";
import { scoreSteps } from "../../public/js/score.js";
import { DEAL6_LINE, GAME_KEY, openWith, record, savedGame, table } from "./helpers.mjs";

const STEPS = scoreSteps(Game.fromDeal(6).layout, DEAL6_LINE);
const scoreAt = (n) => (n === 0 ? 0 : STEPS[n - 1]);

// Taps in the page itself, one after another in the same task, so no animation can have finished
// between them; returns what the page says right after.
const tapAll = (page, selectors) => page.evaluate((list) => {
  for (const sel of list) document.querySelector(sel).click();
  const t = document.getElementById("table");
  return { moves: Number(t.dataset.moves), undos: Number(t.dataset.undos), score: Number(t.dataset.score) };
}, selectors);
const slotSel = (m) => (m === TURN ? "#stock" : `#table .slot[data-slot="${m}"]`);

test("C2 Undo 5 (Phase 3): takes back the last five moves, counts five undos and gives back exactly the score; fewer when fewer were made; off with nothing to undo and after the end", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 12)) });
  await expect(page.locator("#undo-five")).toHaveText("Undo 5");
  await expect(page.locator("#undo-five")).toHaveAttribute("aria-label", "Undo 5, the last 5 moves");
  await page.locator("#undo-five").click();
  await expect(table(page)).toHaveAttribute("data-moves", "7");
  await expect(table(page)).toHaveAttribute("data-undos", "5");
  await expect(table(page)).toHaveAttribute("data-score", String(scoreAt(7)));
  expect(await savedGame(page)).toMatchObject({ moves: DEAL6_LINE.slice(0, 7), undos: 5 });
  // the table is exactly the position after those seven moves
  const g = Game.fromDeal(6, DEAL6_LINE.slice(0, 7));
  for (let s = 0; s < 28; s += 1) await expect(page.locator(`#table .slot[data-slot="${s}"]`)).toHaveAttribute("data-face", g.isCleared(s) ? "gone" : g.isFaceUp(s) ? "up" : "down");
  await expect(page.locator("#stock")).toHaveAttribute("data-left", String(g.stockLeft));
  // again: five more, then only two are left to take back
  await page.locator("#undo-five").click();
  await expect(table(page)).toHaveAttribute("data-moves", "2");
  await page.locator("#undo-five").click();
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  await expect(table(page)).toHaveAttribute("data-undos", "12");
  await expect(table(page)).toHaveAttribute("data-score", "0");
  await expect(page.locator("#undo-five")).toBeDisabled();
  await expect(page.locator("#undo")).toBeDisabled();
  // after the end there is no undo at all
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
  await expect(page.locator("#undo-five")).toBeHidden();
  await expect(page.locator("#undo")).toBeHidden();
});

test("C3 words (Phase 3): no screen says \"winnable\" or \"solvable\", through a scripted run (start, game, hints, a question, a failure, the finished game, Statistics)", async ({ page }) => {
  const seen = [];
  const look = async (where) => {
    const text = await page.evaluate(() => document.body.innerText + " " + [...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join(" "));
    seen.push(where);
    expect(text, where).not.toMatch(/winnab|solvab/i);
  };
  let blocked = true;
  await page.route("**/data/deals.json", (route) => (blocked ? route.abort() : route.continue()));
  await openWith(page, {});
  await look("start");
  await page.locator("#play").click();
  await expect(page.locator("#deal-error")).toHaveAttribute("data-state", "failed");
  await look("the list failing on the start screen");
  blocked = false;
  await page.locator("#deal-retry").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await look("a new game");
  await page.locator("#hint-button").click();
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking", { timeout: 20_000 });
  await look("a hint");
  await page.locator("#stock").click();
  await page.locator("#new-game").click();
  await look("the New game question");
  await page.locator("#confirm-no").click();
  const first = Game.fromDeal(139).playableSlots()[0] ?? TURN;
  await openWith(page, { [GAME_KEY]: record(139, [first]) });
  await page.locator("#hint-button").click();
  await expect(page.locator("#status")).toHaveText("This deal cannot be won from here.", { timeout: 20_000 });
  await look("a deal that cannot be won");
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
  await look("the finished game");
  await page.locator("#finished-stats").click();
  await look("Statistics");
  expect(seen).toHaveLength(8);
});

test("C1 taps (Phase 3): ten quick taps in a row, Undo 5 among them, are all applied at once, with nothing lost or delayed", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, []) });
  // seven moves, Undo 5, then three more moves (the line's moves 3 to 5 again): ten taps in one go
  const taps = [...DEAL6_LINE.slice(0, 7).map(slotSel), "#undo-five", ...DEAL6_LINE.slice(2, 5).map(slotSel)];
  expect(taps).toHaveLength(11);
  const r = await tapAll(page, taps);
  expect(r).toEqual({ moves: 5, undos: 5, score: scoreAt(5) });
  expect((await savedGame(page)).moves).toEqual(DEAL6_LINE.slice(0, 5));
  // the same with Playwright's own taps, as fast as it can send them
  await openWith(page, { [GAME_KEY]: record(6, []) });
  for (const sel of taps) await page.locator(sel).click({ noWaitAfter: true });
  await expect(table(page)).toHaveAttribute("data-moves", "5");
  await expect(table(page)).toHaveAttribute("data-score", String(scoreAt(5)));
});

test("C1 taps (Phase 3, the overseer's addition): a tap during Undo 5's steps is applied at once, and the steps' pictures end at that moment", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 11)) });
  const r = await page.evaluate((next) => {
    document.getElementById("undo-five").click();
    const during = { moves: Number(document.getElementById("table").dataset.moves), running: document.getAnimations().filter((a) => a.playState === "running").length, moving: document.body.dataset.moving };
    // 120 ms into the steps (the second of five), stop the clock there and tap the next move
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = 120;
    }
    document.querySelector(next).click();
    const t = document.getElementById("table");
    return {
      during,
      after: { moves: Number(t.dataset.moves), score: Number(t.dataset.score) },
      undoCopies: document.querySelectorAll('#flying [data-motion="undo"]').length,
      playCopies: document.querySelectorAll('#flying [data-motion="play"]').length,
    };
  }, slotSel(DEAL6_LINE[6]));
  expect(r.during.moves).toBe(6);
  expect(r.during.running).toBeGreaterThan(0);
  expect(r.during.moving).toBe("true");
  expect(r.after).toEqual({ moves: 7, score: scoreAt(7) });
  expect(r.undoCopies).toBe(0); // Undo 5's pictures were finished at the tap
  expect(r.playCopies).toBe(1); // and the new play's glide began
});

// What the animations of one tap are, read in the same task as the tap.
const animationsOf = (page, selectors) => page.evaluate((list) => {
  for (const sel of list) document.querySelector(sel).click();
  const describe = (a) => {
    const el = a.effect.target;
    const t = a.effect.getTiming();
    return {
      motion: el.closest("[data-motion]")?.dataset.motion ?? (el.id || el.className || el.tagName),
      show: el.dataset.show ?? null,
      side: el.classList.contains("copy-side"),
      delay: t.delay,
      duration: t.duration,
      easing: t.easing,
      props: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((p) => !["offset", "computedOffset", "easing", "composite"].includes(p)).sort(),
    };
  };
  return document.getAnimations().map(describe);
}, selectors);

// (Phase 6, agreed edits Q20 and Q21: MOTION's new timings, and a card turns over as two faces turning
// together in 3D, each for the whole MOTION.reveal, the hidden one turned away, in place of two halves)
test("C4 animations (Phase 3, Phase 6 timings): a play glides MOTION.play while the waste keeps its old card; freed cards turn over in 3D in MOTION.reveal, the second MOTION.revealGap later; only transform and opacity move", async ({ page }) => {
  // deal 6's eleventh move frees two cards
  const before = Game.fromDeal(6, DEAL6_LINE.slice(0, 10));
  const after = Game.fromDeal(6, DEAL6_LINE.slice(0, 11));
  const freed = [...Array(28).keys()].filter((s) => !before.isFaceUp(s) && after.isFaceUp(s));
  expect(freed).toHaveLength(2);
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 10)) });
  const list = await animationsOf(page, [slotSel(DEAL6_LINE[10])]);
  for (const a of list) expect(a.props.every((p) => ["opacity", "transform", "transformOrigin"].includes(p)), JSON.stringify(a)).toBe(true);
  const glide = list.filter((a) => a.motion === "play");
  expect(glide).toEqual([expect.objectContaining({ show: String(after.layout.peak[DEAL6_LINE[10]]), delay: 0, duration: MOTION.play, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" })]);
  // the waste: a still copy of the old card until the glide lands, the real waste hidden till then
  const stills = list.filter((a) => a.motion === "still");
  expect(stills).toContainEqual(expect.objectContaining({ show: String(before.wasteCard), delay: 0, duration: MOTION.play }));
  expect(list).toContainEqual(expect.objectContaining({ motion: "waste", delay: 0, duration: MOTION.play, props: ["opacity"] }));
  // the two freed cards: back and face turning together for MOTION.reveal, the second MOTION.revealGap later
  const sides = list.filter((a) => a.motion === "reveal" && a.side).map((a) => [a.show, a.delay, a.duration]);
  const faces = freed.map((s) => String(after.layout.peak[s]));
  expect(sides).toEqual([
    ["back", 0, MOTION.reveal], [faces[0], 0, MOTION.reveal],
    ["back", MOTION.revealGap, MOTION.reveal], [faces[1], MOTION.revealGap, MOTION.reveal],
  ]);
  // and no box moved: every real element animates its opacity only
  expect(list.filter((a) => !["play", "still", "reveal"].includes(a.motion)).every((a) => a.props.join() === "opacity")).toBe(true);
});

// (Phase 6, agreed edit Q21: the turn is the same 3D turn, both faces for the whole MOTION.turn)
test("C4 animations (Phase 3): a stock turn slides the top card to the waste, turning it face up on the way, 250 ms; the waste shows the old card until it lands", async ({ page }) => {
  const before = Game.fromDeal(6, DEAL6_LINE.slice(0, 4));
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 4)) });
  const list = await animationsOf(page, ["#stock"]);
  const turn = list.filter((a) => a.motion === "turn");
  expect(turn.find((a) => !a.side)).toEqual(expect.objectContaining({ delay: 0, duration: MOTION.turn, props: ["opacity", "transform", "transformOrigin"] }));
  expect(turn.filter((a) => a.side).map((a) => [a.show, a.delay, a.duration])).toEqual([["back", 0, MOTION.turn], [String(before.nextStockCard), 0, MOTION.turn]]);
  expect(list).toContainEqual(expect.objectContaining({ motion: "still", show: String(before.wasteCard), delay: 0, duration: MOTION.turn }));
  for (const a of list) expect(a.props.every((p) => ["opacity", "transform", "transformOrigin"].includes(p))).toBe(true);
});

test("C4 animations (Phase 3): undo glides the card back in 250 ms and turns covered cards face down again; Undo 5 plays its steps back one after another, 90 ms each", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 11)) });
  const one = await animationsOf(page, ["#undo"]);
  expect(one.filter((a) => a.motion === "undo" && !a.side && a.show !== "empty")).toContainEqual(expect.objectContaining({ delay: 0, duration: MOTION.undo }));
  // the two cards the undone play had freed turn face down: face first, then back
  const turning = one.filter((a) => a.motion === "undo" && a.side).map((a) => a.show);
  expect(turning.filter((s) => s === "back")).toHaveLength(2);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 11)) });
  const five = await animationsOf(page, ["#undo-five"]);
  const glides = five.filter((a) => a.motion === "undo" && !a.side && a.show !== "empty" && a.props.includes("transform"));
  expect(glides.map((a) => [a.delay, a.duration])).toEqual([0, 1, 2, 3, 4].map((i) => [i * MOTION.undoStep, MOTION.undoStep]));
  for (const a of five) expect(a.props.every((p) => ["opacity", "transform", "transformOrigin"].includes(p))).toBe(true);
});

test("C4 animations (Phase 3): a win is calm: the last card glides, then the result fades in; the hint's ring fades in", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1)) });
  const list = await animationsOf(page, [slotSel(DEAL6_LINE.at(-1))]);
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  expect(list.filter((a) => a.motion === "play")).toHaveLength(1);
  expect(list).toContainEqual(expect.objectContaining({ motion: "status", delay: MOTION.play, duration: MOTION.finishFade, props: ["opacity"] }));
  expect(list.filter((a) => !["play", "still", "reveal", "status", "waste"].includes(a.motion) && !a.motion.startsWith("slot"))).toEqual([]);
  // the ring: its animation is read the moment it is shown (a watcher on its hidden attribute)
  await openWith(page, { [GAME_KEY]: record(6, []) });
  await page.evaluate(() => {
    const ring = document.getElementById("hint");
    new MutationObserver(() => {
      if (!ring.hidden && !window.__ring) window.__ring = ring.getAnimations().map((a) => ({ duration: a.effect.getTiming().duration, from: a.effect.getKeyframes()[0].opacity, to: a.effect.getKeyframes().at(-1).opacity }));
    }).observe(ring, { attributes: true, attributeFilter: ["hidden"] });
  });
  await page.locator("#hint-button").click();
  await expect(page.locator("#hint")).not.toHaveAttribute("data-hint", "", { timeout: 20_000 });
  expect(await page.evaluate(() => window.__ring)).toEqual([{ duration: MOTION.hintFade, from: "0", to: "1" }]);
});

test("C5 reduced motion (Phase 3): with reduced motion nothing animates at all: plays, turns, reveals, undo, Undo 5, a hint and a win", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 9)) });
  for (const taps of [[slotSel(DEAL6_LINE[9])], [slotSel(DEAL6_LINE[10])], ["#stock"], ["#undo"], ["#undo-five"]]) {
    const list = await animationsOf(page, taps);
    expect(list, taps.join()).toEqual([]);
    expect(await page.locator("#flying > *").count()).toBe(0);
  }
  await page.locator("#hint-button").click();
  await expect(page.locator("#hint")).not.toHaveAttribute("data-hint", "", { timeout: 20_000 });
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1)) });
  expect(await animationsOf(page, [slotSel(DEAL6_LINE.at(-1))])).toEqual([]);
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
});

// ---- After the fresh review of Version 3 (fix round) ----

// The copies in #flying, in drawing order (later is drawn on top): a gliding card or a card turning over.
const layering = (page, selectors) => page.evaluate((list) => {
  for (const sel of list) document.querySelector(sel).click();
  return [...document.getElementById("flying").children]
    .map((el) => (el.classList.contains("copy-glide") ? "glide" : el.querySelector(".copy-side") ? "turn" : "still"));
}, selectors);

test("C4 animations (fix round 1): a gliding card is always drawn above every card turning over, on a play and on an undo", async ({ page }) => {
  for (const [moves, taps] of [[DEAL6_LINE.slice(0, 10), [slotSel(DEAL6_LINE[10])]], [DEAL6_LINE.slice(0, 11), ["#undo"]], [DEAL6_LINE.slice(0, 11), ["#undo-five"]]]) {
    await openWith(page, { [GAME_KEY]: record(6, moves) });
    const order = await layering(page, taps);
    expect(order.filter((k) => k === "turn").length, taps.join()).toBeGreaterThan(0);
    expect(order.lastIndexOf("turn"), taps.join()).toBeLessThan(order.indexOf("glide"));
  }
});

// Steps through a tap's animations a few milliseconds at a time and checks that for the waste, the
// stock and every peak slot exactly one thing is visible at its place: the real element or one copy
// (an empty place is a clear copy), and that a card turning over shows one side.
async function steppedCheck(page, taps) {
  return page.evaluate((list) => {
    for (const sel of list) document.querySelector(sel).click();
    const anims = document.getAnimations();
    for (const a of anims) a.pause();
    const end = Math.max(0, ...anims.map((a) => a.effect.getComputedTiming().endTime));
    const places = [["waste", document.getElementById("waste")], ["stock", document.getElementById("stock")], ...[...document.querySelectorAll("#table .slot")].map((el) => [`slot ${el.dataset.slot}`, el])];
    const shown = (el) => Number(getComputedStyle(el).opacity) > 0;
    // (Phase 6, agreed edit Q20: a card turning over lifts to MOTION.lift round its centre, so a copy stands
    // for a place when their centres meet)
    const same = (a, b) => Math.abs(a.left + a.width / 2 - b.left - b.width / 2) < 0.5 && Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < 0.5;
    const problems = [];
    let checks = 0;
    for (let t = 0; t <= end + 8; t += 8) {
      for (const a of anims) a.currentTime = Math.min(t, a.effect.getComputedTiming().endTime);
      const copies = [...document.querySelectorAll("#flying > .copy:not(.copy-glide)")].filter(shown);
      for (const [name, el] of places) {
        const r = el.getBoundingClientRect();
        const mine = copies.filter((c) => same(c.getBoundingClientRect(), r) && (name === "stock") === c.classList.contains("copy-stock"));
        const count = (shown(el) ? 1 : 0) + mine.length;
        checks += 1;
        if (count !== 1) problems.push(`${t} ms, ${name}: ${count} shown`);
        for (const c of mine) {
          const sides = [...c.querySelectorAll(".copy-side")];
          // (Phase 6, agreed edit Q20: both faces turn in 3D with their backs hidden, so a side is shown when
          // it is not clear and faces the viewer; edge on, at a quarter turn, both are a line and neither shows)
          const cos = (el) => new DOMMatrix(getComputedStyle(el).transform === "none" ? undefined : getComputedStyle(el).transform).m11;
          const facing = sides.filter((el) => shown(el) && (cos(el) > 1e-3 || (cos(el) < -1e-3 && getComputedStyle(el).backfaceVisibility === "visible")));
          const edgeOn = sides.every((el) => Math.abs(cos(el)) <= 1e-3);
          if (sides.length > 0 && facing.length !== 1 && !(facing.length === 0 && edgeOn)) problems.push(`${t} ms, ${name}: ${facing.length} sides shown`);
        }
      }
    }
    return { end, checks, problems: problems.slice(0, 10) };
  }, taps);
}

test("C4 animations (fix round 3): stepped 8 ms at a time, every place shows exactly one thing (the real card or one copy) and a turning card one side", async ({ page }) => {
  const scenarios = [
    ["a play freeing two cards", DEAL6_LINE.slice(0, 10), [slotSel(DEAL6_LINE[10])]],
    ["a stock turn", DEAL6_LINE.slice(0, 4), ["#stock"]],
    ["an undo of a play that freed two", DEAL6_LINE.slice(0, 11), ["#undo"]],
    ["an undo of a turn", DEAL6_LINE.slice(0, 5), ["#undo"]],
    ["Undo 5", DEAL6_LINE.slice(0, 11), ["#undo-five"]],
    ["a win", DEAL6_LINE.slice(0, -1), [slotSel(DEAL6_LINE.at(-1))]],
  ];
  for (const [name, moves, taps] of scenarios) {
    await openWith(page, { [GAME_KEY]: record(6, moves) });
    const r = await steppedCheck(page, taps);
    expect(r.end, name).toBeGreaterThan(0);
    expect(r.checks, name).toBeGreaterThan(30 * 10);
    expect(r.problems, name).toEqual([]);
  }
});

test("C4 animations (fix round 3): after quick taps and a wait, #flying is empty and every card, the waste, the stock and the message are fully shown", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, []) });
  await tapAll(page, [...DEAL6_LINE.slice(0, 7).map(slotSel), "#undo-five", ...DEAL6_LINE.slice(2, 5).map(slotSel)]);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
  await expect(page.locator("#flying > *")).toHaveCount(0);
  const opacities = await page.evaluate(() => [...document.querySelectorAll("#table .slot"), ...["waste", "stock", "status"].map((id) => document.getElementById(id))].map((el) => getComputedStyle(el).opacity));
  expect(new Set(opacities)).toEqual(new Set(["1"]));
  expect(await page.evaluate(() => document.body.dataset.moving)).toBeUndefined();
});

test("C1 buttons (fix round 5): every button's words stay on one line at 320, 360, 390 and 412 px wide, in every row", async ({ page }) => {
  for (const width of [320, 360, 390, 412]) {
    await page.setViewportSize({ width, height: 740 });
    const oneLine = () => page.locator("#actions button:visible").evaluateAll((list) => list.map((b) => ({ words: b.textContent, fits: b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight })));
    await openWith(page, { [GAME_KEY]: record(6, [20]) });
    const rows = [await oneLine()];
    await page.locator("#new-game").click();
    rows.push(await oneLine());
    await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
    rows.push(await oneLine());
    // (Phase 4, agreed: the new order of the first row)
    expect(rows.map((r) => r.map((b) => b.words))).toEqual([["New game", "Hint", "Undo 5", "Undo"], ["New game", "Keep playing"], ["New game", "Statistics"]]);
    for (const b of rows.flat()) expect(b.fits, `${b.words} at ${width}`).toBe(true);
  }
});

test("C1 panel (fix round 9): the slim finished row keeps 2 px to spare", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 400 });
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
  const r = await page.evaluate(() => {
    const px = (el, p) => parseFloat(getComputedStyle(el)[p]);
    const panel = document.getElementById("panel");
    const status = document.getElementById("status");
    const actions = document.getElementById("actions");
    const used = px(panel, "paddingTop") + px(panel, "paddingBottom") + px(status, "height") + px(panel, "rowGap") + px(actions, "minHeight");
    return { panel: panel.clientHeight, used, buttons: [...actions.querySelectorAll("button")].filter((b) => !b.hidden).map((b) => b.getBoundingClientRect().height) };
  });
  expect(r.panel - r.used).toBeGreaterThanOrEqual(2);
  for (const h of r.buttons) expect(h).toBeGreaterThanOrEqual(44);
});

test("C1 rows (fix rounds 6 and 8): Undo and Undo 5 do nothing while a question shows; Hint is off while a deal waits for the list", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 6)) });
  await page.locator("#new-game").click();
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "confirm-new-game");
  await page.evaluate(() => ["undo", "undo-five"].forEach((id) => document.getElementById(id).click()));
  await expect(table(page)).toHaveAttribute("data-moves", "6");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "confirm-new-game");
  // a deal waiting for the list
  let release;
  const held = new Promise((r) => (release = r));
  await page.route("**/data/deals.json", async (route) => {
    await held;
    await route.continue();
  });
  await openWith(page, { [GAME_KEY]: record(6, []) });
  await page.locator("#new-game").click(); // no move made: a new deal at once, which waits for the list
  await expect(page.locator("#status")).toHaveAttribute("data-message", "deal-loading");
  await expect(page.locator("#hint-button")).toBeDisabled();
  release();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
  await expect(page.locator("#hint-button")).toBeEnabled();
});

test("C4 animations (fix round 7): a change of the window's size ends the pictures at once", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 10)) });
  const running = await page.evaluate((sel) => {
    document.querySelector(sel).click();
    for (const a of document.getAnimations()) a.pause(); // held, so only the resize can end them
    return document.getElementById("flying").children.length;
  }, slotSel(DEAL6_LINE[10]));
  expect(running).toBeGreaterThan(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#flying > *")).toHaveCount(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
