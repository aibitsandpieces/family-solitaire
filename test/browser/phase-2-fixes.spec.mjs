// Phase 2 fix round (after the fresh review): an old list-failure line never hides a question or a
// hint (1); a failed New deal on the finished screen goes to the start screen, which says why (2); the
// XP and the score always show whole (3, 11); #status is read out (6); with reduced motion a card that
// does not fit gets a short dark outline instead of the shake (7); closing the bar while a hint is
// being worked out cancels the hint (10; Phase 3: the bar went, so New game does it); Statistics says
// from when the scores are counted (15).
import { test, expect } from "@playwright/test";
import { Game, TURN } from "../../public/js/rules.js";
import { DEALS, GAME, HINT, STATS } from "../../public/js/words.js";
import { DEAL6_LINE, GAME_KEY, SCORE_KEY, openWith, record, savedGame, table, tool } from "./helpers.mjs";

const failList = (page) => page.route("**/data/deals.json", (route) => route.abort());

// (Phase 3: Give up went; its question is now New game's)
test("C4 deals (fix round 1): after the list fails, New game still shows its question", async ({ page }) => {
  await failList(page);
  await openWith(page, { [GAME_KEY]: record(6, [20]) });
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(page.locator("#status")).toHaveText(DEALS.failed);
  await page.locator("#new-game").click();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "confirm-new-game");
  await expect(page.locator("#status")).toHaveText(GAME.confirmNewGame);
  await expect(page.locator("#confirm-yes")).toBeVisible();
});

test("C3 hint (fix round 1): after the list fails, a hint in a lost position says the deal cannot be won from here", async ({ page }) => {
  await failList(page);
  const first = Game.fromDeal(139).playableSlots()[0] ?? TURN; // deal 139 cannot be won
  await openWith(page, { [GAME_KEY]: record(139, [first]) });
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(page.locator("#status")).toHaveText(DEALS.failed);
  await page.locator("#hint-button").click();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "hint-lost", { timeout: 20_000 });
  await expect(page.locator("#status")).toHaveText(HINT.lost);
  // and a move clears the old line too
  await page.locator("#undo").click();
  await expect(page.locator("#status")).not.toHaveText(DEALS.failed);
});

test("C4 deals (fix round 2): New deal on the finished screen with no list goes to the start screen, which says why with Try again; the finished game is kept", async ({ page }) => {
  await failList(page);
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await page.locator("#finished-new-game").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await expect(page.locator("#deal-error")).toHaveAttribute("data-state", "failed");
  await expect(page.locator("#deal-error-text")).toHaveText(DEALS.failed);
  await expect(page.locator("#deal-retry")).toBeVisible();
  expect(await savedGame(page)).toMatchObject({ deal: 6, result: "won", moves: DEAL6_LINE });
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
});

// (fix rounds 3 and 11) the largest numbers at the narrowest phones, on every screen with a header
for (const width of [320, 360, 390, 412]) {
  test(`C3 header (fix round 3) at ${width} px wide: 9,999,999 XP and a score of 5,510 show whole, with nothing cut or past the screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 568 });
    const scores = { version: 1, xp: 9_999_999, free: { bestScore: 1010, scoreTotal: 1010, scored: 1 }, counted: ["ffffffff"] };
    await openWith(page, { [GAME_KEY]: record(1_000_000, []), [SCORE_KEY]: scores });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await expect(page.locator("#xp-text")).toHaveText("9,999,999 XP");
    const check = async (where) => {
      const r = await page.evaluate(() => {
        const box = (el) => el.getBoundingClientRect();
        const whole = (el) => el.scrollWidth <= el.clientWidth + 0.5;
        const strip = document.querySelector(".strip-in");
        const parts = ["back", "xp", "xp-text", "score", "head-title", "cards-left"].map((id) => document.getElementById(id)).filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
        const inside = parts.every((el) => box(el).left >= -0.5 && box(el).right <= innerWidth + 0.5);
        const xp = box(document.getElementById("xp"));
        const score = document.getElementById("score");
        const apart = score.textContent === "" || xp.right <= box(score).left;
        return { whole: parts.every(whole) && whole(strip), inside, apart, page: document.documentElement.scrollWidth <= innerWidth };
      });
      expect(r, where).toEqual({ whole: true, inside: true, apart: true, page: true });
    };
    await page.evaluate(() => (document.getElementById("score").textContent = "Score: 5,510"));
    await check("game screen with Score: 5,510");
    expect(await page.locator("#head-title").textContent()).toMatch(/^Deal 1,?000,?000$/); // the longest deal number
    await page.locator("#back").click();
    await check("start screen");
    await page.locator("#open-stats").click();
    await check("Statistics");
  });
}

test("C6 look (fix round 6): the message line is read out politely", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, []) });
  await expect(page.locator("#status")).toHaveAttribute("aria-live", "polite");
});

test("C6 shake (fix round 7): with reduced motion a card that does not fit gets a dark outline for about 300 ms, nothing moves and nothing is announced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await openWith(page, { [GAME_KEY]: record(6, []) });
  // the page's clock stands still from here; only runFor moves it
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  const g = Game.fromDeal(6);
  const s = [...Array(28).keys()].find((n) => g.isFaceUp(n) && !g.canPlay(n));
  const card = page.locator(`#table .slot[data-slot="${s}"]`);
  const box = await card.boundingBox();
  await card.click();
  await expect(card).toHaveClass(/\bno-fit\b/);
  const style = await card.evaluate((c) => [getComputedStyle(c).outlineStyle, getComputedStyle(c).outlineWidth, getComputedStyle(c).outlineColor]);
  expect(style).toEqual(["solid", "3px", "rgb(13, 42, 20)"]);
  expect(await card.evaluate((c) => c.querySelector("svg").getAnimations().length)).toBe(0);
  await expect(page.locator("#announce")).toHaveText("");
  await expect(page.locator("#status")).toHaveText("");
  await page.clock.runFor(250);
  await expect(card).toHaveClass(/\bno-fit\b/);
  await page.clock.runFor(100);
  await expect(card).not.toHaveClass(/\bno-fit\b/);
  expect(await card.boundingBox()).toEqual(box);
});

