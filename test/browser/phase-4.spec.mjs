// Phase 4 (Version 4): the Compact layout's agreed numbers, Classic exactly as Version 3 (measured
// against Version 3's own files, taken from git), the court pictures of both decks, the Settings screen
// and its store, no info line, the icons on the buttons, the Statistics rows for this deal, and the
// policy with both decks.
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Game } from "../../public/js/rules.js";
import { DEAL6_LINE, GAME_KEY, openWith, playMoves, record, savedGame, settled, startFresh, table, tool } from "./helpers.mjs";
import { ownServer } from "./offline-helpers.mjs";

const LOOK_KEY = "family-solitaire:look";
const withLook = (layout, deck, items = {}) => ({ ...items, [LOOK_KEY]: { version: 1, layout, deck } });
const savedLook = (page) => page.evaluate((k) => localStorage.getItem(k), LOOK_KEY);
const FOLDERS = { modern: "vendor/cardmeister@0ce99ba", traditional: "vendor/vector-playing-cards@861b338" };
const INTER_CAP_HEIGHT = 1490 / 2048;

const boxes = (page) => page.evaluate(() => {
  const r = (el) => {
    const b = el.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height, top: b.top, bottom: b.bottom, left: b.left, right: b.right };
  };
  const out = { table: r(document.getElementById("table")), stock: r(document.getElementById("stock")), waste: r(document.getElementById("waste")), band: r(document.querySelector(".band")), panel: r(document.getElementById("panel")), line: r(document.querySelector(".subline")) };
  for (const s of document.querySelectorAll("#table .slot")) out[`slot${s.dataset.slot}`] = r(s);
  return out;
});
const placeOnly = (b) => Object.fromEntries(Object.entries(b).filter(([k]) => k === "table" || k === "stock" || k === "waste" || k === "band" || k.startsWith("slot")));

// ---- The Compact layout: the numbers agreed at the clarify gate ----

const TALL = [[412, 915], [390, 844], [360, 740], [360, 640]];
const SHORT = [[360, 500], [320, 568], [412, 430], [360, 450], [412, 400], [360, 356]];
const SIDEWAYS = [[915, 412], [800, 360], [640, 360], [1280, 300]];

test("C3 compact (Phase 4): the box's middle at 62 per cent of the screen's height, 12 px under the peaks, centred, the waste on its left and the fanned stock on its right; the cards Classic's size", async ({ page }) => {
  for (const [width, height] of TALL) {
    await page.setViewportSize({ width, height });
    await openWith(page, { [GAME_KEY]: record(6, []) });
    const classic = await boxes(page);
    await openWith(page, withLook("compact", "modern", { [GAME_KEY]: record(6, []) }));
    await expect(page.locator("body")).toHaveAttribute("data-layout", "compact");
    const b = await boxes(page);
    const where = `${width}x${height}`;
    const cw = b.waste.w;
    const step = Math.max(3, Math.round(cw * 0.1));
    expect(Math.abs((b.band.top + b.band.bottom) / 2 - 0.62 * height), `${where}: the box's middle`).toBeLessThanOrEqual(1);
    expect(b.band.top - b.table.bottom, `${where}: 12 px under the peaks`).toBe(12);
    expect(b.band.w, `${where}: the box's width`).toBe(2 * 12 + 2 * cw + Math.round(cw * 0.4) + 22 * step);
    expect(Math.abs((b.band.left + b.band.right) / 2 - width / 2), `${where}: centred`).toBeLessThanOrEqual(0.5);
    expect(b.waste.left - b.band.left, `${where}: the waste at the box's left`).toBe(12);
    expect(b.stock.left - b.waste.right, `${where}: the stock after 0.4 card widths`).toBe(Math.round(cw * 0.4));
    expect(b.band.right - b.stock.right, `${where}: the stock's fan at the box's right`).toBe(12);
    expect(b.waste.top - b.band.top, `${where}: the piles in the box`).toBe(8);
    // the same card sizes as Classic, the peaks higher
    expect([b.slot18.w, b.slot18.h, b.stock.w, b.waste.h]).toEqual([classic.slot18.w, classic.slot18.h, classic.stock.w, classic.waste.h]);
    expect(b.table.top, `${where}: the peaks higher than Classic's`).toBeLessThan(classic.table.top);
    expect(b.band.bottom, `${where}: above the panel`).toBeLessThanOrEqual(b.panel.top);
    if (width === 412) {
      // the numbers given at the clarify gate (the box 531 to 604, the peaks 372 to 519), to a pixel
      expect(Math.abs(b.band.top - 531)).toBeLessThanOrEqual(1);
      expect(Math.abs(b.band.bottom - 604)).toBeLessThanOrEqual(1);
      expect(Math.abs(b.table.top - 372)).toBeLessThanOrEqual(1);
      expect(Math.abs(b.table.bottom - 519)).toBeLessThanOrEqual(1);
    }
  }
});

