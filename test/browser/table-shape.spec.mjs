// Criterion 6: the table keeps its shape. At each screen size, the box of every card place (the 28
// peak slots, the stock and the waste), the table, the message card and the action row are identical
// to the pixel through every step of a scripted game: plays, an illegal tap's message, a hint, the More
// row, the confirms, a turn, undo and the finished screen. Nothing is off screen; every tap target is at
// least 44 by 44 px except the peak cards, whose target is the whole card (agreed 2026-12-14: at least
// 32 by 45 at 360 wide, never overlapping); the rank and suit stay readable (the minimum agreed at the
// clarify gate: the rank's capital height at least 12 px, the suit at least 13 by 13, "10" inside the
// card with 2 px each side).
import { test, expect } from "@playwright/test";
import { DEAL6_LINE, move, openWith, playMoves, table } from "./helpers.mjs";

export const SIZES = [
  { width: 412, height: 915 },
  { width: 390, height: 844 },
  { width: 360, height: 740 },
  { width: 360, height: 640 },
  { width: 1280, height: 800 },
  // after the Phase 1 fresh review: a phone turned sideways in a Chrome tab and a short window (the
  // table on the left, the rest on the right)
  { width: 915, height: 412 },
  { width: 800, height: 360 },
  // second fix round: a very short phone held upright (a split screen)
  { width: 360, height: 500 },
];
const INTER_CAP_HEIGHT = 1490 / 2048; // Inter's capital height as a share of the font size

const boxes = (page) => page.evaluate(() => {
  const r = (el) => {
    const b = el.getBoundingClientRect();
    return [b.x, b.y, b.width, b.height].join(",");
  };
  const out = { table: r(document.getElementById("table")), stock: r(document.getElementById("stock")), waste: r(document.getElementById("waste")) };
  for (const s of document.querySelectorAll("#table .slot")) out[`slot${s.dataset.slot}`] = r(s);
  out.panel = r(document.querySelector("#play-area .panel"));
  out.actions = r(document.getElementById("actions"));
  return out;
});

// Every visible thing inside the screen; every visible tap target at least 44 by 44 (peak cards: their
// whole card, at least 32 by 45, never overlapping another tappable card).
async function checkScreen(page, size) {
  const found = await page.evaluate(() => {
    const visible = (el) => {
      const s = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && b.height > 0 && !el.closest("[hidden]");
    };
    const items = [...document.querySelectorAll("main *")].filter((el) => visible(el) && !el.closest("svg"));
    const outside = items.filter((el) => {
      const b = el.getBoundingClientRect();
      return b.left < -0.5 || b.top < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5;
    }).map((el) => el.id || el.className);
    const targets = [...document.querySelectorAll("button, a, input, label")].filter(visible).map((el) => {
      const b = el.getBoundingClientRect();
      return { id: el.id || el.className, slot: el.classList.contains("slot"), enabled: !el.disabled, x: b.x, y: b.y, w: b.width, h: b.height };
    });
    const head = document.querySelector(".head");
    const hb = head.getBoundingClientRect();
    const headOverflow = head.scrollHeight > head.clientHeight + 0.5
      || [...head.querySelectorAll("*")].filter(visible).some((el) => {
        const b = el.getBoundingClientRect();
        return b.top < hb.top - 0.5 || b.bottom > hb.bottom + 0.5;
      });
    const parts = [".head", "#table", ".piles", "#play-area .panel", "#actions"].map((sel) => [sel, document.querySelector(sel)]).filter(([, el]) => visible(el));
    const overlaps = [];
    for (const [i, [na, a]] of parts.entries()) for (const [nb, b] of parts.slice(i + 1)) {
      const p = a.getBoundingClientRect();
      const q = b.getBoundingClientRect();
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 0.5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 0.5) overlaps.push(`${na} and ${nb}`);
    }
    return { outside, targets, headOverflow, overlaps };
  });
  expect(found.outside, `${size.width}x${size.height}: off screen`).toEqual([]);
  // (second fix round) the header, the table, the piles, the message card and the buttons never overlap
  expect(found.overlaps, `${size.width}x${size.height}: overlapping parts`).toEqual([]);
  // (fresh review 11) the header holds its title and subtitle: nothing in it goes past its own box
  expect(found.headOverflow, `${size.width}x${size.height}: the header's words go past it`).toBe(false);
  for (const t of found.targets) {
    if (t.slot) {
      expect(t.w, `${t.id} width`).toBeGreaterThanOrEqual(32);
      expect(t.h, `${t.id} height`).toBeGreaterThanOrEqual(45);
    } else {
      expect(t.w, `${t.id} width at ${size.width}x${size.height}`).toBeGreaterThanOrEqual(44);
      expect(t.h, `${t.id} height at ${size.width}x${size.height}`).toBeGreaterThanOrEqual(44);
    }
  }
  const live = found.targets.filter((t) => t.slot && t.enabled);
  for (const a of live) for (const b of live) {
    if (a === b) continue;
    const overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;
    expect(overlap, `${a.id} and ${b.id} overlap`).toBe(false);
  }
}

