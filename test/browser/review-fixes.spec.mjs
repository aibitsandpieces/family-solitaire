// Browser tests added after the Phase 1 fresh review (2026-12-14): the list of winnable deals failing or
// slow (2, 4), pull-to-refresh (3), statistics from another tab (5), "This deal can be won." only for a
// deal picked from the list (8) and the message card always readable (10).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { DEALS, GAME, HINT, RESULT, fill } from "../../public/js/words.js";
import { DEAL6_LINE, GAME_KEY, PREFS_KEY, move, openTools, openWith, playMoves, record, savedGame, savedScores, savedStats, settled, table, tool } from "./helpers.mjs";

const V1 = JSON.parse(readFileSync(new URL("../fixtures/game-v1.json", import.meta.url), "utf8"));
const errorBox = (page) => page.locator("#deal-error");

test("C2 deals (fresh review 2): when the list of deals cannot be loaded, nothing is dealt and the start screen says so; Try again deals once it can", async ({ page }) => {
  let blocked = true;
  await page.route("**/data/deals.json", (route) => (blocked ? route.abort() : route.continue()));
  await openWith(page, {});
  await page.locator("#play").click();
  await expect(errorBox(page)).toHaveAttribute("data-state", "failed");
  await expect(page.locator("#deal-error-text")).toHaveText("The deals could not be loaded."); // (Phase 3 words)
  await expect(page.locator("#deal-retry")).toHaveText("Try again");
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  expect(await page.evaluate((k) => localStorage.getItem(k), GAME_KEY)).toBeNull(); // nothing dealt
  // a game in progress is kept when New deal cannot get the list
  await page.locator("#deal-retry").click();
  await expect(errorBox(page)).toHaveAttribute("data-state", "failed");
  blocked = false;
  await page.locator("#deal-retry").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt"); // (Phase 3: "can-win" went)
  await playMoves(page, [20]);
  blocked = true;
  await page.reload();
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  // (Phase 2, the owner's change: on the game screen the failure is said in the message line)
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(page.locator("#status")).toHaveText("The deals could not be loaded.");
  await page.locator("#back").click();
  await expect(errorBox(page)).toHaveAttribute("data-state", "failed");
  await expect(page.locator("#play")).toHaveText("Continue");
  expect((await savedGame(page)).moves).toEqual([20]);
  expect((await savedGame(page)).result).toBeNull();
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-moves", "1");
});

test("C2 deals (fresh review 4): two quick taps on Play while the list is on its way deal one deal; the next deal is the next in the list", async ({ page }) => {
  let release;
  const held = new Promise((r) => (release = r));
  await page.route("**/data/deals.json", async (route) => {
    await held;
    await route.continue();
  });
  await openWith(page, {});
  await page.evaluate(() => {
    const play = document.getElementById("play");
    play.click();
    play.click();
  });
  await expect(page.locator("#play")).toBeDisabled();
  await expect(errorBox(page)).toHaveAttribute("data-state", "loading");
  await expect(errorBox(page)).toBeHidden(); // (Phase 3: Play simply waits, turned off, with no words)
  release();
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).nextIndex, PREFS_KEY)).toBe(1);
});

test("C2 deals (fresh review 4): a list that never comes is given up after 10 seconds of visible time, with the plain message", async ({ page }) => {
  await page.clock.install();
  await page.route("**/data/deals.json", () => {}); // never answered
  await openWith(page, {});
  await page.locator("#play").click();
  await expect(errorBox(page)).toHaveAttribute("data-state", "loading");
  await page.clock.fastForward(9_000);
  await expect(errorBox(page)).toHaveAttribute("data-state", "loading");
  await page.clock.fastForward(2_000);
  await expect(errorBox(page)).toHaveAttribute("data-state", "failed");
  await expect(page.locator("#deal-error-text")).toHaveText(DEALS.failed);
  await expect(page.locator("#play")).toBeEnabled();
});

