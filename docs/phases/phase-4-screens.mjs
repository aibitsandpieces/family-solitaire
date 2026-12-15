// Takes the Phase 4 screenshots at 412x915 (the owner's Pixel held upright): Classic with Modern,
// Compact with Modern and Compact with Traditional (each a game in progress, twelve moves into deal 6,
// with court cards on the table), the Settings screen, the start screen, Statistics with "This deal",
// and the twelve court cards of each deck at the Pixel's card size (38x57, drawn by the game's own
// cards.js, at the phone's 2.625 pixels per CSS pixel).
// Run with a local server: node docs/phases/phase-4-screens.mjs http://127.0.0.1:8080/
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { dealPosition, solve } from "../../public/js/solver.js";

const url = process.argv[2] ?? "http://127.0.0.1:8080/";
const line = solve(dealPosition(6)).line;
const out = new URL("./phase-4-screens/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const settle = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
const at = (page, m) => (m === "s" ? page.locator("#stock") : page.locator(`#table .slot[data-slot="${m}"]`));
const browser = await chromium.launch();

async function open(look) {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, serviceWorkers: "block" });
  await page.goto(`${url}licences.html`);
  await page.evaluate((l) => {
    localStorage.clear();
    if (l) localStorage.setItem("family-solitaire:look", JSON.stringify({ version: 1, ...l }));
  }, look);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function game(look, name) {
  const page = await open(look);
  await page.locator("#play").click();
  for (const m of line.slice(0, 12)) {
    await at(page, m).click();
    await settle(page);
  }
  await page.waitForTimeout(300); // the court pictures drawn
  await page.screenshot({ path: `${out}412x915-${name}.png` });
  return page;
}

const first = await game(null, "1-classic-modern");
await first.locator("#back").click();
await first.screenshot({ path: `${out}412x915-0-start.png` });
await first.locator("#open-stats").click();
await first.screenshot({ path: `${out}412x915-7-statistics-this-deal.png` });
await first.close();
(await game({ layout: "compact", deck: "modern" }, "2-compact-modern")).close();
(await game({ layout: "compact", deck: "traditional" }, "3-compact-traditional")).close();

const settings = await open({ layout: "compact", deck: "traditional" });
await settings.locator("#open-settings").click();
await settings.waitForTimeout(300);
await settings.screenshot({ path: `${out}412x915-4-settings.png` });
await settings.close();

// the twelve court cards of each deck, at the Pixel's card size, on the felt
for (const deck of ["modern", "traditional"]) {
  const page = await open(null);
  await page.evaluate(async (d) => {
    const { drawFace } = await import("./js/cards.js");
    const sheet = document.createElement("div");
    sheet.className = "courts-sheet";
    for (const rank of [10, 11, 12]) {
      for (let suit = 0; suit < 4; suit += 1) {
        const card = document.createElement("span");
        card.className = "slot";
        card.dataset.face = "up";
        card.append(drawFace(suit * 13 + rank, d));
        sheet.append(card);
      }
    }
    document.querySelector("main").replaceChildren(sheet);
  }, deck);
  // (the layout of this picture only, set through the page's style sheet object, never inline)
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(".courts-sheet { display: grid; grid-template-columns: repeat(4, 38px); gap: 10px; padding: 16px; } .courts-sheet .slot { position: static; display: block; width: 38px; height: 57px; }");
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  });
  await page.waitForTimeout(500);
  const box = await page.locator(".courts-sheet").boundingBox();
  await page.screenshot({ path: `${out}412x915-${deck === "modern" ? 5 : 6}-courts-${deck}.png`, clip: { x: 0, y: 0, width: box.width, height: box.height } });
  await page.close();
}
await browser.close();
console.log("screenshots written to docs/phases/phase-4-screens/");
