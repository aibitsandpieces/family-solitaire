// Criterion 3 on the game screen: a hint marks a move from which the solver proves a win (checked again
// here in Node with the same solver and the rules), or says exactly "This deal can no longer be won."
// (with Undo and New deal) or "No hint found."; every press is counted and saved.
import { test, expect } from "@playwright/test";
import { Game, TURN } from "../../public/js/rules.js";
import { solve } from "../../public/js/solver.js";
import { cardName } from "../../public/js/words.js";
import { DEAL6_LINE, GAME_KEY, openWith, playMoves, record, savedGame, table } from "./helpers.mjs";

async function askHint(page) {
  await page.locator("#hint-button").click();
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
      await expect(page.locator("#status")).toHaveText("Turn the next card.");
      await expect(page.locator("#stock #hint")).toBeVisible();
    } else {
      expect(g.canPlay(m)).toBe(true);
      await expect(page.locator("#status")).toHaveText(`Play the ${cardName(g.layout.peak[m])}.`);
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

test("C3 hint: when the deal can no longer be won it says so exactly, with Undo and New deal", async ({ page }) => {
  // deal 139 cannot be won from the start, so it cannot after a move either
  const g = Game.fromDeal(139);
  const first = g.playableSlots()[0] ?? TURN;
  await openWith(page, { [GAME_KEY]: record(139, [first]) });
  await askHint(page);
  await expect(page.locator("#status")).toHaveText("This deal can no longer be won.");
  await expect(page.locator("#hint")).toHaveAttribute("data-hint", "lost");
  await expect(page.locator("#undo")).toBeVisible();
  await expect(page.locator("#undo")).toBeEnabled();
  await expect(page.locator("#new-deal")).toBeVisible();
  await expect(page.locator("#hint-button")).toBeHidden();
  await page.locator("#undo").click();
  await expect(table(page)).toHaveAttribute("data-moves", "0");
  await expect(page.locator("#hint-button")).toBeVisible();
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
  await page.addInitScript(() => {
    const Real = window.Worker;
    window.Worker = class extends Real {
      addEventListener(type, f) {
        super.addEventListener(type, type === "message" ? (e) => setTimeout(() => f(e), 600) : f);
      }
    };
  });
  await openWith(page, { [GAME_KEY]: record(6, []) });
  await page.locator("#hint-button").click();
  await expect(page.locator("#status")).toHaveText("Looking for a hint...");
  await expect(page.locator("#hint-button")).toBeDisabled();
  await playMoves(page, [20]);
  await page.waitForTimeout(1000);
  await expect(page.locator("#hint")).toHaveAttribute("data-hint", "");
  await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt");
});