test("C6 look (fresh review 3): no pull-to-refresh: overscroll is off on the page and on everything that scrolls", async ({ page }) => {
  await openWith(page, {});
  const found = await page.evaluate(() => ["html", "body", ".start", ".stats", ".settings"].map((sel) => [sel, getComputedStyle(document.querySelector(sel)).overscrollBehaviorY]));
  expect(found).toEqual([["html", "none"], ["body", "none"], [".start", "none"], [".stats", "none"], [".settings", "none"]]); // (Phase 4: Settings)
  // and these are the only things that scroll
  const scrollers = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowY)).map((el) => el.id || el.className));
  expect(scrollers.sort()).toEqual(["level-done", "levels", "settings", "start", "stats"]); // (Phase 2: the message card is gone; Phase 4: Settings; Phase 5, agreed edit (d): Levels and the level-complete screen)
});

test("C5 statistics (fresh review 5): a game counted in another tab is never overwritten by this tab's older numbers", async ({ page, context }) => {
  await openWith(page, { [GAME_KEY]: record(6, [20], { id: "0000000b" }) }); // tab B: a game in progress
  const other = await context.newPage(); // tab A: a game one move from a win
  await other.goto("licences.html");
  await other.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [GAME_KEY, record(6, DEAL6_LINE.slice(0, -1), { id: "0000000a" })]);
  await other.goto("./");
  await move(other, DEAL6_LINE.at(-1));
  await expect(other.locator("#table")).toHaveAttribute("data-state", "won");
  expect((await savedStats(page)).free.played).toBe(1);
  // tab B leaves its own game with New game (Phase 3: Give up went), which counts it as lost
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  expect((await savedStats(page)).free).toEqual({ played: 2, won: 1, lost: 1, fewestMoves: DEAL6_LINE.length, wonClean: 1 });
  // (Phase 2: tab B's 10 points added to tab A's 1,010, in the score store)
  // (Phase 5, agreed edit: the new scoring, 13,900 and 100; only the XP grows in this store)
  expect(await savedScores(page)).toEqual({ version: 1, xp: 14000, free: { bestScore: null, scoreTotal: 0, scored: 0 }, counted: ["0000000a", "0000000b"] });
  await expect(page.locator("#xp-text")).toHaveText("14,000 XP");
  await page.locator("#back").click();
  await page.locator("#open-stats").click();
  await expect(page.locator('#stats-rows [data-row="played"] dd')).toHaveText("2");
});

// (Phase 3: the switch and random deals went, and so did "This deal can be won." and its hook. What is
// left of this test: old prefs with the switch off still load, deals then come from the list, and the
// prefs keep the switch's value as they found it; old saves load with fromList as saved.)
test("C2 deals (fresh review 8, Phase 3): prefs saved with the switch off still load; every new deal comes from the list; the switch's value is written back as found", async ({ page }) => {
  await openWith(page, { [PREFS_KEY]: { version: 1, winnableOnly: false, nextIndex: 0 } });
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  expect((await savedGame(page)).fromList).toBe(true);
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), PREFS_KEY)).toEqual({ version: 1, winnableOnly: false, nextIndex: 1 });
  // a version 1 save (no fromList) and a version 2 save with fromList false still load and play
  await openWith(page, { [GAME_KEY]: { ...V1, moves: [] } });
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
  await openWith(page, { [GAME_KEY]: { ...V1, version: 2, moves: [], fromList: false } });
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  expect((await savedGame(page)).fromList).toBe(false);
});

const IN_GAME = [
  fill(HINT.play, { card: "queen of diamonds" }),
  HINT.lost,
  HINT.none,
  HINT.looking,
  GAME.confirmNewGame,
  DEALS.failed,
];
const RESULTS = [
  `${fill(RESULT.won, { moves: 51 })} ${fill(GAME.finalScore, { n: "5,510" })}`,
  `${fill(RESULT.lost, { left: 28 })} ${fill(GAME.finalScore, { n: "5,510" })}`,
  `${fill(RESULT.gaveUp, { left: 27 })} ${fill(GAME.finalScore, { n: "5,510" })}`,
];

