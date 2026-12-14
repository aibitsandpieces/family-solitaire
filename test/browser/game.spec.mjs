// Criteria 1 and 4 on the game screen: plays, the stock, illegal taps, uncovering, undo, a win, "No
// more moves", the confirms for Give up and New deal, which deal comes next, and the short move of a
// card to the waste (none when the device asks for reduced motion).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { Game } from "../../public/js/rules.js";
import { DEAL6_LINE, losingMoves, move, openWith, playMoves, record, savedGame, slot, startFresh, table, PREFS_KEY, GAME_KEY } from "./helpers.mjs";

const LIST = JSON.parse(readFileSync(new URL("../../public/data/deals.json", import.meta.url), "utf8")).deals;

test("C1 game: the start screen; Play deals the first listed deal, which says it can be won; only the bottom row is face up", async ({ page }) => {
  await openWith(page, {});
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await expect(page.locator("#head-title")).toHaveText("Family solitaire");
  await expect(page.locator("#head-sub")).toHaveText("TriPeaks");
  await expect(page.locator("#play")).toHaveText("Play");
  await expect(page.locator("#open-stats")).toHaveText("Statistics");
  await expect(page.locator("#winnable-only")).toBeChecked();
  await expect(page.locator("#winnable-label")).toHaveText("Winnable deals only");
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(LIST[0]));
  await expect(page.locator("#head-title")).toHaveText(`Deal ${LIST[0]}`);
  await expect(page.locator("#status")).toHaveAttribute("data-message", "can-win");
  await expect(page.locator("#status")).toHaveText("This deal can be won. Tap a card one higher or one lower than the open card. King and ace go round.");
  for (let s = 0; s < 28; s += 1) await expect(slot(page, s)).toHaveAttribute("data-face", s >= 18 ? "up" : "down");
  await expect(page.locator("#stock")).toHaveAttribute("data-left", "23");
  await expect(page.locator("#stock-left")).toHaveText("23 left");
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

test("C1 game: tapping a card that does not fit says so plainly and changes nothing; a face-down card does nothing", async ({ page }) => {
  await startFresh(page);
  const g = Game.fromDeal(6);
  const bad = [18, 19, 20, 21, 22, 23, 24, 25, 26, 27].find((s) => !g.canPlay(s));
  await slot(page, bad).click();
  await expect(page.locator("#status")).toHaveAttribute("data-message", "not-touching");
  await expect(page.locator("#status")).toHaveText(/^The .+ of .+ is not one higher or one lower than the .+ of .+\.$/);
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  await slot(page, 0).click({ force: true });
  await expect(table(page)).toHaveAttribute("data-moves", "0");
});

test("C1 game: undo takes back one move at a time and is counted; it is off with no moves", async ({ page }) => {
  await startFresh(page);
  await expect(page.locator("#undo")).toBeDisabled();
  await playMoves(page, [20, 27]);
  await page.locator("#undo").click();
  await expect(table(page)).toHaveAttribute("data-moves", "1");
  await expect(slot(page, 27)).toHaveAttribute("data-face", "up");
  await expect(table(page)).toHaveAttribute("data-undos", "1");
  await expect(page.locator("#game-info")).toHaveText("Moves 1, undos 1, hints 0");
  expect((await savedGame(page)).undos).toBe(1);
});

test("C1 game: clearing all 28 cards wins; the finished screen keeps the table and says so in plain words", async ({ page }) => {
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, -1)) });
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await move(page, DEAL6_LINE.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expect(table(page)).toHaveAttribute("data-state", "won");
  await expect(page.locator("#status")).toHaveText(`You won. All 28 cards cleared in ${DEAL6_LINE.length} moves.`);
  await expect(page.locator("#table")).toBeVisible();
  await expect(page.locator("#finished-new")).toHaveText("New deal");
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
  const left = Game.fromDeal(139, moves).peaksLeft;
  await expect(page.locator("#status")).toHaveText(left === 1 ? "No more moves. 1 card left." : `No more moves. ${left} cards left.`);
  await expect(page.locator("#stock")).toHaveAttribute("data-left", "0");
});

