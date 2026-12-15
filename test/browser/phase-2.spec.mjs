// Phase 2: the score on screen at every step and after a reload (C2), the XP in the header and added
// once (C3), the tools bar (it opens and closes over the felt and never moves a card) and the short
// shake for a card that does not fit (the owner's change: no words).
import { test, expect } from "@playwright/test";
import { Game } from "../../public/js/rules.js";
import { scoreSteps } from "../../public/js/score.js";
import { fill, HEADER } from "../../public/js/words.js";
import { DEAL6_LINE, GAME_KEY, SCORE_KEY, STATS_KEY, move, openWith, record, savedGame, savedScores, savedStats, settled, table, tool } from "./helpers.mjs";

const n = (x) => x.toLocaleString("en-GB");
const STEPS = scoreSteps(Game.fromDeal(6).layout, DEAL6_LINE);

async function expectScore(page, score) {
  await expect(page.locator("#score")).toHaveText(fill(HEADER.score, { n: n(score) }));
  await expect(page.locator("#score")).toHaveAttribute("data-score", String(score));
  await expect(table(page)).toHaveAttribute("data-score", String(score));
}

test("C2 score (Phase 2): the header shows the exact score after every move of a whole game, an undo takes it back, and a reload keeps it", async ({ page }) => {
  expect(STEPS.at(-1)).toBe(13900); // (Phase 5, agreed edit: the new scoring)
  await openWith(page, { [GAME_KEY]: record(6, [], { version: 2, fromList: true }) });
  await expectScore(page, 0);
  for (let i = 0; i < DEAL6_LINE.length - 1; i += 1) {
    await move(page, DEAL6_LINE[i]);
    await expect(table(page)).toHaveAttribute("data-moves", String(i + 1));
    await expectScore(page, STEPS[i]);
    if (i === 20) {
      // an undo takes the score back exactly, and playing the move again gives it again
      await tool(page, "undo");
      await expectScore(page, STEPS[i - 1]);
      await settled(page); // (Phase 3: no bar to close)
      await move(page, DEAL6_LINE[i]);
      await expectScore(page, STEPS[i]);
    }
    if (i === 30) {
      // (fix round 5: the save stays version 2; the score is worked out from its moves after a reload)
      expect(await savedGame(page)).toMatchObject({ version: 2, moves: DEAL6_LINE.slice(0, i + 1) });
      expect((await savedGame(page)).score).toBeUndefined();
      await page.reload();
      await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
      await expectScore(page, STEPS[i]);
    }
  }
  await move(page, DEAL6_LINE.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expectScore(page, 13900); // (Phase 5, agreed edit: the new scoring)
  await page.reload();
  await expectScore(page, 13900); // (Phase 5, agreed edit: the new scoring)
});

test("C2 score (Phase 2): version 1 and version 2 saves load with their score worked out from the moves", async ({ page }) => {
  const moves = DEAL6_LINE.slice(0, 12);
  for (const saved of [record(6, moves), record(6, moves, { version: 2, fromList: true })]) {
    await openWith(page, { [GAME_KEY]: saved });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await expectScore(page, STEPS[11]);
  }
});

test("C3 XP (Phase 2): the header shows the XP on every screen with a header, a won game adds its score once, and a reload adds nothing", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1), { version: 2, fromList: true }), [STATS_KEY]: { version: 1, free: { played: 1, won: 0, lost: 1, fewestMoves: null, wonClean: 0 }, lastCounted: "ffffffff" }, [SCORE_KEY]: { version: 1, xp: 400, free: { bestScore: 250, scoreTotal: 250, scored: 1 }, counted: ["ffffffff"] } });
  // (the XP can be more than free play's score total: later levels add their own groups)
  const xp = async (value) => {
    await expect(page.locator("#xp")).toBeVisible();
    await expect(page.locator("#xp-text")).toHaveText(fill(HEADER.xp, { n: n(value) }));
  };
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await xp(400);
  await expect(page.locator("#xp")).toHaveAttribute("data-xp", "400");
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await xp(400);
  await page.locator("#play").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await move(page, DEAL6_LINE.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await xp(14300);
  expect((await savedScores(page)).xp).toBe(14300); // (Phase 5, agreed edit: the new scoring)
  await page.locator("#finished-stats").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "stats");
  await xp(14300);
  await page.reload();
  await xp(14300);
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await xp(14300);
  expect(await savedScores(page)).toEqual({ version: 1, xp: 14300, free: { bestScore: 250, scoreTotal: 250, scored: 1 }, counted: ["ffffffff", "1234abcd"] }); // (Phase 5, agreed edit: the new scoring; only the XP grows in this store)
  expect(await savedStats(page)).toEqual({ version: 1, free: { played: 2, won: 1, lost: 1, fewestMoves: DEAL6_LINE.length, wonClean: 1 }, lastCounted: "1234abcd" });
});

