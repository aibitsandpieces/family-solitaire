// Phase 3, criterion 7: a player on Version 2 (the release merged at 8de7475, taken from git) gets
// Version 3 the agreed way: "Version 3 is ready." and "Use it now" on the start screen. Everything saved
// is kept exactly (the game in progress, the statistics, the score store with its XP and counted games,
// and prefs saved with the old switch off). The game goes on in Version 3 with its score, Undo 5 and the
// panel, then Version 3 plays with no internet: the deal is won offline and its score is added once.
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Game } from "../../public/js/rules.js";
import { pathToFileURL } from "node:url";
import { DEAL6_LINE, GAME_KEY, PREFS_KEY, SCORE_KEY, STATS_KEY, openWith, playMoves, record, table } from "./helpers.mjs";
import { ownServer, storageSnapshot, workerInCharge } from "./offline-helpers.mjs";

const VERSION_2 = "8de7475"; // Phase 2 merged into main: Version 2, 15 December 2026
const VERSION_3 = "4faf33e"; // Phase 3 merged into main: Version 3 (since Phase 4 this test serves it as the new version)
// (Phase 5, agreed edit: the score steps come from the new version's own score.js, as it scored then;
// the current scoring changed in Version 5)
let STEPS;

let root;
let versionTwo;
let versionThree;
test.beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "family-solitaire-v2-"));
  const repo = new URL("../../", import.meta.url).pathname;
  for (const [commit, name] of [[VERSION_2, "v2"], [VERSION_3, "v3"]]) {
    const tar = join(root, `${name}.tar`);
    execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, `--prefix=${name}/`, commit, "public"], { cwd: repo });
    execFileSync("tar", ["-xf", tar, "-C", root]);
  }
  versionTwo = join(root, "v2", "public");
  versionThree = join(root, "v3", "public");
  STEPS = (await import(pathToFileURL(join(versionThree, "js", "score.js")).href)).scoreSteps(Game.fromDeal(6).layout, DEAL6_LINE);
});
test.afterAll(() => rmSync(root, { recursive: true, force: true }));

const OLD_STATS = { version: 1, free: { played: 2, won: 1, lost: 1, fewestMoves: 50, wonClean: 0 }, lastCounted: "aaaaaaab" };
const OLD_SCORES = { version: 1, xp: 600, free: { bestScore: 500, scoreTotal: 600, scored: 2 }, counted: ["aaaaaaaa", "aaaaaaab"] };
const OLD_PREFS = { version: 1, winnableOnly: false, nextIndex: 4 }; // saved with Version 2's switch off

test("C7 update (Phase 3): from Version 2 to Version 3 through \"Use it now\"; the game, the statistics, XP and prefs are kept; the game goes on with Undo 5 and the panel; Version 3 then plays offline", async ({ browser }) => {
  test.setTimeout(150_000);
  let dir = versionTwo;
  const site = await ownServer({ dir: () => dir });
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  try {
    const game = record(6, DEAL6_LINE.slice(0, 3), { version: 2, id: "0000bbbb", fromList: true });
    await openWith(page, { [STATS_KEY]: OLD_STATS, [SCORE_KEY]: OLD_SCORES, [PREFS_KEY]: OLD_PREFS, [GAME_KEY]: game }, site.url);
    await workerInCharge(page);
    await expect(page.locator("#version-line")).toBeHidden(); // Version 2 opens on the game in progress
    await expect(page.locator("#tools")).toHaveCount(1); // Version 2's own page: the tools bar
    await playMoves(page, [DEAL6_LINE[3]]);

    // Version 3 is put up; Version 2 finds it and offers it on its start screen only
    dir = versionThree; // (Phase 4: Version 3's own files, so this stays the update from 2 to 3)
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect(page.locator("#update-offer")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    await expect(page.locator("#update-offer")).toBeHidden();
    await page.locator("#back").click();
    await expect(page.locator("#update-offer-text")).toHaveText("Version 3 is ready.");
    const saved = await storageSnapshot(page);
    await page.locator("#update-use").click();

    // Version 3, on the start screen, with everything saved kept exactly
    await expect(page.locator("#version-line")).toHaveText("Version 3, 15 December 2026", { timeout: 30_000 });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    expect(await storageSnapshot(page)).toEqual(saved);
    await expect(page.locator("#winnable-only")).toHaveCount(0);
    await expect(page.locator("#xp-text")).toHaveText("600 XP");
    await page.locator("#play").click();
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await expect(table(page)).toHaveAttribute("data-moves", "4");
    await expect(page.locator("#score")).toHaveAttribute("data-score", String(STEPS[3]));
    await expect(page.locator("#undo-five")).toBeEnabled();
    await expect(page.locator("#tools")).toHaveCount(0);
    expect(await storageSnapshot(page)).toEqual(saved); // opening the game writes nothing

    // no internet: the deal is won in Version 3 and its score becomes XP once
    await workerInCharge(page);
    await context.setOffline(true);
    await site.stop();
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await playMoves(page, DEAL6_LINE.slice(4));
    await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
    await expect(page.locator("#score")).toHaveAttribute("data-score", "1010");
    await expect(page.locator("#xp-text")).toHaveText("1,610 XP");
    const after = await storageSnapshot(page);
    expect(JSON.parse(after[STATS_KEY])).toEqual({ version: 1, free: { played: 3, won: 2, lost: 1, fewestMoves: DEAL6_LINE.length, wonClean: 1 }, lastCounted: "0000bbbb" });
    expect(JSON.parse(after[SCORE_KEY])).toEqual({ version: 1, xp: 1610, free: { bestScore: 1010, scoreTotal: 1610, scored: 3 }, counted: ["aaaaaaaa", "aaaaaaab", "0000bbbb"] });
    expect(JSON.parse(after[GAME_KEY])).toMatchObject({ version: 2, id: "0000bbbb", result: "won", fromList: true });
    expect(JSON.parse(after[PREFS_KEY])).toEqual(OLD_PREFS); // prefs as they were found
    await page.reload();
    await expect(page.locator("#xp-text")).toHaveText("1,610 XP");
  } finally {
    await context.close();
    await site.stop().catch(() => null);
  }
});