test("C3 compact (Phase 4): on short phones the box goes as near 62 per cent as the limits allow, never into the panel or above the line; sideways it is Classic's layout", async ({ page }) => {
  for (const [width, height] of SHORT) {
    await page.setViewportSize({ width, height });
    await openWith(page, withLook("compact", "traditional", { [GAME_KEY]: record(6, []) }));
    const b = await boxes(page);
    const where = `${width}x${height}`;
    expect(b.band.bottom, `${where}: above the panel`).toBeLessThanOrEqual(b.panel.top + 0.5);
    expect(b.table.top, `${where}: under the line`).toBeGreaterThanOrEqual(b.line.bottom - 0.5);
    const middle = (b.band.top + b.band.bottom) / 2;
    const atMark = Math.abs(middle - 0.62 * height) <= 1;
    const atTop = b.table.top - b.line.bottom <= 0.5;
    const atPanel = b.panel.top - b.band.bottom <= 1.5;
    expect(atMark || (middle < 0.62 * height && atPanel) || (middle > 0.62 * height && atTop), `${where}: as near 62 per cent as allowed (${middle})`).toBe(true);
    if (width >= 360) {
      // (a 320 px wide phone gets smaller cards, as in Classic: ten cards need the width)
      expect(b.slot18.w).toBeGreaterThanOrEqual(32);
      expect(b.slot18.h).toBeGreaterThanOrEqual(48);
    }
  }
  for (const [width, height] of SIDEWAYS) {
    await page.setViewportSize({ width, height });
    await openWith(page, { [GAME_KEY]: record(6, []) });
    const classic = placeOnly(await boxes(page));
    await openWith(page, withLook("compact", "modern", { [GAME_KEY]: record(6, []) }));
    expect(placeOnly(await boxes(page)), `${width}x${height}`).toEqual(classic);
  }
});

// ---- Classic is exactly Version 3's layout ----

const VERSION_3 = "4faf33ec34fde956bf1414973432a37df61f8d4c";
let v3root;
let v3dir;
test.beforeAll(() => {
  v3root = mkdtempSync(join(tmpdir(), "family-solitaire-v3-"));
  const repo = new URL("../../", import.meta.url).pathname;
  const tar = join(v3root, "v3.tar");
  execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, VERSION_3, "public"], { cwd: repo });
  execFileSync("tar", ["-xf", tar, "-C", v3root]);
  v3dir = join(v3root, "public");
});
test.afterAll(() => rmSync(v3root, { recursive: true, force: true }));

test("C3 classic (Phase 4): every card place, the table, the band and the piles are exactly Version 3's, at every agreed size (Version 3's own files, from git)", async ({ page }) => {
  test.setTimeout(120_000);
  const site = await ownServer({ dir: () => v3dir });
  try {
    const game = record(6, DEAL6_LINE.slice(0, 5));
    for (const [width, height] of [...TALL, ...SHORT, ...SIDEWAYS, [1280, 800]]) {
      await page.setViewportSize({ width, height });
      await openWith(page, { [GAME_KEY]: game }, site.url);
      await expect(page.locator("#undo-five")).toHaveText("Undo 5");
      await expect(page.locator("#game-info")).toHaveCount(1); // Version 3's own page
      const old = placeOnly(await boxes(page));
      await openWith(page, { [GAME_KEY]: game });
      await expect(page.locator("#game-info")).toHaveCount(0); // Version 4
      expect(placeOnly(await boxes(page)), `${width}x${height}`).toEqual(old);
    }
  } finally {
    await site.stop();
  }
});

