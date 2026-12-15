// Phase 4, item 6: a player on Version 3 (the release merged at 4faf33e, taken from git) gets Version 4
// the agreed way: "Version 4 is ready." and "Use it now" on the start screen. Everything saved is kept
// exactly (the game in progress, the statistics, the score store with its XP and counted games, and
// prefs), and the look key is created only when the player chooses in Settings. The game goes on in
// Version 4 (no info line, the icons), then Version 4 plays with no internet in the look chosen, the
// court pictures of both decks coming from its cache; the deal is won offline and its score added once.
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Game } from "../../public/js/rules.js";
import { pathToFileURL } from "node:url";
import { DEAL6_LINE, GAME_KEY, PREFS_KEY, SCORE_KEY, STATS_KEY, openWith, playMoves, record, table } from "./helpers.mjs";
import { ownServer, storageSnapshot, workerInCharge } from "./offline-helpers.mjs";

const VERSION_3 = "4faf33e"; // Phase 3 merged into main: Version 3, 15 December 2026
const LOOK_KEY = "family-solitaire:look";
const VERSION_4 = "47d2bb2"; // Phase 4 merged into main: Version 4 (since Phase 5 this test serves it as the new version)
// (Phase 5, agreed edit (a): Version 4's own files, so this stays the update from 3 to 4; its score steps,
// release and version line come from its own code)
let STEPS;
let RELEASE;
let versionLine;
let versionFour;

let root;
let versionThree;
test.beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "family-solitaire-v3-"));
  const repo = new URL("../../", import.meta.url).pathname;
  for (const [commit, name] of [[VERSION_3, "v3"], [VERSION_4, "v4"]]) {
    const tar = join(root, `${name}.tar`);
    execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, `--prefix=${name}/`, commit, "public"], { cwd: repo });
    execFileSync("tar", ["-xf", tar, "-C", root]);
  }
  versionThree = join(root, "v3", "public");
  versionFour = join(root, "v4", "public");
  const own = (file) => import(pathToFileURL(join(versionFour, "js", file)).href);
  STEPS = (await own("score.js")).scoreSteps(Game.fromDeal(6).layout, DEAL6_LINE);
  RELEASE = (await own("version.js")).RELEASE;
  versionLine = (await own("version-line.js")).versionLine;
});
test.afterAll(() => rmSync(root, { recursive: true, force: true }));

const OLD_STATS = { version: 1, free: { played: 2, won: 1, lost: 1, fewestMoves: 50, wonClean: 0 }, lastCounted: "aaaaaaab" };
const OLD_SCORES = { version: 1, xp: 600, free: { bestScore: 500, scoreTotal: 600, scored: 2 }, counted: ["aaaaaaaa", "aaaaaaab"] };
const OLD_PREFS = { version: 1, winnableOnly: true, nextIndex: 4 };

