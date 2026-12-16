// Criteria 1 and 4 on the game screen: plays, the stock, illegal taps, uncovering, undo, a win, "No
// more moves", the confirm for New game (Phase 3: it replaced Give up and New deal), which deal comes
// next, and the move of a card to the waste (none when the device asks for reduced motion).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { Game } from "../../public/js/rules.js";
import { DEAL6_LINE, dealRows, GAME_KEY, losingMoves, move, openTools, openWith, playMoves, PREFS_KEY, record, savedGame, slot, startFresh, table, tool } from "./helpers.mjs";
import { scoreOf } from "../../public/js/score.js";

const LIST = JSON.parse(readFileSync(new URL("../../public/data/deals.json", import.meta.url), "utf8")).deals;

test("C1 game: the start screen; Play deals the first listed deal; only the bottom row is face up", async ({ page }) => {
  await openWith(page, {});
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await expect(page.locator("#head-title")).toHaveText("Solitaire"); // (Phase 4, agreed wording change)
  await expect(page.locator("#head-sub")).toHaveText("TriPeaks");
  await expect(page.locator("#play")).toHaveText("Play");
  await expect(page.locator("#open-stats")).toHaveText("Statistics");
  // (Phase 3: the "Winnable deals only" switch is gone)
  await expect(page.locator("#winnable-only")).toHaveCount(0);
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(LIST[0]));
  await expect(page.locator("#head-title")).toHaveText(`Deal ${LIST[0]}`);
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
  // (Phase 2, the owner's change: no message box on the table; Phase 3: the "can-win" hook went too)
  await expect(page.locator("#status")).toHaveText("");
  await expect(page.locator("#xp-text")).toHaveText("0 XP");
  await expect(page.locator("#score")).toHaveText("Score: 0");
  await expect(page.locator("#cards-left")).toHaveText("Cards left: 28");
  for (let s = 0; s < 28; s += 1) await expect(slot(page, s)).toHaveAttribute("data-face", s >= 18 ? "up" : "down");
  await expect(page.locator("#stock")).toHaveAttribute("data-left", "23");
  // (Phase 2: the fan shows how many are left: the next card and 22 edges)
  await expect(page.locator("#stock .stock-card")).toHaveCount(23);
  const g = Game.fromDeal(LIST[0]);
  await expect(page.locator("#waste")).toHaveAttribute("data-card", /^[A2-9TJQK][CDHS]$/);
  expect(await slot(page, 18).getAttribute("aria-label")).toMatch(/ of (clubs|diamonds|hearts|spades)$/);
  expect(g.stockLeft).toBe(23);
});

test("C1 game: a legal play clears the card and makes it the open card; a card turns face up when both covering cards are gone; the stock turns its next card", async ({ page }) => {
  await startFresh(page);
  // deal 6's line starts 20, 27, 19, 22: after 19 and 20 are gone, slot 10 (covered by 19 and 20) turns up
  await expect(slot(page, 10)).toHaveAttribute("data-face", "down");
  const card20 = await slot(page, 20).getAttribute("data-card");
  await move(page, 20);
  await expect(slot(page, 20)).toHaveAttribute("data-face", "gone");
  await expect(slot(page, 10)).toHaveAttribute("data-face", "down"); // one covering card is still there
  await expect(page.locator("#waste")).toHaveAttribute("data-card", card20);
  await playMoves(page, [27, 19]);
  await expect(slot(page, 10)).toHaveAttribute("data-face", "up");
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
  await move(page, "s");
  await expect(page.locator("#stock")).toHaveAttribute("data-left", "22");
  await expect(table(page)).toHaveAttribute("data-moves", "4");
  expect((await savedGame(page)).moves).toEqual([20, 27, 19, "s"]);
});

test("C1 game: tapping a card that does not fit gives a short shake and changes nothing (Phase 2: no words); a face-down card does nothing", async ({ page }) => {
  await startFresh(page);
  const g = Game.fromDeal(6);
  const bad = [18, 19, 20, 21, 22, 23, 24, 25, 26, 27].find((s) => !g.canPlay(s));
  await slot(page, bad).click();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "not-touching");
  await expect(page.locator("#status")).toHaveText("");
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  await slot(page, 0).click({ force: true });
  await expect(table(page)).toHaveAttribute("data-moves", "0");
});

test("C1 game: undo takes back one move at a time and is counted; it is off with no moves", async ({ page }) => {
  await startFresh(page);
  await openTools(page);
  await expect(page.locator("#undo")).toBeDisabled();
  await playMoves(page, [20, 27]);
  await page.locator("#undo").click();
  await expect(table(page)).toHaveAttribute("data-moves", "1");
  await expect(slot(page, 27)).toHaveAttribute("data-face", "up");
  await expect(table(page)).toHaveAttribute("data-undos", "1");
  // (Phase 4, agreed: the info line went; its numbers are on Statistics' "This deal" rows)
  expect(await dealRows(page)).toEqual({ deal: "6", moves: "1", undos: "1", hints: "0" });
  expect((await savedGame(page)).undos).toBe(1);
});

