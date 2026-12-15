// Criterion 3 on the game screen: a hint marks a move from which the solver proves a win (checked again
// here in Node with the same solver and the rules), or says exactly "This deal cannot be won from here."
// (with Undo and New deal) or "No hint found."; every press is counted and saved.
import { test, expect } from "@playwright/test";
import { Game, TURN } from "../../public/js/rules.js";
import { solve } from "../../public/js/solver.js";
import { cardName } from "../../public/js/words.js";
import { DEAL6_LINE, GAME_KEY, openWith, playMoves, record, savedGame, table, tool } from "./helpers.mjs";

async function askHint(page) {
  await tool(page, "hint-button");
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking", { timeout: 20_000 });
}

test("C3 hint: on positions of real deals the hint is a legal move after which the deal is proved winnable", async ({ page }) => {
  for (const [deal, moves] of [[6, []], [6, DEAL6_LINE.slice(0, 10)], [7, []], [9, ["s", "s"]]]) {
    await openWith(page, { [GAME_KEY]: record(deal, moves) });
    await askHint(page);
    const hint = await page.locator("#hint").getAttribute("data-hint");
    const g = Game.fromDeal(deal, moves);
    const m = hint === "stock" ? TURN : Number(hint);
    if (hint === "stock") {
      // (Phase 2, the owner's change: the ring alone, the words read out for screen readers)
      await expect(page.locator("#announce")).toHaveText("Turn the next card.");
      await expect(page.locator("#status")).toHaveAttribute("data-message", "hint-turn");
      await expect(page.locator("#stock #hint")).toBeVisible();
    } else {
      expect(g.canPlay(m)).toBe(true);
      await expect(page.locator("#announce")).toHaveText(`Play the ${cardName(g.layout.peak[m])}.`);
      await expect(page.locator("#status")).toHaveAttribute("data-message", "hint-play");
      await expect(page.locator(`#table .slot[data-slot="${m}"] #hint`)).toHaveCSS("opacity", "1"); // (Phase 3: the ring fades in)
      await expect(page.locator(`#table .slot[data-slot="${m}"] #hint`)).toBeVisible();
    }
    expect(solve(Game.fromDeal(deal, [...moves, m]).position()).status).toBe("won");
    await expect(table(page)).toHaveAttribute("data-hints", "1");
    expect((await savedGame(page)).hints).toBe(1);
    // the ring goes with the next move
    await (hint === "stock" ? page.locator("#stock") : page.locator(`#table .slot[data-slot="${m}"]`)).click();
    await expect(page.locator("#hint")).toBeHidden();
    await expect(page.locator("#hint")).toHaveAttribute("data-hint", "");
  }
});

// (Phase 3: the row stays Undo, Undo 5, Hint and New game, with Hint off until something changes)
test("C3 hint: when the deal cannot be won from here it says so exactly, with Undo, Undo 5 and New game", async ({ page }) => {
  // deal 139 cannot be won from the start, so it cannot after a move either
  const g = Game.fromDeal(139);
  const first = g.playableSlots()[0] ?? TURN;
  await openWith(page, { [GAME_KEY]: record(139, [first]) });
  await askHint(page);
  await expect(page.locator("#status")).toHaveText("This deal cannot be won from here.");
  await expect(page.locator("#hint")).toHaveAttribute("data-hint", "lost");
  await expect(page.locator("#undo")).toBeVisible();
  await expect(page.locator("#undo")).toBeEnabled();
  await expect(page.locator("#undo-five")).toBeEnabled();
  await expect(page.locator("#new-game")).toBeVisible();
  await expect(page.locator("#hint-button")).toBeDisabled();
  await page.locator("#undo").click();
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  await expect(page.locator("#hint-button")).toBeEnabled();
});

test("C3 hint: when the solver cannot decide, or its worker fails or never answers, the hint says only \"No hint found.\"", async ({ page }) => {
  for (const kind of ["unknown", "error", "throws"]) {
    await page.addInitScript((k) => {
      // stands in for the solver's worker (tests may wrap the browser's Worker, as family-chess's do)
      window.Worker = class {
        constructor() {
          if (k === "throws") throw new Error("no worker");
          this.listeners = {};
        }
        addEventListener(type, f) {
          this.listeners[type] = f;
        }
        postMessage({ id }) {
          setTimeout(() => {
            if (k === "unknown") this.listeners.message?.({ data: { id, status: "unknown", first: null, steps: 1_000_000 } });
            else this.listeners.error?.({});
          }, 50);
        }
      };
    }, kind);
    await openWith(page, { [GAME_KEY]: record(6, []) });
    await askHint(page);
    await expect(page.locator("#status")).toHaveText("No hint found.");
    await expect(page.locator("#hint")).toHaveAttribute("data-hint", "none");
    await expect(page.locator("#hint")).toBeHidden();
    await expect(table(page)).toHaveAttribute("data-hints", "1");
  }
});

test("C3 hint: a move made while the hint is being worked out cancels it; the late answer is never shown", async ({ page }) => {
  // the solver's answers are held back until the test lets them go (no sleeps)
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
  await expect(page.locator("#status")).toHaveText("Looking for a hint...");
  await expect(page.locator("#hint-button")).toBeDisabled();
  await expect.poll(() => page.evaluate(() => window.__held.length), { timeout: 20_000 }).toBe(1);
  await playMoves(page, [20]);
  await page.evaluate(() => window.__release());
  await expect.poll(() => page.evaluate(() => window.__delivered)).toBe(1);
  await expect(page.locator("#hint")).toHaveAttribute("data-hint", "");
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
});

// (Phase 3: the row is the normal one, with Hint off; "Close" went)
test("C3 hint (fresh review 9): after \"This deal cannot be won from here.\", Back and then Continue show the same message and row", async ({ page }) => {
  const first = Game.fromDeal(139).playableSlots()[0] ?? TURN;
  await openWith(page, { [GAME_KEY]: record(139, [first]) });
  await askHint(page);
  await expect(page.locator("#hint-button")).toBeDisabled();
  await page.locator("#back").click();
  await page.locator("#play").click();
  await expect(page.locator("#status")).toHaveText("This deal cannot be won from here.");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "normal");
  await expect(page.locator("#hint-button")).toBeDisabled();
  await expect(page.locator("#undo")).toBeVisible();
  await expect(page.locator("#new-game")).toBeVisible();
  // a confirm closes on leaving
  await tool(page, "new-game");
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "confirm-new-game");
  await page.locator("#back").click();
  await page.locator("#play").click();
  await expect(page.locator("#actions")).toHaveAttribute("data-row", "normal");
});

test("C3 hint (fresh review 6): the hint's worker is made when a game opens, before any hint is asked for", async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.Worker;
    window.__made = 0;
    window.Worker = class extends Real {
      constructor(...args) {
        super(...args);
        window.__made += 1;
      }
    };
  });
  await openWith(page, {});
  expect(await page.evaluate(() => window.__made)).toBe(0); // the start screen makes none
  await page.locator("#play").click();
  await expect(table(page)).toHaveAttribute("data-deal", "6");
  expect(await page.evaluate(() => window.__made)).toBe(1);
  await page.reload(); // a game in progress opens straight on the game screen
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  expect(await page.evaluate(() => window.__made)).toBe(1);
  await askHint(page);
  expect(await page.evaluate(() => window.__made)).toBe(1); // the hint uses the worker already made
});