test("C3 hint (fix round 10, Phase 3): New game while the hint is being worked out cancels the hint; its late answer is never shown", async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.Worker;
    window.__held = [];
    window.__delivered = 0;
    window.__release = () => {
      for (const go of window.__held.splice(0)) go();
    };
    window.Worker = class extends Real {
      addEventListener(type, f) {
        super.addEventListener(type, type === "message" ? (e) => window.__held.push(() => {
          f(e);
          window.__delivered += 1;
        }) : f);
      }
    };
  });
  await openWith(page, { [GAME_KEY]: record(6, []) });
  await tool(page, "hint-button");
  await expect(page.locator("#status")).toHaveText(HINT.looking);
  await expect.poll(() => page.evaluate(() => window.__held.length), { timeout: 20_000 }).toBe(1);
  // (Phase 3: the bar went; New game with no move made deals at once and drops the hint)
  await page.locator("#new-game").click();
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking");
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  await expect(table(page)).toHaveAttribute("data-hints", "0"); // a new deal
  await page.evaluate(() => window.__release());
  await expect.poll(() => page.evaluate(() => window.__delivered)).toBe(1);
  await expect(page.locator("#hint")).toHaveAttribute("data-hint", "");
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
  // a new hint works as before
  await page.locator("#hint-button").click();
  await expect.poll(() => page.evaluate(() => window.__held.length), { timeout: 20_000 }).toBe(1);
  await page.evaluate(() => window.__release());
  await expect(page.locator("#hint")).not.toHaveAttribute("data-hint", "");
});

test("C5 statistics (fix round 15): under the score rows a plain line says XP and scores are counted from Version 2 on", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
  await page.locator("#finished-stats").click();
  await expect(page.locator("#stats-score-note")).toHaveText(STATS.scoreNote);
  await expect(page.locator("#stats-score-note")).toHaveText("XP and scores are counted from Version 2 on.");
  await expect(page.locator("#stats-score-note")).toHaveClass(/\bmuted\b/);
  const [rows, note] = await page.evaluate(() => ["stats-rows", "stats-score-note"].map((id) => document.getElementById(id).getBoundingClientRect()));
  expect(note.top).toBeGreaterThanOrEqual(rows.bottom);
});

// Re-check R1: while a new deal waits for the list, the finished screen's Statistics is off (as New deal
// is), and opening Statistics from the start screen drops the waiting deal.
async function holdList(page) {
  let release;
  const held = new Promise((r) => (release = r));
  await page.route("**/data/deals.json", async (route) => {
    await held;
    await route.continue();
  });
  return () => release();
}

test("C4 deals (re-check R1): while a new deal waits for the list, the finished screen's Statistics is off; the deal goes on when the list comes", async ({ page }) => {
  const release = await holdList(page);
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
  await expect(page.locator("#finished-stats")).toBeEnabled();
  await page.locator("#finished-new-game").click();
  await expect(page.locator("#finished-new-game")).toBeDisabled();
  await expect(page.locator("#finished-stats")).toBeDisabled();
  release();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  await expect(table(page)).toHaveAttribute("data-state", "playing");
});

test("C4 deals (re-check R1): opening Statistics while a deal waits for the list drops the deal; nothing is dealt when the list comes", async ({ page }) => {
  const release = await holdList(page);
  await openWith(page, {});
  await page.locator("#play").click();
  await expect(page.locator("#deal-error")).toHaveAttribute("data-state", "loading");
  await page.locator("#open-stats").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "stats");
  release();
  await page.waitForResponse("**/data/deals.json");
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "stats");
  expect(await page.evaluate((k) => localStorage.getItem(k), GAME_KEY)).toBeNull();
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await expect(page.locator("#deal-error")).toBeHidden();
  await expect(page.locator("#play")).toBeEnabled();
});
