// Criterion 7: after one visit with the network, the whole game works with none at all. The test runs
// its own server and, after the first visit, both stops it and sets the browser offline, so nothing can
// quietly come from the network. Nothing is added to the game.
// (Adapted from family-chess test/browser/z-offline-play.spec.mjs, GPL-3.0-or-later.)
import { test, expect } from "@playwright/test";
import { DEAL6_LINE, move, openWith, playMoves, table, tool } from "./helpers.mjs";
import { cacheNames, ownServer, reportViolations, watchContext, workerInCharge } from "./offline-helpers.mjs";

test("C7 offline: after one visit the game, a hint (its worker), a whole won deal, the statistics and the Licences page all work with no network", async ({ browser }) => {
  test.setTimeout(120_000);
  const site = await ownServer();
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const seen = watchContext(context, site.url);
  await reportViolations(context);
  try {
    const page = await context.newPage();
    await openWith(page, {}, site.url);
    await workerInCharge(page);
    expect((await cacheNames(page)).filter((n) => n.startsWith("family-solitaire-"))).toHaveLength(1);

    // no network from here on
    await site.stop();
    await context.setOffline(true);
    const hitsOnline = site.hits.length;

    const response = await page.goto(site.url);
    expect(response.fromServiceWorker()).toBe(true);
    expect(response.headers()["content-security-policy"]).toMatch(/^default-src 'self'; script-src 'self';/);
    await expect(page.locator("#head-title")).toHaveText("Solitaire"); // (Phase 4, agreed wording change)
    await page.locator("#play").click();
    await expect(table(page)).toHaveAttribute("data-deal", "6"); // the deal list comes from the phone's copy
    await expect(page.locator("#status")).toHaveAttribute("data-message", "prompt"); // (Phase 3: "can-win" went)
    await tool(page, "hint-button");
    await expect(page.locator("#hint")).not.toHaveAttribute("data-hint", "", { timeout: 20_000 });
    await expect(page.locator("#hint")).not.toHaveAttribute("data-hint", "none");
    await playMoves(page, DEAL6_LINE.slice(0, -1));
    await move(page, DEAL6_LINE.at(-1));
    await expect(page.locator("#status")).toHaveText(`You won. All 28 cards cleared in ${DEAL6_LINE.length} moves. Score for this deal: 13,900.`); // (Phase 2: with the score; Phase 5, agreed edit: the new scoring)
    await page.locator("#finished-stats").click();
    await expect(page.locator('#stats-rows [data-row="won"] dd')).toHaveText("1");
    await page.locator("#stats-licences-link").click();
    await expect(page.locator("h1")).toHaveText("Licences");
    await page.locator('a[href="vendor/fraunces@5.3.1/LICENSE"]').click();
    await expect(page.locator("body")).toContainText("SIL Open Font License");

    expect(site.hits.length).toBe(hitsOnline);
    expect(seen.outside).toEqual([]);
    expect(seen.violations).toEqual([]);
  } finally {
    await context.close();
    await site.stop();
  }
});