// ---- The court pictures ----

// For each court, a deal whose first open card is that court (the waste shows it at the start).
function courtDeals() {
  const found = {};
  for (let n = 1; Object.keys(found).length < 12; n += 1) {
    const card = Game.fromDeal(n).wasteCard;
    if (card % 13 >= 10 && !(card in found)) found[card] = n;
  }
  return found;
}

test("C1 courts (Phase 4): each of the twelve courts shows its own picture from the deck chosen, the file is served as an SVG, the two decks differ, and the corner index keeps its minimum sizes at the smallest cards", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 360, height: 640 }); // the smallest cards, 32x48
  const served = new Map();
  page.on("response", (r) => {
    if (r.url().includes("/vendor/") && r.url().endsWith(".svg")) served.set(new URL(r.url()).pathname, [r.status(), r.headers()["content-type"]]);
  });
  const deals = courtDeals();
  expect(Object.keys(deals).length).toBe(12);
  for (const [card, deal] of Object.entries(deals)) {
    const pictures = {};
    for (const deck of ["modern", "traditional"]) {
      await openWith(page, withLook("classic", deck, { [GAME_KEY]: record(deal, []) }));
      const waste = page.locator("#waste");
      const code = await waste.getAttribute("data-card");
      expect(code).toBe(`${"A23456789TJQK"[card % 13]}${"CDHS"[Math.floor(card / 13)]}`);
      const href = await waste.locator("image.picture").getAttribute("href");
      expect(href, `${code} in ${deck}`).toBe(`${FOLDERS[deck]}/${code.toLowerCase()}.svg`);
      await expect.poll(() => served.get(`/${href}`)).toEqual([200, "image/svg+xml"]);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(100);
      pictures[deck] = await waste.screenshot();
      const index = await waste.evaluate((el, cap) => {
        const svg = el.querySelector("svg");
        const scale = svg.getBoundingClientRect().width / 100;
        const rank = el.querySelector("text.rank");
        const corner = el.querySelector(".corner-suit path").getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return { cap: Number(rank.getAttribute("font-size")) * scale * cap, corner: [corner.width, corner.height], w: box.width, inside: corner.right <= box.right - 1 + 0.01 };
      }, INTER_CAP_HEIGHT);
      expect(index.w).toBe(32);
      expect(index.cap, `${code} rank`).toBeGreaterThanOrEqual(12);
      expect(Math.min(...index.corner), `${code} corner suit`).toBeGreaterThanOrEqual(8);
      expect(index.inside).toBe(true);
    }
    expect(pictures.modern.equals(pictures.traditional), `the two decks draw ${card} differently`).toBe(false);
  }
  expect(served.size).toBe(24);
});

// ---- Settings ----