// The face-up cards' rank and suit sizes.
const indices = (page) => page.evaluate((cap) => [...document.querySelectorAll('#table .slot[data-face="up"], #waste')].map((card) => {
  const box = card.getBoundingClientRect();
  const svg = card.querySelector("svg");
  const scale = svg.getBoundingClientRect().width / 100;
  const rank = card.querySelector("text.rank");
  const r = rank.getBoundingClientRect();
  const s = card.querySelector(".suit path").getBoundingClientRect();
  return {
    card: card.dataset.card,
    mark: rank.textContent,
    capHeight: Number(rank.getAttribute("font-size")) * scale * cap,
    rankInside: r.left >= box.left + 2 - 0.01 && r.right <= box.right - 2 + 0.01,
    suit: [s.width, s.height],
  };
}), INTER_CAP_HEIGHT);

for (const size of SIZES) {
  test(`C6 table shape at ${size.width}x${size.height}: every card box stays the same to the pixel through a scripted game; nothing off screen; targets and indices big enough`, async ({ page }) => {
    await page.setViewportSize(size);
    await openWith(page, {});
    await checkScreen(page, size); // the start screen
    await page.locator("#open-stats").click();
    await checkScreen(page, size);
    await page.locator("#back").click();
    await page.locator("#play").click();
    await expect(table(page)).toHaveAttribute("data-deal", "6");
    // (fresh review 20) the sizes below are measured with the real font, not a fallback
    // (document.fonts.check alone also says true for a face that failed to load, so each face's status is read too)
    expect(await page.evaluate(() => document.fonts.check('700 20px "Inter"') && document.fonts.check('400 16px "Inter"'))).toBe(true);
    expect(await page.evaluate(() => ["400", "700"].map((w) => [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Inter" && f.weight === w && f.status === "loaded")))).toEqual([true, true]);
    const first = await boxes(page);
    const steps = [];
    const same = async (step) => {
      steps.push(step);
      expect(await boxes(page), `after: ${step}`).toEqual(first);
      await checkScreen(page, size);
    };
    await same("the deal");
    for (const i of await indices(page)) {
      expect(i.capHeight, `${i.card} rank height`).toBeGreaterThanOrEqual(12);
      expect(i.rankInside, `${i.card} rank ${i.mark} inside the card with 2 px each side`).toBe(true);
      expect(i.suit[0], `${i.card} suit width`).toBeGreaterThanOrEqual(13);
      expect(i.suit[1], `${i.card} suit height`).toBeGreaterThanOrEqual(13);
    }
    const ten = (await indices(page)).find((i) => i.mark === "10");
    expect(ten, "deal 6 shows a 10 on its bottom row").toBeTruthy();
    await page.locator('#table .slot[data-slot="18"]').click(); // does not fit: a message
    await expect(page.locator("#status")).toHaveAttribute("data-message", "not-touching");
    await same("an illegal tap's message");
    await playMoves(page, DEAL6_LINE.slice(0, 3));
    await same("three plays");
    await page.locator("#hint-button").click();
    await same("a hint asked for");
    await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking", { timeout: 20_000 });
    await same("a hint shown");
    await page.locator("#more").click();
    await same("the More row");
    await page.locator("#give-up").click();
    await same("the Give up confirm");
    await page.locator("#confirm-no").click();
    await page.locator("#more").click();
    await page.locator("#new-deal").click();
    await same("the New deal confirm");
    await page.locator("#confirm-no").click();
    await playMoves(page, DEAL6_LINE.slice(3, 6));
    await same("plays and turns");
    await page.locator("#undo").click();
    await same("an undo");
    await playMoves(page, DEAL6_LINE.slice(5, -1));
    await same("most of the deal cleared");
    await move(page, DEAL6_LINE.at(-1));
    await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
    await same("the finished screen");
    await page.locator("#back").click();
    await page.locator("#play").click();
    await expect(table(page)).toHaveAttribute("data-deal", "7");
    await same("the next deal");
    const [w, h] = first.slot18.split(",").slice(2).map(Number);
    const [sw, sh] = first.stock.split(",").slice(2).map(Number);
    console.log(`card size at ${size.width}x${size.height}: peak ${w}x${h}, stock and waste ${sw}x${sh}`);
  });
}