test("C7 update (Phase 4): from Version 3 to Version 4 through \"Use it now\"; the game, the statistics, XP and prefs are kept; the look key only once the player chooses; Version 4 then plays offline in the look chosen", async ({ browser }) => {
  test.setTimeout(150_000);
  let dir = versionThree;
  const site = await ownServer({ dir: () => dir });
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  try {
    const game = record(6, DEAL6_LINE.slice(0, 3), { version: 2, id: "0000cccc", fromList: true });
    await openWith(page, { [STATS_KEY]: OLD_STATS, [SCORE_KEY]: OLD_SCORES, [PREFS_KEY]: OLD_PREFS, [GAME_KEY]: game }, site.url);
    await workerInCharge(page);
    await expect(page.locator("#game-info")).toHaveCount(1); // Version 3's own page: the info line
    await expect(page.locator("#open-settings")).toHaveCount(0);
    await playMoves(page, [DEAL6_LINE[3]]);

    // Version 4 is put up; Version 3 finds it and offers it on its start screen only
    dir = versionFour; // (Phase 5, agreed edit (a))
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect(page.locator("#update-offer")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    await expect(page.locator("#update-offer")).toBeHidden();
    await page.locator("#back").click();
    expect(RELEASE.number).toBe(4);
    await expect(page.locator("#update-offer-text")).toHaveText("Version 4 is ready.");
    const saved = await storageSnapshot(page);
    expect(Object.keys(saved).sort()).toEqual([GAME_KEY, PREFS_KEY, SCORE_KEY, STATS_KEY].sort());
    await page.locator("#update-use").click();

    // Version 4, on the start screen, with everything saved kept exactly and no look key
    await expect(page.locator("#version-line")).toHaveText(versionLine(RELEASE), { timeout: 30_000 });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    expect(await storageSnapshot(page)).toEqual(saved);
    await expect(page.locator("#xp-text")).toHaveText("600 XP");
    await page.locator("#play").click();
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await expect(page.locator("body")).toHaveAttribute("data-layout", "classic");
    await expect(table(page)).toHaveAttribute("data-moves", "4");
    await expect(page.locator("#score")).toHaveAttribute("data-score", String(STEPS[3]));
    await expect(page.locator("#game-info")).toHaveCount(0);
    expect(await page.locator("#actions button:visible").evaluateAll((list) => list.map((b) => [b.textContent, b.querySelector("svg.icon")?.dataset.icon]))).toEqual([["New game", "newGame"], ["Hint", "hint"], ["Undo 5", "undoFive"], ["Undo", "undo"]]);
    expect(await storageSnapshot(page)).toEqual(saved); // opening the game writes nothing, no look key

    // the player chooses Compact and Traditional in Settings: only then is the look key written
    await page.locator("#back").click();
    await page.locator("#open-settings").click();
    expect(await storageSnapshot(page)).toEqual(saved);
    await page.locator("label.choice", { hasText: "Compact" }).click();
    await page.locator("label.choice", { hasText: "Traditional" }).click();
    const chosen = await storageSnapshot(page);
    expect(JSON.parse(chosen[LOOK_KEY])).toEqual({ version: 1, layout: "compact", deck: "traditional" });
    expect({ ...chosen, [LOOK_KEY]: undefined }).toEqual({ ...saved, [LOOK_KEY]: undefined });

    // no internet: the deal goes on in the look chosen, every court picture of both decks from the cache
    await workerInCharge(page);
    await context.setOffline(true);
    await site.stop();
    await page.reload();
    await expect(page.locator("#version-line")).toHaveText(versionLine(RELEASE));
    const courts = ["jc", "jd", "jh", "js", "qc", "qd", "qh", "qs", "kc", "kd", "kh", "ks"];
    const offline = await page.evaluate(async (files) => Promise.all(files.map(async (f) => {
      const r = await fetch(f);
      return [r.status, r.headers.get("content-type")];
    })), ["cardmeister@0ce99ba", "vector-playing-cards@861b338"].flatMap((d) => courts.map((c) => `vendor/${d}/${c}.svg`)));
    expect(offline).toEqual(Array(24).fill([200, "image/svg+xml"]));
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game"); // the game in progress opens
    await expect(page.locator("body")).toHaveAttribute("data-layout", "compact");
    expect(await page.locator("#table image.picture, #waste image.picture").evaluateAll((list) => list.map((i) => i.getAttribute("href").split("/")[1]))).toContain("vector-playing-cards@861b338");
    await playMoves(page, DEAL6_LINE.slice(4));
    await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
    await expect(page.locator("#score")).toHaveAttribute("data-score", "1010");
    await expect(page.locator("#xp-text")).toHaveText("1,610 XP");
    const after = await storageSnapshot(page);
    expect(JSON.parse(after[STATS_KEY])).toEqual({ version: 1, free: { played: 3, won: 2, lost: 1, fewestMoves: DEAL6_LINE.length, wonClean: 1 }, lastCounted: "0000cccc" });
    expect(JSON.parse(after[SCORE_KEY])).toEqual({ version: 1, xp: 1610, free: { bestScore: 1010, scoreTotal: 1610, scored: 3 }, counted: ["aaaaaaaa", "aaaaaaab", "0000cccc"] });
    expect(JSON.parse(after[GAME_KEY])).toMatchObject({ version: 2, id: "0000cccc", result: "won", fromList: true });
    expect(JSON.parse(after[PREFS_KEY])).toEqual(OLD_PREFS);
    expect(JSON.parse(after[LOOK_KEY])).toEqual({ version: 1, layout: "compact", deck: "traditional" });
    await page.reload();
    await expect(page.locator("#xp-text")).toHaveText("1,610 XP");
  } finally {
    await context.close();
    await site.stop().catch(() => null);
  }
});