test("C2 settings (Phase 4): from the start screen only, with a back arrow; Classic and Modern until the player chooses; each choice is saved at once and kept on reload; the key is written only by a choice", async ({ page }) => {
  await openWith(page, {});
  await expect(page.locator("#open-settings")).toHaveText("Settings");
  await page.locator("#open-settings").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "settings");
  await expect(page.locator("#head-title")).toHaveText("Settings");
  await expect(page.locator("#back")).toBeVisible();
  await expect(page.locator("#layout-legend")).toHaveText("Table layout");
  await expect(page.locator("#deck-legend")).toHaveText("Cards");
  await expect(page.locator('input[name="layout"][value="classic"]')).toBeChecked();
  await expect(page.locator('input[name="deck"][value="modern"]')).toBeChecked();
  expect(await savedLook(page)).toBeNull();
  // each deck's choice shows its King, Queen and Jack of hearts
  for (const deck of ["modern", "traditional"]) {
    expect(await page.locator(`.deck-preview[data-deck="${deck}"] image.picture`).evaluateAll((list) => list.map((i) => i.getAttribute("href")))).toEqual(["kh", "qh", "jh"].map((c) => `${FOLDERS[deck]}/${c}.svg`));
  }
  await page.locator("label.choice", { hasText: "Compact" }).click();
  expect(JSON.parse(await savedLook(page))).toEqual({ version: 1, layout: "compact", deck: "modern" });
  await page.locator("label.choice", { hasText: "Traditional" }).click();
  expect(JSON.parse(await savedLook(page))).toEqual({ version: 1, layout: "compact", deck: "traditional" });
  // the keyboard: the choices are one radio group each
  await page.locator('input[name="layout"][value="compact"]').focus();
  await page.keyboard.press("ArrowUp");
  expect(JSON.parse(await savedLook(page))).toEqual({ version: 1, layout: "classic", deck: "traditional" });
  await page.keyboard.press("ArrowDown");
  expect(JSON.parse(await savedLook(page))).toEqual({ version: 1, layout: "compact", deck: "traditional" });
  await page.locator("#back").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "start");
  await page.reload();
  await page.locator("#open-settings").click();
  await expect(page.locator('input[name="layout"][value="compact"]')).toBeChecked();
  await expect(page.locator('input[name="deck"][value="traditional"]')).toBeChecked();
  await page.locator("#back").click();
  await page.locator("#play").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(page.locator("body")).toHaveAttribute("data-layout", "compact");
  for (const href of await page.locator("#table image.picture, #waste image.picture").evaluateAll((list) => list.map((i) => i.getAttribute("href")))) expect(href.startsWith(`${FOLDERS.traditional}/`)).toBe(true);
  // never on the game or finished screens
  await expect(page.locator("#open-settings")).toBeHidden();
  await expect(page.locator("#settings")).toBeHidden();
});

test("C2 settings (Phase 4): a missing, corrupt or unknown look gives Classic and Modern (a wrong one is removed)", async ({ page }) => {
  for (const bad of ["{oops", JSON.stringify({ version: 2, layout: "compact", deck: "traditional" }), JSON.stringify({ version: 1, layout: "compact", deck: "jumbo" }), JSON.stringify({ version: 1, layout: "compact", deck: "traditional", extra: 1 })]) {
    await openWith(page, { [LOOK_KEY]: bad, [GAME_KEY]: record(6, []) });
    await expect(page.locator("body")).toHaveAttribute("data-layout", "classic");
    await expect(page.locator("body")).toHaveAttribute("data-deck", "modern");
    expect(await savedLook(page), bad).toBeNull();
    for (const href of await page.locator("#table image.picture").evaluateAll((list) => list.map((i) => i.getAttribute("href")))) expect(href.startsWith(`${FOLDERS.modern}/`)).toBe(true);
  }
});

test("C2 settings (Phase 4): never changed mid-game: a look written elsewhere changes nothing on an open game; a game in progress shows the new look chosen in Settings when it is continued, with its moves kept", async ({ page }) => {
  await openWith(page, withLook("compact", "traditional", { [GAME_KEY]: record(6, DEAL6_LINE.slice(0, 2)) }));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  const before = placeOnly(await boxes(page));
  // another tab (or the installed app) saves a different look: this open game is not touched
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ version: 1, layout: "classic", deck: "modern" })), LOOK_KEY);
  await playMoves(page, DEAL6_LINE.slice(2, 4));
  await settled(page);
  await expect(page.locator("body")).toHaveAttribute("data-layout", "compact");
  expect(placeOnly(await boxes(page))).toEqual(before);
  // Settings: from the start screen only, with the game kept
  await page.locator("#back").click();
  await expect(page.locator("#play")).toHaveText("Continue");
  await page.locator("#open-settings").click();
  await expect(page.locator('input[name="layout"][value="compact"]')).toBeChecked(); // this page's own look
  await page.locator("label.choice", { hasText: "Classic" }).click();
  await page.locator("label.choice", { hasText: "Modern" }).click();
  await page.locator("#back").click();
  await page.locator("#play").click();
  await expect(page.locator("body")).toHaveAttribute("data-screen", "game");
  await expect(page.locator("body")).toHaveAttribute("data-layout", "classic");
  await expect(table(page)).toHaveAttribute("data-moves", "4");
  expect((await savedGame(page)).moves).toEqual(DEAL6_LINE.slice(0, 4));
  const band = await page.locator(".band").boundingBox();
  expect(band.width).toBe(412); // Classic's band, the whole width
  for (const href of await page.locator("#table image.picture, #waste image.picture").evaluateAll((list) => list.map((i) => i.getAttribute("href")))) expect(href.startsWith(`${FOLDERS.modern}/`)).toBe(true);
});

