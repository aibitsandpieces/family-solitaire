// Browser tests added after the Phase 1 fresh review (2026-12-14): the list of winnable deals failing or
// slow (2, 4), pull-to-refresh (3), statistics from another tab (5), "This deal can be won." only for a
// deal picked from the list (8) and the message card always readable (10).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { DEALS, GAME, HINT, RESULT, fill } from "../../public/js/words.js";
import { DEAL6_LINE, GAME_KEY, PREFS_KEY, move, openWith, playMoves, record, savedGame, savedStats, table } from "./helpers.mjs";

const V1 = JSON.parse(readFileSync(new URL("../fixtures/game-v1.json", import.meta.url), "utf8"));
const errorBox = (page) => page.locator("#deal-error");

test("C2 deals (fresh review 2): when the list of winnable deals cannot be loaded, nothing is dealt and the start screen says so; Try again deals once it can", async ({ page }) => {
  let blocked = true;
  await page.route("**/data/deals.json", (route) => (blocked ? route.abort() : route.continue()));
  await openWith(page, {});
  await expect(page.locator("#winnable-only")).toBeChecked();
  await page.locator("#play").click();
  await expect(errorBox(page)).toHaveAttribute("data-state", "failed");
  await expect(page.locator("#deal-error-text")).toHaveText("The list of winnable deals could not be loaded.");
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
  await expect(page.locator("#status")).toHaveAttribute("data-message", "can-win");
  await playMoves(page, [20]);
  blocked = true;
  await page.reload();
  await page.locator("#more").click();
  await page.locator("#new-deal").click();
  await page.locator("#confirm-yes").click();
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
  await expect(page.locator("#deal-error-text")).toHaveText("Getting the list of winnable deals...");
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
  const found = await page.evaluate(() => ["html", "body", ".start", ".stats", ".panel-scroll"].map((sel) => [sel, getComputedStyle(document.querySelector(sel)).overscrollBehaviorY]));
  expect(found).toEqual([["html", "none"], ["body", "none"], [".start", "none"], [".stats", "none"], [".panel-scroll", "none"]]);
  // and these are the only things that scroll
  const scrollers = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowY)).map((el) => el.id || el.className));
  expect(scrollers.sort()).toEqual(["panel-scroll", "start", "stats"]);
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
  // tab B gives up its own game
  await page.locator("#more").click();
  await page.locator("#give-up").click();
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-state", "gave-up");
  expect((await savedStats(page)).free).toEqual({ played: 2, won: 1, lost: 1, fewestMoves: DEAL6_LINE.length, wonClean: 1 });
  await page.locator("#finished-stats").click();
  await expect(page.locator('#stats-rows [data-row="played"] dd')).toHaveText("2");
});

test("C2 deals (fresh review 8): \"This deal can be won.\" only for a deal picked from the list, even when another way gives a listed number", async ({ page }) => {
  // switch off: a random number that happens to be in the list (6) makes no claim
  await page.addInitScript(() => (Math.random = () => 5.5 / 1_000_000));
  await openWith(page, { [PREFS_KEY]: { version: 1, winnableOnly: false, nextIndex: 0 } });
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
  expect((await savedGame(page)).fromList).toBe(false);
  // a version 1 save (no fromList) makes no claim; a version 2 save from the list does
  await openWith(page, { [GAME_KEY]: { ...V1, moves: [] } });
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
  await openWith(page, { [GAME_KEY]: { ...V1, version: 2, moves: [], fromList: true } });
  await expect(page.locator("#status")).toHaveAttribute("data-message", "can-win");
});

const LONGEST = (() => {
  const card = "queen of diamonds";
  return [
    `${GAME.canWin} ${GAME.prompt}`,
    fill(GAME.notTouching, { card, open: card }),
    fill(HINT.play, { card }),
    HINT.lost,
    GAME.confirmNewDeal,
    GAME.confirmGiveUp,
    fill(RESULT.won, { moves: 51 }),
    fill(RESULT.lost, { left: 28 }),
    fill(RESULT.gaveUp, { left: 27 }),
  ];
})();