test("C4 game: Give up needs a confirm tap; Keep playing changes nothing; it is off before the first move", async ({ page }) => {
  await startFresh(page);
  await page.locator("#more").click();
  await expect(page.locator("#give-up")).toBeDisabled();
  await page.locator("#close-more").click();
  await playMoves(page, [20]);
  await page.locator("#more").click();
  await page.locator("#give-up").click();
  await expect(page.locator("#status")).toHaveText("Give up this deal? It counts as lost.");
  await expect(page.locator("#confirm-yes")).toHaveText("Give up");
  await expect(page.locator("#confirm-no")).toHaveText("Keep playing");
  await page.locator("#confirm-no").click();
  await expect(table(page)).toHaveAttribute("data-state", "playing");
  await page.locator("#more").click();
  await page.locator("#give-up").click();
  await page.locator("#confirm-yes").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await expect(page.locator("#status")).toHaveText("You gave up. 27 cards left.");
  expect((await savedGame(page)).result).toBe("gave-up");
});

test("C4 game: New deal mid-game needs a confirm tap and then deals the next listed deal", async ({ page }) => {
  await startFresh(page);
  await playMoves(page, [20]);
  await page.locator("#more").click();
  await page.locator("#new-deal").click();
  await expect(page.locator("#status")).toHaveText("Start a new deal? This deal counts as lost.");
  await page.locator("#confirm-no").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(LIST[0]));
  await page.locator("#more").click();
  await page.locator("#new-deal").click();
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(LIST[1]));
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  // before any move the question does not mention losing
  await page.locator("#more").click();
  await page.locator("#new-deal").click();
  await expect(page.locator("#status")).toHaveText("Start a new deal?");
  await page.locator("#confirm-yes").click();
  await expect(table(page)).toHaveAttribute("data-deal", String(LIST[2]));
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).nextIndex, PREFS_KEY)).toBe(3);
});

test("C2 game: with \"Winnable deals only\" off, new deals come from every deal number and make no claim", async ({ page }) => {
  await page.addInitScript(() => (Math.random = () => 0.5));
  await openWith(page, {});
  await page.locator("#winnable-label").click();
  await expect(page.locator("#winnable-only")).not.toBeChecked();
  await expect(page.locator("#winnable-note")).toHaveText("New deals may not be winnable.");
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-deal", "500001");
  expect(LIST.includes(500001)).toBe(false);
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
  await expect(page.locator("#status")).not.toContainText("can be won");
});

test("C1 game: a played card moves to the waste in under 200 ms; with reduced motion it does not move at all", async ({ page }) => {
  await startFresh(page);
  const moved = await page.evaluate(async () => {
    const seen = [];
    const watch = new MutationObserver(() => {
      for (const a of document.getAnimations()) seen.push(a.effect.getTiming().duration);
    });
    watch.observe(document.getElementById("flying"), { childList: true });
    document.querySelector('#table .slot[data-slot="20"]').click();
    await new Promise((r) => setTimeout(r, 300));
    watch.disconnect();
    return { seen, left: document.getElementById("flying").children.length };
  });
  expect(moved.seen.length).toBeGreaterThan(0);
  expect(Math.max(...moved.seen)).toBeLessThan(200);
  expect(moved.left).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await page.evaluate(async () => {
    let added = 0;
    const watch = new MutationObserver((list) => (added += list.reduce((n, m) => n + m.addedNodes.length, 0)));
    watch.observe(document.getElementById("flying"), { childList: true });
    document.querySelector('#table .slot[data-slot="27"]').click();
    await new Promise((r) => setTimeout(r, 300));
    watch.disconnect();
    return added;
  });
  expect(still).toBe(0);
  await expect(table(page)).toHaveAttribute("data-moves", "2");
});