test("C1 game: clearing all 28 cards wins; the finished screen keeps the table and says so in plain words", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1)) });
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await move(page, DEAL6_LINE.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expect(table(page)).toHaveAttribute("data-state", "won");
  await expect(page.locator("#status")).toHaveText(`You won. All 28 cards cleared in ${DEAL6_LINE.length} moves. Score for this deal: 13,900.`); // (Phase 5, agreed edit: the new scoring)
  await expect(page.locator("#table")).toBeVisible();
  await expect(page.locator("#finished-new-game")).toHaveText("New game");
  await expect(page.locator("#finished-stats")).toHaveText("Statistics");
  await expect(page.locator("#undo")).toBeHidden();
  expect((await savedGame(page)).result).toBe("won");
});

test("C1 game: with the stock empty and nothing to play, the game ends with \"No more moves\"", async ({ page }) => {
  const moves = losingMoves(139);
  await openWith(page, { [GAME_KEY]: record(139, moves.slice(0, -1)) });
  await move(page, moves.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expect(table(page)).toHaveAttribute("data-state", "lost");
  const end = Game.fromDeal(139, moves);
  const left = end.peaksLeft;
  await expect(page.locator("#status")).toHaveText(`${left === 1 ? "No more moves. 1 card left." : `No more moves. ${left} cards left.`} Score for this deal: ${scoreOf(end).toLocaleString("en-GB")}.`);
  await expect(page.locator("#stock")).toHaveAttribute("data-left", "0");
});

// (Phase 3: Give up went; New game in the middle of a deal asks first and counts the deal as lost)
test("C4 game: New game mid-game needs a confirm tap, counts the deal as lost and deals the next listed deal; Keep playing changes nothing; with no move made it deals at once", async ({ page }) => {
  await startFresh(page);
  await playMoves(page, [20]);
  await tool(page, "new-game");
  await expect(page.locator("#status")).toHaveText("Start a new game? This deal counts as lost.");
  await expect(page.locator("#status")).toHaveAttribute("data-message", "confirm-new-game");
  await expect(page.locator("#confirm-yes")).toHaveText("New game");
  await expect(page.locator("#confirm-no")).toHaveText("Keep playing");
  await page.locator("#confirm-no").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(LIST[0]));
  await expect(table(page)).toHaveAttribute("data-state", "playing");
  const firstId = (await savedGame(page)).id;
  await tool(page, "new-game");
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(LIST[1]));
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  const stats = await page.evaluate(() => JSON.parse(localStorage.getItem("family-solitaire:stats")));
  expect(stats.free).toMatchObject({ played: 1, lost: 1 });
  expect(stats.lastCounted).toBe(firstId);
  // before any move nothing is lost: New game deals at once, with no question
  await tool(page, "new-game");
  await expect(table(page)).toHaveAttribute("data-deal", String(LIST[2]));
  await expect(page.locator("#confirm-yes")).toBeHidden();
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).nextIndex, PREFS_KEY)).toBe(3);
});

// (Phase 3, agreed: the glide is now about 250 ms, MOTION.play, on a gentle ease)
// (Phase 6, agreed edit Q21: 300 ms)
test("C1 game: a played card glides to the waste in about 300 ms (Phase 6; 250 ms in Phase 3); with reduced motion it does not move at all", async ({ page }) => {
  await startFresh(page);
  const added = await page.evaluate(() => {
    document.querySelector('#table .slot[data-slot="20"]').click();
    // the moving copy of the card is added at once, with its glide
    return [...document.querySelectorAll('#flying > [data-motion="play"]')].flatMap((el) => el.getAnimations().map((a) => a.effect.getTiming()));
  });
  expect(added.length).toBe(1);
  expect(added[0].duration).toBe(300); // (Phase 6 edit, Q21)
  expect(added[0].delay).toBe(0);
  expect(added[0].easing).toBe("cubic-bezier(0.2, 0.7, 0.2, 1)");
  // the copy is gone once its move is over (waited for, not slept)
  await expect(page.locator("#flying > *")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await page.evaluate(async () => {
    let added = 0;
    const watch = new MutationObserver((list) => (added += list.reduce((n, m) => n + m.addedNodes.length, 0)));
    watch.observe(document.getElementById("flying"), { childList: true });
    document.querySelector('#table .slot[data-slot="27"]').click();
    // nothing is added synchronously, and nothing after the next two frames either
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    watch.disconnect();
    return added;
  });
  expect(still).toBe(0);
  await expect(table(page)).toHaveAttribute("data-moves", "2");
});