test("C2 settings (Phase 4): every choice is at least 44 by 44 and within the screen's width at every agreed size; on a short screen the list scrolls to the last choice", async ({ page }) => {
  for (const [width, height] of [...TALL, ...SHORT, ...SIDEWAYS, [1280, 800], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await openWith(page, {});
    await page.locator("#open-settings").click();
    const last = page.locator("label.choice").last();
    await last.scrollIntoViewIfNeeded();
    const choices = await page.locator("label.choice").evaluateAll((list) => list.map((l) => {
      const b = l.getBoundingClientRect();
      const input = l.querySelector("input").getBoundingClientRect();
      return { w: b.width, h: b.height, left: b.left, right: b.right, input: [input.width, input.height], words: l.querySelector(".choice-words").scrollWidth <= l.querySelector(".choice-words").clientWidth + 0.5 };
    }));
    expect(choices.length).toBe(4);
    for (const c of choices) {
      expect(c.w, `${width}x${height}`).toBeGreaterThanOrEqual(44);
      expect(c.h, `${width}x${height}`).toBeGreaterThanOrEqual(44);
      expect(c.input, `${width}x${height}: the radio covers its choice`).toEqual([c.w - 2, c.h - 2]);
      expect(c.left).toBeGreaterThanOrEqual(0);
      expect(c.right).toBeLessThanOrEqual(width);
      expect(c.words).toBe(true);
    }
    const lastBox = await last.boundingBox();
    expect(lastBox.y + lastBox.height, `${width}x${height}: the last choice can be reached`).toBeLessThanOrEqual(height + 0.5);
  }
});

// ---- No info line; the panel; the icons ----

test("C4 panel (Phase 4): no info line on the game screen; the panel is 121 px (105 under 530 px high, 90 when slim) and the message line still says the hint and the question", async ({ page }) => {
  for (const [width, height, panel] of [[412, 915, 121], [360, 640, 121], [360, 500, 105], [412, 430, 90]]) {
    await page.setViewportSize({ width, height });
    await openWith(page, { [GAME_KEY]: record(6, [DEAL6_LINE[0]]) });
    await expect(page.locator("#game-info")).toHaveCount(0);
    expect(await page.locator("#panel .info").count()).toBe(0);
    expect((await page.locator("#panel").boundingBox()).height, `${width}x${height}`).toBe(panel);
    expect(await page.locator("#panel").evaluate((p) => [...p.querySelectorAll("*")].filter((e) => !e.closest("button")).map((e) => e.id))).toEqual(["status", "actions"]);
  }
  await page.setViewportSize({ width: 412, height: 915 });
  await openWith(page, { [GAME_KEY]: record(6, [DEAL6_LINE[0]]) });
  await tool(page, "new-game");
  await expect(page.locator("#status")).toHaveText("Start a new game? This deal counts as lost.");
  await page.locator("#confirm-no").click();
  await tool(page, "hint-button");
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking", { timeout: 20_000 });
  await expect(page.locator("#announce")).toHaveText(/^(Play the .+\.|Turn the next card\.)$/);
});

const ROW_ICONS = [
  ["normal", [["new-game", "newGame", "New game"], ["hint-button", "hint", "Hint"], ["undo-five", "undoFive", "Undo 5"], ["undo", "undo", "Undo"]]],
  ["confirm-new-game", [["confirm-yes", "newGame", "New game"], ["confirm-no", "play", "Keep playing"]]],
  ["finished", [["finished-new-game", "newGame", "New game"], ["finished-stats", "stats", "Statistics"]]],
];

test("C5 icons (Phase 4): our own line icon above the words of every button, in the order New game, Hint, Undo 5, Undo; hidden from screen readers, the names and aria-labels unchanged; at least 44 by 44 at every agreed width", async ({ page }) => {
  for (const [width, height] of [[412, 915], [390, 844], [360, 740], [320, 568], [360, 500], [412, 430], [360, 356], [915, 412], [800, 360]]) {
    await page.setViewportSize({ width, height });
    for (const [row, buttons] of ROW_ICONS) {
      const moves = row === "finished" ? DEAL6_LINE : [DEAL6_LINE[0]];
      await openWith(page, { [GAME_KEY]: record(6, moves, row === "finished" ? { result: "won" } : {}) });
      if (row === "confirm-new-game") await tool(page, "new-game");
      await expect(page.locator("#actions")).toHaveAttribute("data-row", row);
      await settled(page);
      const found = await page.evaluate((ids) => ids.map((id) => {
        const b = document.getElementById(id);
        const icons = b.querySelectorAll("svg");
        const icon = icons[0];
        const words = b.querySelector(".action-words");
        const bb = b.getBoundingClientRect();
        const ib = icon.getBoundingClientRect();
        const wb = words.getBoundingClientRect();
        return {
          id,
          count: icons.length,
          icon: icon.dataset.icon,
          hidden: icon.getAttribute("aria-hidden"),
          paths: icon.querySelectorAll("path").length,
          stroke: getComputedStyle(icon).stroke === getComputedStyle(b).color && getComputedStyle(icon).fill === "none",
          words: b.textContent,
          label: b.getAttribute("aria-label"),
          above: ib.bottom <= wb.top + 0.5,
          inside: ib.left >= bb.left && ib.right <= bb.right && ib.top >= bb.top && wb.bottom <= bb.bottom + 0.5,
          oneLine: words.scrollWidth <= words.clientWidth + 0.5 && wb.height < 24,
          w: bb.width,
          h: bb.height,
          x: bb.x,
          y: bb.y,
        };
      }), buttons.map(([id]) => id));
      const where = `${width}x${height} ${row}`;
      // in reading order: left to right (sideways, the 2 by 2 grid: row by row)
      expect(found.map((f) => f.id), where).toEqual([...found].sort((a, b) => Math.round(a.y - b.y) || a.x - b.x).map((f) => f.id));
      for (const [i, [id, iconName, words]] of buttons.entries()) {
        const f = found[i];
        expect(f.count, `${where} ${id}`).toBe(1);
        expect(f.icon, `${where} ${id}`).toBe(iconName);
        expect(f.hidden).toBe("true");
        expect(f.paths).toBeGreaterThan(0);
        expect(f.stroke, `${where} ${id}: lines in the words' colour`).toBe(true);
        expect(f.words).toBe(words);
        expect(f.label).toBe(id === "undo-five" ? "Undo 5, the last 5 moves" : null);
        expect(f.above, `${where} ${id}: the icon above the words`).toBe(true);
        expect(f.inside, `${where} ${id}: inside the button`).toBe(true);
        expect(f.oneLine, `${where} ${id}: the words on one line`).toBe(true);
        expect(f.w, `${where} ${id}`).toBeGreaterThanOrEqual(44);
        expect(f.h, `${where} ${id}`).toBeGreaterThanOrEqual(44);
      }
    }
  }
  await page.setViewportSize({ width: 412, height: 915 });
  await openWith(page, { [GAME_KEY]: record(6, [DEAL6_LINE[0]]) });
  for (const name of ["New game", "Hint", "Undo 5, the last 5 moves", "Undo"]) await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
});

// ---- Statistics: this deal ----

test("C4 statistics (Phase 4): the numbers the info line showed are on Statistics under \"This deal\", for the deal saved now, in progress or finished", async ({ page }) => {
  await openWith(page, {});
  await page.locator("#open-stats").click();
  await expect(page.locator("#stats-deal-group")).toBeHidden();
  await expect(page.locator("#stats-deal-rows")).toBeHidden();
  await page.locator("#back").click();
  await startFresh(page);
  await playMoves(page, DEAL6_LINE.slice(0, 3));
  await tool(page, "undo");
  await tool(page, "hint-button");
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking", { timeout: 20_000 });
  await page.locator("#back").click();
  await page.locator("#open-stats").click();
  await expect(page.locator("#stats-deal-group")).toHaveText("This deal");
  const rows = () => page.locator("#stats-deal-rows .stats-row").evaluateAll((list) => list.map((r) => [r.dataset.row, r.querySelector("dt").textContent, r.querySelector("dd").textContent]));
  expect(await rows()).toEqual([["deal", "Deal", "6"], ["moves", "Moves", "2"], ["undos", "Undos", "1"], ["hints", "Hints", "1"]]);
  await expect(page.locator("#stats-deal-rows")).toHaveAttribute("data-deal", "6");
  // a finished deal keeps its numbers until the next deal
  await openWith(page, { [GAME_KEY]: record(6, DEAL6_LINE, { result: "won", undos: 3, hints: 2 }) });
  await page.locator("#finished-stats").click();
  expect(await rows()).toEqual([["deal", "Deal", "6"], ["moves", "Moves", String(DEAL6_LINE.length)], ["undos", "Undos", "3"], ["hints", "Hints", "2"]]);
  // the lifetime rows are unchanged, under them
  expect(await page.locator("#stats-rows .stats-row").evaluateAll((list) => list.map((r) => r.dataset.row))).toEqual(["played", "won", "lost", "percent", "fewest", "clean", "xp"]); // (Phase 5, agreed edit: best and average on the new scale moved to the Scores group)
});

// ---- The policy, with both decks ----

test("C8 security (Phase 4): Settings, both decks in a game and on the Licences page: no policy violation, no request to another site; the pictures and their licences served with the vendor headers", async ({ page, context, baseURL }) => {
  const outside = [];
  const violations = [];
  const errors = [];
  context.on("request", (r) => {
    if (new URL(r.url()).origin !== new URL(baseURL).origin) outside.push(r.url());
  });
  await context.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`)));
  page.on("console", (m) => m.text().startsWith("CSP:") && violations.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await openWith(page, {});
  await page.locator("#open-settings").click();
  await page.locator("label.choice", { hasText: "Compact" }).click();
  await page.locator("label.choice", { hasText: "Traditional" }).click();
  await page.locator("#back").click();
  await page.locator("#play").click();
  await playMoves(page, DEAL6_LINE.slice(0, 8));
  await settled(page);
  await page.locator("#back").click();
  await page.locator("#open-settings").click();
  await page.locator("label.choice", { hasText: "Modern" }).click();
  await page.locator("#back").click();
  await page.locator("#play").click();
  await settled(page);
  for (const [folder, file] of [["cardmeister@0ce99ba", "qh.svg"], ["vector-playing-cards@861b338", "ks.svg"]]) {
    const r = await page.request.get(`vendor/${folder}/${file}`);
    expect(r.headers()["content-type"]).toBe("image/svg+xml");
    expect(r.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(r.headers()["content-security-policy"]).toMatch(/^default-src 'self';/);
  }
  await page.goto("licences.html");
  await expect(page.locator("#licence-modern-deck")).toContainText("Adrian Kennard");
  await expect(page.locator("#licence-modern-deck")).toContainText("0ce99ba7d497ffdcd25d6c0c4133f1193ab4fb6b");
  await expect(page.locator("#licence-traditional-deck")).toContainText("Byron Knoll");
  await expect(page.locator("#licence-traditional-deck")).toContainText("861b338eb931d635c442b568071e3829e552f383");
  await page.locator('a[href="vendor/cardmeister@0ce99ba/LICENSE"]').click();
  await expect(page.locator("body")).toContainText("This is free and unencumbered software released into the public domain.");
  await page.goBack();
  await page.locator('a[href="vendor/vector-playing-cards@861b338/LICENSE"]').click();
  await expect(page.locator("body")).toContainText("Byron Knoll");
  await page.goBack();
  await page.locator('a[href="vendor/vector-playing-cards@861b338/SOURCE.txt"]').click();
  await expect(page.locator("body")).toContainText("861b338eb931d635c442b568071e3829e552f383");
  expect(violations).toEqual([]);
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});
