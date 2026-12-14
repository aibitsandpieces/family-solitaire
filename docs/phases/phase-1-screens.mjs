// Takes the Phase 1 screenshots: the start screen, a game in progress and a won game, at 412x915 and
// 360x640 (and, after the fresh review, 915x412: a phone turned sideways). Run with a local server: node docs/phases/phase-1-screens.mjs http://127.0.0.1:8080/
import { chromium } from "@playwright/test";
import { dealPosition, solve } from "../../public/js/solver.js";

const url = process.argv[2] ?? "http://127.0.0.1:8080/";
const line = solve(dealPosition(6)).line;
const out = new URL("./phase-1-screens/", import.meta.url).pathname;
const browser = await chromium.launch();
for (const [width, height] of [[412, 915], [360, 640], [915, 412]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, serviceWorkers: "block" });
  await page.goto(`${url}licences.html`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${out}${width}x${height}-1-start.png` });
  await page.locator("#play").click();
  for (const m of line.slice(0, 12)) await (m === "s" ? page.locator("#stock") : page.locator(`#table .slot[data-slot="${m}"]`)).click();
  await page.locator("#hint-button").click();
  await page.waitForFunction(() => document.getElementById("status").dataset.message !== "hint-looking");
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}${width}x${height}-2-game-with-a-hint.png` });
  for (const m of line.slice(12)) await (m === "s" ? page.locator("#stock") : page.locator(`#table .slot[data-slot="${m}"]`)).click();
  await page.waitForFunction(() => document.body.dataset.screen === "finished");
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}${width}x${height}-3-won.png` });
  await page.locator("#finished-stats").click();
  await page.screenshot({ path: `${out}${width}x${height}-4-statistics.png` });
  await page.close();
}
await browser.close();
console.log("screenshots written to docs/phases/phase-1-screens/");