// (Phase 3: the tab and the sliding bar went; the panel is always there)
test("C1 panel (Phase 3): the panel is always at the bottom, under the band, with Undo, Undo 5, Hint and New game; pressing them never moves a card", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 5)) });
  const boxes = () => page.evaluate(() => ["#table", "#stock", "#waste", "#panel", ...[...document.querySelectorAll("#table .slot")].map((s) => `#table .slot[data-slot="${s.dataset.slot}"]`)].map((s) => JSON.stringify(document.querySelector(s).getBoundingClientRect())));
  for (const id of ["undo", "undo-five", "hint-button", "new-game"]) await expect(page.locator(`#${id}`)).toBeVisible();
  // (Phase 4, agreed: the new order, New game on the left and Undo on the right)
  expect(await page.locator("#actions button:visible").evaluateAll((list) => list.map((b) => b.textContent))).toEqual(["New game", "Hint", "Undo 5", "Undo"]);
  expect(await page.locator("#panel").evaluate((p) => p.inert)).toBe(false);
  const band = await page.locator(".band").boundingBox();
  const panel = await page.locator("#panel").boundingBox();
  expect(panel.y).toBeGreaterThanOrEqual(band.y + band.height);
  expect(panel.y + panel.height).toBeCloseTo(915, 0);
  const before = await boxes();
  await page.locator("#new-game").click(); // a question
  await settled(page);
  expect(await boxes()).toEqual(before);
  await page.locator("#confirm-no").click();
  await page.locator("#undo").click();
  await settled(page);
  expect(await boxes()).toEqual(before);
});

// a face-up card of deal 6, at its start, that does not fit the waste
function stuckSlot() {
  const g = Game.fromDeal(6);
  return [...Array(28).keys()].find((s) => g.isFaceUp(s) && !g.canPlay(s));
}

test("C6 shake (Phase 2, the owner's change): a card that does not fit shakes for 150 ms, with no words, and stays where it is", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, []) });
  const s = stuckSlot();
  expect(s).toBeDefined();
  const card = page.locator(`#table .slot[data-slot="${s}"]`);
  const box = await card.boundingBox();
  await card.click();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "not-touching");
  await expect(page.locator("#status")).toHaveText("");
  const shakes = await card.evaluate((c) => c.querySelector("svg").getAnimations().map((a) => a.effect.getTiming().duration));
  expect(shakes).toEqual([150]);
  await settled(page);
  expect(await card.boundingBox()).toEqual(box);
  await expect(table(page)).toHaveAttribute("data-moves", "0");
});

test("C6 shake (Phase 2): with reduced motion there is no shake", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openWith(page, { [GAME_KEY]: record(6, []) });
  const card = page.locator(`#table .slot[data-slot="${stuckSlot()}"]`);
  await card.click();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "not-touching");
  expect(await card.evaluate((c) => c.querySelector("svg").getAnimations().length)).toBe(0);
});