// Sets each text as the panel's message and checks that it fits its line whole, and that the line and
// the buttons (at least 44 px) fit the panel (Phase 3: the panel; Phase 4, agreed: the info line went).
async function checkMessages(page, texts) {
  const bar = await page.locator("#panel").boundingBox();
  for (const text of texts) {
    const r = await page.evaluate(([t]) => {
      const status = document.getElementById("status");
      status.textContent = t;
      const body = document.getElementById("panel");
      const buttons = document.getElementById("actions").getBoundingClientRect();
      const inBar = body.scrollHeight <= body.clientHeight + 0.5 && buttons.bottom <= body.getBoundingClientRect().bottom + 0.5 && buttons.height >= 44;
      return { fits: status.scrollHeight <= status.clientHeight + 0.5 && status.scrollWidth <= status.clientWidth + 0.5 && inBar };
    }, [text]);
    expect(r.fits, `${text}`).toBe(true);
    expect(await page.locator("#panel").boundingBox()).toEqual(bar);
  }
}

// (Phase 2, the owner's change: no message box; every message is a short line in the tools bar, which
// keeps its height. These replace Phase 1's message card tests. Fix round: 320x568 is back, and the
// short phones with the slim bar are added; the results are checked on the finished screen, where they
// show.)
for (const size of [[412, 915], [390, 844], [360, 740], [360, 640], [360, 500], [320, 568], [412, 430], [360, 450], [412, 400], [915, 412], [800, 360], [1280, 800]]) {
  test(`C6 tools bar (Phase 2) at ${size[0]}x${size[1]}: every message fits in the bar's line, whole, without moving anything`, async ({ page }) => {
    await page.setViewportSize({ width: size[0], height: size[1] });
    await openWith(page, { [GAME_KEY]: record(6, []) });
    await openTools(page);
    await checkMessages(page, IN_GAME);
    await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won" }) });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
    await settled(page);
    await checkMessages(page, RESULTS);
  });
}

test("C6 table (fresh review 1): on short and sideways screens a peak card is never below 32 by 45 and the table stays on screen", async ({ page }) => {
  for (const [width, height] of [[915, 412], [800, 360], [800, 330], [1280, 300], [640, 360]]) {
    await page.setViewportSize({ width, height });
    await openWith(page, { [GAME_KEY]: record(6, []) });
    const r = await page.evaluate(() => {
      const card = document.querySelector('#table .slot[data-slot="18"]').getBoundingClientRect();
      const parts = ["#table", "#stock", "#waste", "#panel"].map((s) => document.querySelector(s).getBoundingClientRect());
      return { w: card.width, h: card.height, inside: parts.every((b) => b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight) };
    });
    expect(r.w, `${width}x${height}`).toBeGreaterThanOrEqual(32);
    expect(r.h, `${width}x${height}`).toBeGreaterThanOrEqual(48); // (Phase 2: cards 1.5 times as tall)
    expect(r.inside, `${width}x${height}: on screen`).toBe(true);
  }
  // a phone held upright but short (a split screen): the column does not fit, but the cards keep their
  // smallest size and the table stays on screen
  await page.setViewportSize({ width: 412, height: 480 });
  await openWith(page, { [GAME_KEY]: record(6, []) });
  const short = await page.evaluate(() => {
    const card = document.querySelector('#table .slot[data-slot="18"]').getBoundingClientRect();
    const t = document.getElementById("table").getBoundingClientRect();
    return { w: card.width, h: card.height, inside: t.top >= 0 && t.left >= 0 && t.right <= innerWidth && t.bottom <= innerHeight };
  });
  expect(short.w).toBeGreaterThanOrEqual(32);
  expect(short.h).toBeGreaterThanOrEqual(48);
  expect(short.inside).toBe(true);
});

