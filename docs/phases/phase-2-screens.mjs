// Takes the Phase 2 screenshots: the start screen, a game in progress with a hint, the same with the
// tools bar open, a won game and Statistics, at 412x915 and 360x640 (and 915x412, a phone turned
// sideways). Run with a local server: node docs/phases/phase-2-screens.mjs http://127.0.0.1:8080/
import { chromium } from "@playwright/test";
import { dealPosition, solve } from "../../public/js/solver.js";

const url = process.argv[2] ?? "http://127.0.0.1:8080/";
const line = solve(dealPosition(6)).line;
const out = new URL("./phase-2-screens/", import.meta.url).pathname;
const settle = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
const at = (page, m) => (m === "s" ? page.locator("#stock") : page.locator(`#table .slot[data-slot="${m}"]`));
const browser = await chromium.launch();
for (const [width, height] of [[412, 915], [360, 640], [915, 412]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, serviceWorkers: "block" });
  await page.goto(`${url}licences.html`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${out}${width}x${height}-1-start.png` });
  await page.locator("#play").click();
  for (const m of line.slice(0, 12)) { await at(page, m).click(); await settle(page); }
  if (await page.locator("#tools").getAttribute("data-open") !== "true") await page.locator("#tools-tab").click();
  await settle(page);
  await page.screenshot({ path: `${out}${width}x${height}-2-game-tools-open.png` });
  await page.locator("#hint-button").click();
  await page.waitForFunction(() => document.getElementById("status").dataset.message !== "hint-looking");
  await settle(page);
  await page.screenshot({ path: `${out}${width}x${height}-3-game-with-a-hint.png` });
  for (const m of line.slice(12)) { await at(page, m).click(); await settle(page); }
  await page.waitForFunction(() => document.body.dataset.screen === "finished");
  await settle(page);
  await page.screenshot({ path: `${out}${width}x${height}-4-won.png` });
  await page.locator("#finished-stats").click();
  await page.screenshot({ path: `${out}${width}x${height}-5-statistics.png` });
  await page.close();
}
await browser.close();
console.log("screenshots written to docs/phases/phase-2-screens/");
