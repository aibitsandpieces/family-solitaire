// Post-deploy check: loads the game at a URL, starts a deal, plays one legal move and asks for a hint.
// It also checks the security headers, that a vendored licence file is served as text, that the deployed service worker file is served with no
// caching, that the manifest loads, that the worker really installs (one cache of this game holding
// every file of the deployed list) and that the game loads again with the browser offline.
// Exits 0 on success, 1 on failure.
// Adapted from family-chess (scripts/post-deploy-check.mjs at origin/main f094c9e, GPL-3.0-or-later).
// Usage: node scripts/post-deploy-check.mjs https://your-site.example/
import { chromium } from "@playwright/test";
import { Game } from "../public/js/rules.js";

const url = process.argv[2];
if (!url) {
  console.error("Usage: node scripts/post-deploy-check.mjs <url>");
  process.exit(2);
}

function listedFiles(workerText) {
  return (workerText.match(/^ {2}\["[^"\n]+","[0-9a-f]{64}"\],$/gm) ?? []).length;
}

async function offlineCheck(page, expectedFiles) {
  const out = { installed: false, cacheFiles: null, expectedFiles, offlineOk: false };
  out.installed = await page.evaluate(() => Promise.race([
    (async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
      return true;
    })(),
    new Promise((r) => setTimeout(() => r(false), 30_000)),
  ]));
  if (!out.installed) return out;
  const counts = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((n) => n.startsWith("family-solitaire-"));
    return Promise.all(names.map(async (n) => (await (await caches.open(n)).keys()).length));
  });
  out.cacheFiles = counts.length === 1 ? counts[0] : counts;
  if (counts.length !== 1 || counts[0] !== expectedFiles || expectedFiles === 0) return out;
  await page.context().setOffline(true);
  try {
    const response = await page.reload({ waitUntil: "load", timeout: 30_000 });
    await page.locator("#table[data-deal]").waitFor({ state: "attached", timeout: 15_000 });
    out.offlineOk = Boolean(response?.fromServiceWorker());
  } catch {
    out.offlineOk = false;
  }
  return out;
}

async function check() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
    const response = await page.goto(url, { waitUntil: "load", timeout: 30_000 });
    const headers = response.headers();
    const headersOk = /^default-src 'self'; script-src 'self';/.test(headers["content-security-policy"] ?? "") && headers["x-content-type-options"] === "nosniff"
      && headers["referrer-policy"] === "no-referrer" && headers["x-frame-options"] === "DENY";
    await page.locator("#play").click();
    await page.locator("#table[data-deal]").waitFor({ state: "attached", timeout: 15_000 });
    if ((await page.locator("body[data-screen=game]").count()) === 0) throw new Error("the game screen did not open");
    const deal = Number(await page.locator("#table").getAttribute("data-deal"));
    const game = Game.fromDeal(deal, JSON.parse(await page.evaluate(() => localStorage.getItem("family-solitaire:game"))).moves);
    const slot = game.playableSlots()[0];
    if (slot === undefined) await page.locator("#stock").click();
    else await page.locator(`#table .slot[data-slot="${slot}"]`).click();
    await page.waitForFunction((n) => document.getElementById("table").dataset.moves === String(n), game.moves.length + 1, { timeout: 10_000 });
    // (Phase 2: the game's buttons are in the tools bar, opened from the tab at the bottom; on a
    // screen turned sideways it is always open)
    if ((await page.locator("#tools").getAttribute("data-open")) !== "true") await page.locator("#tools-tab").click();
    await page.locator("#tools[data-open=true]").waitFor({ state: "attached", timeout: 5_000 });
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
    await page.locator("#hint-button").click();
    await page.waitForFunction(() => document.getElementById("status").dataset.message !== "hint-looking", null, { timeout: 20_000 });
    const hint = await page.locator("#status").getAttribute("data-message");
    const sw = await fetch(new URL("sw.js", url), { cache: "no-store" });
    const swCache = sw.headers.get("cache-control") ?? "";
    const swNoCache = sw.ok && /no-store/.test(swCache) && /no-cache/.test(swCache);
    const expectedFiles = sw.ok ? listedFiles(await sw.text()) : 0;
    const manifestResponse = await fetch(new URL("manifest.webmanifest", url), { cache: "no-store" });
    const manifest = manifestResponse.ok ? await manifestResponse.json().catch(() => null) : null;
    const manifestOk = Boolean(manifest?.name === "Family solitaire" && manifest.display === "standalone" && manifest.icons?.length === 4);
    // the vendored licence files are shown as text (a vercel.json rule), not downloaded
    const licence = await fetch(new URL("vendor/inter@5.3.1/LICENSE", url), { cache: "no-store" });
    const licenceText = licence.ok && /^text\/plain/.test(licence.headers.get("content-type") ?? "");
    const offline = await offlineCheck(page, expectedFiles);
    const hintOk = ["hint-play", "hint-turn", "hint-lost", "hint-none"].includes(hint);
    return { ok: headersOk && hintOk && swNoCache && manifestOk && licenceText && offline.offlineOk, url, deal, played: slot ?? "s", hint, headersOk, swCacheControl: swCache, swNoCache, manifestOk, licenceText, ...offline };
  } finally {
    await browser.close();
  }
}

try {
  const result = await check();
  console.log(JSON.stringify(result));
  process.exit(result.ok ? 0 : 1);
} catch (error) {
  console.log(JSON.stringify({ ok: false, url, error: error.message.split("\n")[0] }));
  process.exit(1);
}