for (const size of [[412, 915], [390, 844], [360, 740], [360, 640], [320, 568], [915, 412], [800, 360], [1280, 800]]) {
  test(`C6 message card (fresh review 10) at ${size[0]}x${size[1]}: every long message with the info line fits, or "Scroll down for more." shows`, async ({ page }) => {
    await page.setViewportSize({ width: size[0], height: size[1] });
    await openWith(page, { [GAME_KEY]: record(6, []) });
    let needed = 0;
    for (const text of LONGEST) {
      await page.evaluate(([t, info]) => {
        document.getElementById("status").textContent = t;
        document.getElementById("game-info").textContent = info;
      }, [text, fill(GAME.info, { moves: 51, undos: 999, hints: 999 })]);
      const state = await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => {
        const box = document.getElementById("panel-scroll");
        resolve({ fits: box.scrollHeight <= box.clientHeight, more: !document.getElementById("panel-more").hidden });
      }))));
      expect(state.fits || state.more, `${text}`).toBe(true);
      if (!state.fits) {
        needed += 1;
        await expect(page.locator("#panel-more")).toHaveText("Scroll down for more.");
        // scrolled to the end, the note goes
        await page.locator("#panel-scroll").evaluate((el) => el.scrollTo(0, el.scrollHeight));
        await expect(page.locator("#panel-more")).toBeHidden();
        await page.locator("#panel-scroll").evaluate((el) => el.scrollTo(0, 0));
      }
    }
    console.log(`message card at ${size[0]}x${size[1]}: ${LONGEST.length - needed} of ${LONGEST.length} long messages fit, ${needed} need scrolling`);
  });
}

test("C6 message card (fresh review 10): words longer than the card show \"Scroll down for more.\" until scrolled to the end", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openWith(page, { [GAME_KEY]: record(6, []) });
  await expect(page.locator("#panel-more")).toBeHidden();
  await page.evaluate((t) => (document.getElementById("status").textContent = t), LONGEST.join(" "));
  await expect(page.locator("#panel-more")).toBeVisible();
  await expect(page.locator("#panel-more")).toHaveText("Scroll down for more.");
  await page.locator("#panel-scroll").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(page.locator("#panel-more")).toBeHidden();
});

test("C6 table (fresh review 1): on short and sideways screens a peak card is never below 32 by 45 and the table stays on screen", async ({ page }) => {
  for (const [width, height] of [[915, 412], [800, 360], [800, 330], [1280, 300], [640, 360]]) {
    await page.setViewportSize({ width, height });
    await openWith(page, { [GAME_KEY]: record(6, []) });
    const r = await page.evaluate(() => {
      const card = document.querySelector('#table .slot[data-slot="18"]').getBoundingClientRect();
      const parts = ["#table", "#stock", "#waste", "#actions", "#play-area .panel"].map((s) => document.querySelector(s).getBoundingClientRect());
      return { w: card.width, h: card.height, inside: parts.every((b) => b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight) };
    });
    expect(r.w, `${width}x${height}`).toBeGreaterThanOrEqual(32);
    expect(r.h, `${width}x${height}`).toBeGreaterThanOrEqual(45);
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
  // (second fix round: under 530 px high the smaller card and piles give this phone 33x46)
  expect(short.w).toBeGreaterThanOrEqual(32);
  expect(short.h).toBeGreaterThanOrEqual(45);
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
  await page.locator("#more").click();
  await page.locator("#new-deal").click();
  await page.locator("#confirm-yes").click();
  await expect(page.locator("#status")).toHaveText("Getting the list of winnable deals...");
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
  // the list is here now: New deal works as before
  await page.locator("#more").click();
  await page.locator("#new-deal").click();
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  expect((await savedStats(page)).free.played).toBe(1);
});

test("C4 deals (second fix round, A): after the list fails, Try again is never offered beside a game in progress, so it can never give the game up", async ({ page }) => {
  let blocked = true;
  await page.route("**/data/deals.json", (route) => (blocked ? route.abort() : route.continue()));
  await openWith(page, { [GAME_KEY]: record(7, ["s"], { id: "0000000d" }) });
  await page.locator("#more").click();
  await page.locator("#new-deal").click();
  await page.locator("#confirm-yes").click();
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
    await expect(page.locator("#head-title")).toHaveText("Family solitaire");
    for (let i = 0; i < 2; i += 1) {
      await page.locator("#play").click();
      await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
      await playMoves(page, ["s"]);
      await page.locator("#more").click();
      await page.locator("#give-up").click();
      await page.locator("#confirm-yes").click();
      await expect(table(page)).toHaveAttribute("data-state", "gave-up");
      await page.locator("#back").click();
    }
    await page.locator("#open-stats").click();
    await expect(page.locator('#stats-rows [data-row="played"] dd')).toHaveText("2");
    await expect(page.locator('#stats-rows [data-row="lost"] dd')).toHaveText("2");
  });
}