test("C4 deals (second fix round, A): Keep playing cancels a New deal that waits for the list; when the list comes, the same deal goes on and nothing is counted", async ({ page }) => {
  let release;
  const held = new Promise((r) => (release = r));
  await page.route("**/data/deals.json", async (route) => {
    await held;
    await route.continue();
  });
  await openWith(page, { [GAME_KEY]: record(7, ["s"], { id: "0000000c" }) });
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(page.locator("#status")).toHaveText(""); // (Phase 3: no words while the list loads)
  await expect(page.locator("#status")).toHaveAttribute("data-message", "deal-loading");
  await expect(page.locator("#confirm-yes")).toBeDisabled();
  await expect(page.locator("#confirm-no")).toBeEnabled();
  await page.locator("#confirm-no").click();
  await playMoves(page, ["s"]);
  const arrived = page.waitForResponse("**/data/deals.json");
  release();
  await arrived;
  await page.evaluate(() => new Promise((r) => setTimeout(r, 200))); // the list is read
  await expect(table(page)).toHaveAttribute("data-deal", "7");
  await expect(table(page)).toHaveAttribute("data-moves", "2");
  expect(await savedGame(page)).toMatchObject({ id: "0000000c", deal: 7, moves: ["s", "s"], result: null });
  expect(await page.evaluate(() => localStorage.getItem("family-solitaire:stats"))).toBeNull();
  // the list is here now: New game works as before
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  expect((await savedStats(page)).free.played).toBe(1);
});

test("C4 deals (second fix round, A): after the list fails, Try again is never offered beside a game in progress, so it can never give the game up", async ({ page }) => {
  let blocked = true;
  await page.route("**/data/deals.json", (route) => (blocked ? route.abort() : route.continue()));
  await openWith(page, { [GAME_KEY]: record(7, ["s"], { id: "0000000d" }) });
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "deal-failed");
  await page.locator("#back").click();
  await expect(errorBox(page)).toHaveAttribute("data-state", "failed");
  await expect(page.locator("#deal-retry")).toBeHidden();
  await expect(page.locator("#play")).toHaveText("Continue");
  await page.locator("#play").click();
  await playMoves(page, ["s"]);
  blocked = false;
  await page.locator("#back").click();
  await expect(errorBox(page)).toBeHidden();
  await expect(page.locator("#deal-retry")).toBeHidden();
  expect(await savedGame(page)).toMatchObject({ id: "0000000d", moves: ["s", "s"], result: null });
  expect(await page.evaluate(() => localStorage.getItem("family-solitaire:stats"))).toBeNull();
});

for (const kind of ["full", "blocked"]) {
  test(`C5 statistics (second fix round, D): with storage ${kind}, games are still counted for the session`, async ({ page }) => {
    await page.addInitScript((k) => {
      if (k === "full") {
        Storage.prototype.setItem = function setItem() {
          throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
        };
      } else {
        Object.defineProperty(window, "localStorage", { get() {
          throw new DOMException("blocked", "SecurityError");
        } });
      }
    }, kind);
    await page.goto("./");
    await expect(page.locator("#head-title")).toHaveText("Solitaire"); // (Phase 4, agreed wording change)
    for (let i = 0; i < 2; i += 1) {
      await page.locator("#play").click();
      await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
      await playMoves(page, ["s"]);
      await tool(page, "new-game"); // (Phase 3: New game replaced Give up; the deal counts as lost)
      await page.locator("#confirm-yes").click();
      await expect(table(page)).toHaveAttribute("data-moves", "0");
      await page.locator("#back").click();
    }
    await page.locator("#open-stats").click();
    await expect(page.locator('#stats-rows [data-row="played"] dd')).toHaveText("2");
    await expect(page.locator('#stats-rows [data-row="lost"] dd')).toHaveText("2");
  });
}
