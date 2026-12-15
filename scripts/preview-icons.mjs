// Draws previews of the matching pair of icons for the owner: each icon at 512 px (any, and the
// maskable one cut to a circle as a launcher may show it), and both side by side on a phone-like home
// screen. The solitaire icons come from assets/icons/; the chess icons from a folder given on the
// command line (they live outside this repo, for the family-chess builder to take).
// Run with: node scripts/preview-icons.mjs <chess icons folder> <output folder>
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [chessDir, outDir] = process.argv.slice(2);
if (!chessDir || !outDir) {
  console.error("Usage: node scripts/preview-icons.mjs <chess icons folder> <output folder>");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });
const data = (file) => `data:image/svg+xml;base64,${readFileSync(file).toString("base64")}`;
const ICONS = {
  solitaire: { any: join(root, "assets/icons/icon.svg"), maskable: join(root, "assets/icons/icon-maskable.svg"), name: "Family solitaire" },
  chess: { any: join(chessDir, "chess-icon.svg"), maskable: join(chessDir, "chess-icon-maskable.svg"), name: "Family chess" },
};

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [game, icon] of Object.entries(ICONS)) {
    for (const kind of ["any", "maskable"]) {
      await page.setViewportSize({ width: 512, height: 512 });
      const round = kind === "maskable" ? "border-radius:50%;" : "";
      await page.setContent(`<html><body style="margin:0;background:transparent"><img id="i" width="512" height="512" style="display:block;${round}" src="${data(icon[kind])}"></body></html>`);
      await page.locator("#i").evaluate((img) => img.decode());
      const path = join(outDir, `${game}-${kind}-512.png`);
      await page.screenshot({ path, clip: { x: 0, y: 0, width: 512, height: 512 }, omitBackground: true });
      console.log(`made ${path}`);
    }
  }
  // both on a phone-like home screen: the icons as drawn, and the maskable ones cut to circles
  await page.setViewportSize({ width: 412, height: 600 });
  const cell = (src, label, circle) => `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:120px">
    <img src="${src}" width="84" height="84" style="${circle ? "border-radius:50%" : ""};box-shadow:0 3px 10px rgba(0,0,0,.35)">
    <span style="color:#fff;font:500 13px system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.6)">${label}</span></div>`;
  const row = (title, circle) => `<p style="color:#dfe6f0;font:600 13px system-ui,sans-serif;margin:28px 0 12px 24px">${title}</p>
    <div style="display:flex;gap:24px;padding:0 24px">${cell(data(ICONS.solitaire[circle ? "maskable" : "any"]), ICONS.solitaire.name, circle)}${cell(data(ICONS.chess[circle ? "maskable" : "any"]), ICONS.chess.name, circle)}</div>`;
  await page.setContent(`<html><body style="margin:0;height:600px;background:linear-gradient(160deg,#3b4a6b,#1d2536 60%,#141a26)">
    <div style="height:28px"></div>${row("As drawn (any)", false)}${row("Cut to a circle (maskable), as many Android launchers show them", true)}</body></html>`);
  await page.waitForTimeout(200);
  const path = join(outDir, "home-screen.png");
  await page.screenshot({ path, clip: { x: 0, y: 0, width: 412, height: 420 } });
  console.log(`made ${path}`);
} finally {
  await browser.close();
}
