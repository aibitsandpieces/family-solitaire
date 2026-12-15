// Criterion 7: a new version reaches the phone and is used only at the agreed moment: from "Use it now"
// on the start screen ("Version {n} is ready."), or when the app starts again on the start screen with
// no game in progress; never in the middle of a game, and a game in progress is never lost. Saved data
// is never touched. The test serves version A (public/) and then, at the same address, version B: a
// copy of public/ with a marker in index.html, release number one above this page's in js/version.js, and its service
// worker list made again by the real generator.
// (Adapted from family-chess test/browser/z-offline-update.spec.mjs, GPL-3.0-or-later.)
import { test, expect } from "@playwright/test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PUBLIC_DIR, buildServiceWorker } from "../../scripts/build-sw.mjs";
import { RELEASE } from "../../public/js/version.js";
import { versionLine } from "../../public/js/version-line.js";
import { openWith, playMoves, table, DEAL6_LINE, tool } from "./helpers.mjs";
import { cacheNames, ownServer, storageSnapshot, workerInCharge } from "./offline-helpers.mjs";

let versionB;
test.beforeAll(() => {
  versionB = mkdtempSync(join(tmpdir(), "family-solitaire-b-"));
  cpSync(PUBLIC_DIR, versionB, { recursive: true });
  const index = join(versionB, "index.html");
  writeFileSync(index, readFileSync(index, "utf8").replace("<head>", '<head>\n  <meta name="test-version" content="B">'));
  const version = join(versionB, "js", "version.js");
  // (Phase 4: worked out from RELEASE, so B is always the release after this one)
  writeFileSync(version, readFileSync(version, "utf8").replace(/number: \d+,/, `number: ${RELEASE.number + 1},`));
  writeFileSync(join(versionB, "sw.js"), buildServiceWorker(versionB).text);
});
test.afterAll(() => rmSync(versionB, { recursive: true, force: true }));

const versionOf = async (page) => (await page.locator('meta[name="test-version"]').getAttribute("content", { timeout: 1000 }).catch(() => null)) ?? "A";
const markPage = (page) => page.evaluate(() => (window.__sameLoad = true));
const sameLoad = (page) => page.evaluate(() => window.__sameLoad === true);
const lookForUpdate = (page) => page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
const offer = (page) => page.locator("#update-offer");

async function setUp(browser) {
  let dir = PUBLIC_DIR;
  const site = await ownServer({ dir: () => dir });
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  await openWith(page, {}, site.url);
  await workerInCharge(page);
  expect(await versionOf(page)).toBe("A");
  return { site, context, page, switchToB: () => (dir = versionB) };
}

async function startAGame(page) {
  await page.locator("#play").click();
  await playMoves(page, DEAL6_LINE.slice(0, 3));
}

test("C7 update: a new version found mid-game waits, unseen, through the game; on the start screen \"Version 3 is ready.\" and \"Use it now\" bring it in, and the game in progress and every saved thing are kept", async ({ browser }) => {
  test.setTimeout(120_000);
  const { site, context, page, switchToB } = await setUp(browser);
  try {
    const before = (await cacheNames(page)).filter((n) => n.startsWith("family-solitaire-"));
    await startAGame(page);
    await markPage(page);
    switchToB();
    await lookForUpdate(page);
    await expect(offer(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    await expect(offer(page)).toBeHidden();
    await playMoves(page, DEAL6_LINE.slice(3, 6));
    // the More row and its confirms say nothing either
    await tool(page, "new-game"); // (Phase 3: New game asks, as Give up did)
    await expect(offer(page)).toBeHidden();
    await page.locator("#confirm-no").click();
    expect(await sameLoad(page)).toBe(true);
    expect(await versionOf(page)).toBe("A");

    // the start screen offers it (the game in progress is kept)
    await page.locator("#back").click();
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    await expect(offer(page)).toBeVisible();
    await expect(page.locator("#update-offer-text")).toHaveText(`Version ${RELEASE.number + 1} is ready.`);
    await expect(page.locator("#update-use")).toHaveText("Use it now");
    // ...but not on the Statistics screen
    await page.locator("#open-stats").click();
    await expect(offer(page)).toBeHidden();
    await page.locator("#back").click();

    const saved = await storageSnapshot(page);
    expect(Object.keys(saved)).toEqual(expect.arrayContaining(["family-solitaire:game", "family-solitaire:prefs"]));
    await Promise.all([page.waitForEvent("load"), page.locator("#update-use").click()]);
    await expect.poll(() => versionOf(page), { timeout: 20_000 }).toBe("B");
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    await expect(page.locator("#play")).toHaveText("Continue");
    await expect(page.locator("#version-line")).toHaveText(versionLine({ ...RELEASE, number: RELEASE.number + 1 }));
    await expect(offer(page)).toBeHidden();
    expect(await storageSnapshot(page)).toEqual(saved);
    expect(await page.evaluate(() => sessionStorage.getItem("family-solitaire:after-update"))).toBeNull();
    await page.locator("#play").click();
    await expect(table(page)).toHaveAttribute("data-moves", "6");
    const after = (await cacheNames(page)).filter((n) => n.startsWith("family-solitaire-"));
    expect(after).toHaveLength(1);
    expect(after[0]).not.toBe(before[0]);
  } finally {
    await context.close();
    await site.stop();
  }
});

test("C7 update: when the app starts again on the start screen with no game in progress, a waiting version is used at once", async ({ browser }) => {
  test.setTimeout(90_000);
  const { site, context, page, switchToB } = await setUp(browser);
  try {
    switchToB();
    await lookForUpdate(page);
    await expect(offer(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    const saved = await storageSnapshot(page);
    await page.reload();
    await expect.poll(() => versionOf(page), { timeout: 20_000 }).toBe("B");
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    expect(await storageSnapshot(page)).toEqual(saved);
  } finally {
    await context.close();
    await site.stop();
  }
});

test("C7 update: with a game in progress a new version is not used when the page loads again; once the app is closed and opened, the saved game goes on in the new version", async ({ browser }) => {
  test.setTimeout(90_000);
  const { site, context, page, switchToB } = await setUp(browser);
  try {
    await startAGame(page);
    switchToB();
    await lookForUpdate(page);
    await expect(offer(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    const saved = await storageSnapshot(page);
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await expect(offer(page)).toHaveAttribute("data-state", "ready", { timeout: 20_000 });
    expect(await versionOf(page)).toBe("A");
    await expect(table(page)).toHaveAttribute("data-moves", "3");
    await expect(offer(page)).toBeHidden();

    await page.close();
    await expect.poll(async () => {
      const probe = await context.newPage();
      await probe.goto(`${site.url}licences.html`);
      const active = await probe.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting === null);
      await probe.close();
      return active;
    }, { timeout: 20_000 }).toBe(true);
    const again = await context.newPage();
    await again.goto(site.url);
    await expect(again.locator("#head-title")).not.toHaveText("");
    expect(await versionOf(again)).toBe("B");
    await expect(again.locator("body")).toHaveAttribute("data-screen", "game");
    await expect(again.locator("#table")).toHaveAttribute("data-moves", "3");
    expect(await storageSnapshot(again)).toEqual(saved);
  } finally {
    await context.close();
    await site.stop();
  }
});
