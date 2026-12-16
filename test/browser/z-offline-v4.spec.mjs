// Phase 5, item 6 (C10): a player on Version 4 (the release merged at 47d2bb2, taken from git) gets
// Version 5 the agreed way: "Version 5 is ready." and "Use it now" on the start screen. Everything saved
// is kept byte for byte (the game in progress, the statistics, the score store, prefs and the look), and
// each new key (the levels, the level game, the scores on the new scale, the style) is written only once
// it is used. The free game goes on in Version 5, then a level board is played with no internet, its
// files coming from the worker's cache.
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Game } from "../../public/js/rules.js";
import { dealPosition, solve } from "../../public/js/solver.js";
import { BACKS, backFile, boardDeal } from "../../public/js/levels.js";
import { DEAL6_LINE, GAME_KEY, PREFS_KEY, SCORE_KEY, STATS_KEY, openWith, playMoves, record, table } from "./helpers.mjs";
import { ownServer, storageSnapshot, workerInCharge } from "./offline-helpers.mjs";

const VERSION_4 = "47d2bb2"; // Phase 4 merged into main: Version 4, 15 December 2026
const LOOK_KEY = "family-solitaire:look";
const NEW_KEYS = ["family-solitaire:levels", "family-solitaire:level-game", "family-solitaire:scoring", "family-solitaire:style"];
const WEDNESDAY = "2027-01-06T12:00:00Z"; // week 3
const VERSION_5 = "f9665b8"; // Phase 5 merged into main: Version 5 (since Phase 6 this test serves it as the new version)
// (Phase 6, agreed edit Q24: Version 5's own files, so this stays the update from 4 to 5; its score steps,
// scores, release and version line come from its own code)
let STEPS;
let scoreOf;
let RELEASE;
let versionLine;
let versionFive;

let root;
let versionFour;
test.beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "family-solitaire-v4-"));
  const repo = new URL("../../", import.meta.url).pathname;
  for (const [commit, name] of [[VERSION_4, "v4"], [VERSION_5, "v5"]]) {
    const tar = join(root, `${name}.tar`);
    execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, `--prefix=${name}/`, commit, "public"], { cwd: repo });
    execFileSync("tar", ["-xf", tar, "-C", root]);
  }
  versionFour = join(root, "v4", "public");
  versionFive = join(root, "v5", "public");
  const own = (file) => import(pathToFileURL(join(versionFive, "js", file)).href);
  const score = await own("score.js");
  STEPS = score.scoreSteps(Game.fromDeal(6).layout, DEAL6_LINE);
  scoreOf = score.scoreOf;
  RELEASE = (await own("version.js")).RELEASE;
  versionLine = (await own("version-line.js")).versionLine;
});
test.afterAll(() => rmSync(root, { recursive: true, force: true }));

const OLD_STATS = { version: 1, free: { played: 2, won: 1, lost: 1, fewestMoves: 50, wonClean: 0 }, lastCounted: "aaaaaaab" };
const OLD_SCORES = { version: 1, xp: 600, free: { bestScore: 500, scoreTotal: 600, scored: 2 }, counted: ["aaaaaaaa", "aaaaaaab"] };
const OLD_PREFS = { version: 1, winnableOnly: true, nextIndex: 4 };
const OLD_LOOK = { version: 1, layout: "compact", deck: "traditional" };

