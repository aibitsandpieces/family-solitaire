// Phase 2, criterion 7: a player on Version 1 (the release merged at 89f94bb, taken from git) gets
// Version 2 the agreed way: "Version 2 is ready." and "Use it now" on the start screen. The game in
// progress goes on in the new look with its score worked out from its moves, the old statistics are
// kept with XP 0, and Version 2 then works with no internet: the rest of the game is won offline and
// its score is added to the XP once.
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Game } from "../../public/js/rules.js";
import { pathToFileURL } from "node:url";
import { DEAL6_LINE, GAME_KEY, SCORE_KEY, STATS_KEY, openWith, playMoves, table } from "./helpers.mjs";
import { ownServer, storageSnapshot, workerInCharge } from "./offline-helpers.mjs";

const VERSION_1 = "89f94bb"; // Phase 1 merged into main: Version 1, 14 December 2026
// (Phase 5, agreed edit: the score steps come from the new version's own score.js, as it scored then;
// the current scoring changed in Version 5)
let STEPS;

const VERSION_2 = "8de7475"; // Phase 2 merged into main: Version 2 (since Phase 3 this test serves it as the new version)

let root;
let versionOne;
let versionTwo;
test.beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "family-solitaire-v1-"));
  const repo = new URL("../../", import.meta.url).pathname;
  for (const [commit, name] of [[VERSION_1, "v1"], [VERSION_2, "v2"]]) {
    const tar = join(root, `${name}.tar`);
    execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, `--prefix=${name}/`, commit, "public"], { cwd: repo });
    execFileSync("tar", ["-xf", tar, "-C", root]);
  }
  versionOne = join(root, "v1", "public");
  versionTwo = join(root, "v2", "public");
  STEPS = (await import(pathToFileURL(join(versionTwo, "js", "score.js")).href)).scoreSteps(Game.fromDeal(6).layout, DEAL6_LINE);
});
test.afterAll(() => rmSync(root, { recursive: true, force: true }));

const OLD_STATS = { version: 1, free: { played: 2, won: 1, lost: 1, fewestMoves: 50, wonClean: 0 }, lastCounted: "aaaaaaaa" };

test("C7 update (Phase 2): from Version 1 to Version 2 through \"Use it now\"; the game in progress goes on with its score, the old statistics keep their numbers with XP 0, and Version 2 then plays offline", async ({ browser }) => {
  test.setTimeout(150_000);
  let dir = versionOne;
  const site = await ownServer({ dir: () => dir });
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  try {
    await openWith(page, { [STATS_KEY]: OLD_STATS }, site.url);
    await workerInCharge(page);
    await expect(page.locator("#version-line")).toHaveText("Version 1, 14 December 2026");
    await page.locator("#play").click();
    await playMoves(page, DEAL6_LINE.slice(0, 3));
    const savedGame = JSON.parse((await storageSnapshot(page))[GAME_KEY]);
    expect(savedGame.version).toBe(2);

    // Version 2 is put up; Version 1 finds it and offers it on its start screen only
    dir = versionTwo; // (Phase 3: Version 2's own files, so this stays the update from 1 to 2)
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect(page.locator("#update-offer")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    await expect(page.locator("#update-offer")).toBeHidden();
    await page.locator("#back").click();
    await expect(page.locator("#update-offer-text")).toHaveText("Version 2 is ready.");
    const saved = await storageSnapshot(page);
    await page.locator("#update-use").click();

    // the new version, on the start screen, with everything saved kept as it was
    await expect(page.locator("#version-line")).toHaveText("Version 2, 15 December 2026", { timeout: 30_000 });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    expect(await storageSnapshot(page)).toEqual(saved);
    await expect(page.locator("#xp-text")).toHaveText("0 XP");
    await page.locator("#play").click();
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await expect(table(page)).toHaveAttribute("data-moves", "3");
    await expect(page.locator("#score")).toHaveAttribute("data-score", String(STEPS[2]));
    await expect(page.locator("#tools")).toHaveAttribute("data-open", "false");

    // no internet: the rest of the deal is won in Version 2, and its score becomes XP once
    await workerInCharge(page);
    await context.setOffline(true);
    await site.stop();
    await page.reload();
    await expect(page.locator("#version-line")).toHaveText("Version 2, 15 December 2026");
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await playMoves(page, DEAL6_LINE.slice(3));
    await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
    await expect(page.locator("#score")).toHaveAttribute("data-score", "1010");
    await expect(page.locator("#xp-text")).toHaveText("1,010 XP");
    // the statistics keep Version 1's shape; XP and the scores are in their own store (fix round 5)
    const after = await storageSnapshot(page);
    const stats = JSON.parse(after[STATS_KEY]);
    expect(stats).toEqual({ version: 1, free: { played: 3, won: 2, lost: 1, fewestMoves: DEAL6_LINE.length, wonClean: 1 }, lastCounted: savedGame.id });
    expect(JSON.parse(after[SCORE_KEY])).toEqual({ version: 1, xp: 1010, free: { bestScore: 1010, scoreTotal: 1010, scored: 1 }, counted: [savedGame.id] });
    expect(JSON.parse(after[GAME_KEY]).version).toBe(2);
    await page.reload();
    await expect(page.locator("#xp-text")).toHaveText("1,010 XP");
  } finally {
    await context.close();
    await site.stop().catch(() => null);
  }
});