test("C10 update (Phase 5): from Version 4 to Version 5 through \"Use it now\"; everything saved kept byte for byte; each new key only once it is used; then a level board is played and won offline", async ({ browser }) => {
  test.setTimeout(150_000);
  let dir = versionFour;
  const site = await ownServer({ dir: () => dir });
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(WEDNESDAY));
  try {
    const game = record(6, DEAL6_LINE.slice(0, 3), { version: 2, id: "0000dddd", fromList: true });
    await openWith(page, { [STATS_KEY]: OLD_STATS, [SCORE_KEY]: OLD_SCORES, [PREFS_KEY]: OLD_PREFS, [LOOK_KEY]: OLD_LOOK, [GAME_KEY]: game }, site.url);
    await workerInCharge(page);
    await expect(page.locator("#open-levels")).toHaveCount(0); // Version 4's own page
    await playMoves(page, [DEAL6_LINE[3]]);

    // Version 5 is put up; Version 4 finds it and offers it on its start screen only
    dir = versionFive;
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect(page.locator("#update-offer")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    await expect(page.locator("#update-offer")).toBeHidden();
    await page.locator("#back").click();
    expect(RELEASE.number).toBe(5);
    await expect(page.locator("#update-offer-text")).toHaveText("Version 5 is ready.");
    const saved = await storageSnapshot(page);
    expect(Object.keys(saved).sort()).toEqual([GAME_KEY, LOOK_KEY, PREFS_KEY, SCORE_KEY, STATS_KEY].sort());
    await page.locator("#update-use").click();

    // Version 5, on the start screen, with everything saved kept exactly and no new key
    await expect(page.locator("#version-line")).toHaveText(versionLine(RELEASE), { timeout: 30_000 });
    await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
    expect(await storageSnapshot(page)).toEqual(saved);
    await expect(page.locator("#xp-text")).toHaveText("600 XP");
    await page.locator("#play").click();
    await expect(page.locator("body")).toHaveAttribute("data-layout", "compact");
    await expect(table(page)).toHaveAttribute("data-moves", "4");
    await expect(page.locator("#score")).toHaveAttribute("data-score", String(STEPS[3]));
    expect(await storageSnapshot(page)).toEqual(saved);
    // the Levels screen and Settings, only looked at, write nothing
    await page.locator("#back").click();
    await page.locator("#open-levels").click();
    await expect(page.locator(".level-row")).toHaveCount(4);
    await page.locator("#back").click();
    await page.locator("#open-settings").click();
    expect(await storageSnapshot(page)).toEqual(saved);
    await page.locator("#back").click();
    // a level board is used: only then its key is written
    await page.locator("#open-levels").click();
    await page.locator('.level-row[data-level="1"] .board-button[data-board="1"]').click();
    await expect(table(page)).toHaveAttribute("data-deal", String(boardDeal(3, 1, 1)));
    const playing = await storageSnapshot(page);
    expect(Object.keys(playing).sort()).toEqual([...Object.keys(saved), "family-solitaire:level-game"].sort());
    expect({ ...playing, "family-solitaire:level-game": undefined }).toEqual({ ...saved, "family-solitaire:level-game": undefined });

    // no internet: the board opens again from the worker's cache and is won
    await workerInCharge(page);
    await context.setOffline(true);
    await site.stop();
    await page.reload();
    await expect(page.locator("#version-line")).toHaveCount(1);
    await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
    await expect(page.locator("body")).toHaveAttribute("data-kind", "level");
    // the 16 card backs are in the cache too, for when one is chosen
    const backs = await page.evaluate(async (files) => Promise.all(files.map(async (f) => {
      const r = await fetch(f);
      return [r.status, r.headers.get("content-type")];
    })), BACKS.slice(1).map(backFile));
    expect(backs).toEqual(Array(16).fill([200, "image/svg+xml"]));
    const line = solve(dealPosition(boardDeal(3, 1, 1))).line;
    await playMoves(page, line);
    await expect(table(page)).toHaveAttribute("data-state", "won");
    const s = scoreOf(Game.fromDeal(boardDeal(3, 1, 1), line));
    const after = await storageSnapshot(page);
    expect(Object.keys(after).sort()).toEqual([...Object.keys(saved), "family-solitaire:level-game", "family-solitaire:levels", "family-solitaire:scoring"].sort());
    expect(JSON.parse(after[SCORE_KEY])).toEqual({ ...OLD_SCORES, xp: 600 + s, counted: [...OLD_SCORES.counted, JSON.parse(after["family-solitaire:level-game"]).id] });
    expect(JSON.parse(after["family-solitaire:levels"])).toMatchObject({ version: 1, week: 3, boards: [true, ...Array(11).fill(false)] });
    expect(JSON.parse(after["family-solitaire:scoring"])).toMatchObject({ version: 1, best: s, scored: 1 });
    for (const key of [GAME_KEY, STATS_KEY, PREFS_KEY, LOOK_KEY]) expect(after[key], key).toBe(saved[key]);
    expect(Object.keys(after)).not.toContain(NEW_KEYS[3]); // no style key: nothing was chosen
    await page.reload();
    await expect(page.locator("#xp-text")).toHaveText(`${(600 + s).toLocaleString("en-GB")} XP`);
  } finally {
    await context.close();
    await site.stop().catch(() => null);
  }
});
