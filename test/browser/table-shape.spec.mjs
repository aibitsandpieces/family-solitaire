// Criterion 6 (Phase 1) and Phase 2's criterion 1: the table keeps its shape. At each screen size, the
// box of every card place (the 28 peak slots, the stock and the waste), the table and the band are
// identical to the pixel through every step of a scripted game: plays and runs, a tap that does not
// fit, turning the stock, a hint, a confirm, undo, Undo 5 and a win (Phase 3: each also in the middle of
// its animation). Nothing is
// off screen; the header, the line under it, the table, the band and the panel never overlap;
// every tap target is at least 44 by 44 px except the peak cards, whose target is the whole card
// (agreed: at least 32 by 48 since Phase 2, never overlapping); the corner index stays readable (the
// rank's capital at least 12 px, the corner suit at least 8 by 8 (exactly, since the fix round), the centre suit at least 16 by 16,
// "10" and its corner suit inside the card with 1 px each side and apart).
// (Rewritten for the Phase 2 layout, as agreed at the Phase 2 clarify gate.)
// (Phase 4, agreed at the clarify gate: every size runs in Classic with the Modern deck (the defaults,
// with no look saved) and in Compact with the Traditional deck, and the Pixel size also in the other two
// pairs; a Jack, Queen or King shows its deck's picture under the corner index, filling the place below
// it, in place of Phase 2's big letter.)
import { test, expect } from "@playwright/test";
import { DEAL6_LINE, openWith, playMoves, settled, table, tool } from "./helpers.mjs";

const SIZES = [
  { width: 412, height: 915 },
  { width: 390, height: 844 },
  { width: 360, height: 740 },
  { width: 360, height: 640 },
  { width: 915, height: 412 },
  { width: 800, height: 360 },
  { width: 1280, height: 800 },
  { width: 360, height: 500 },
  // (Phase 2 fix round 4: short phones held upright, with the slim tools bar)
  { width: 412, height: 430 },
  { width: 360, height: 450 },
  { width: 412, height: 400 },
  { width: 360, height: 356 }, // (Phase 3 fix round: the smallest height that keeps every card clear)
];
const LOOK_KEY = "family-solitaire:look";
const LOOKS = [{ layout: "classic", deck: "modern" }, { layout: "compact", deck: "traditional" }];
const PIXEL_LOOKS = [{ layout: "classic", deck: "traditional" }, { layout: "compact", deck: "modern" }];
const INTER_CAP_HEIGHT = 1490 / 2048; // Inter's capital height as a share of the font size

const boxes = (page) => page.evaluate(() => {
  const r = (el) => {
    const b = el.getBoundingClientRect();
    return [b.x, b.y, b.width, b.height].join(",");
  };
  const out = { table: r(document.getElementById("table")), stock: r(document.getElementById("stock")), waste: r(document.getElementById("waste")), band: r(document.querySelector(".band")) };
  for (const s of document.querySelectorAll("#table .slot")) out[`slot${s.dataset.slot}`] = r(s);
  return out;
});

// Every visible thing inside the screen; the parts never overlap; every visible tap target at least 44
// by 44 (peak cards: their whole card, at least 32 by 48, never overlapping another tappable card).
async function checkScreen(page, size) {
  const found = await page.evaluate(() => {
    const visible = (el) => {
      const s = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && b.height > 0 && !el.closest("[hidden]") && !el.closest("[inert]");
    };
    // (the tools bar, when closed, waits below the screen with only its tab showing)
    const items = [...document.querySelectorAll("main *")].filter((el) => visible(el) && !el.closest("svg"));
    const outside = items.filter((el) => {
      const b = el.getBoundingClientRect();
      return b.left < -0.5 || b.top < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5;
    }).map((el) => el.id || el.className);
    const targets = [...document.querySelectorAll("button, a, input, label")].filter(visible).map((el) => {
      const b = el.getBoundingClientRect();
      return { id: el.id || el.className, slot: el.classList.contains("slot"), enabled: !el.disabled, x: b.x, y: b.y, w: b.width, h: b.height };
    });
    const sel = [".strip", ".subline", "#table", ".band", "#panel"]; // (Phase 3: the panel, always there)
    const parts = sel.map((s) => [s, document.querySelector(s)]).filter(([, el]) => el && visible(el));
    const overlaps = [];
    for (const [i, [na, a]] of parts.entries()) for (const [nb, b] of parts.slice(i + 1)) {
      const p = a.getBoundingClientRect();
      const q = b.getBoundingClientRect();
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 0.5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 0.5) overlaps.push(`${na} and ${nb}`);
    }
    const head = document.querySelector(".strip");
    const hb = head.getBoundingClientRect();
    const headOverflow = [...head.querySelectorAll("*")].filter(visible).some((el) => {
      const b = el.getBoundingClientRect();
      return b.top < hb.top - 0.5 || b.bottom > hb.bottom + 0.5;
    });
    return { outside, targets, overlaps, headOverflow };
  });
  expect(found.outside, `${size.width}x${size.height}: off screen`).toEqual([]);
  expect(found.overlaps, `${size.width}x${size.height}: overlapping parts`).toEqual([]);
  expect(found.headOverflow, `${size.width}x${size.height}: the header's words go past it`).toBe(false);
  for (const t of found.targets) {
    if (t.slot) {
      expect(t.w, `${t.id} width`).toBeGreaterThanOrEqual(32);
      expect(t.h, `${t.id} height`).toBeGreaterThanOrEqual(48);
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

// The face-up cards' corner index and centre suit.
const indices = (page) => page.evaluate((cap) => [...document.querySelectorAll('#table .slot[data-face="up"], #waste')].map((card) => {
  const box = card.getBoundingClientRect();
  const svg = card.querySelector("svg");
  const scale = svg.getBoundingClientRect().width / 100;
  const rank = card.querySelector("text.rank");
  const r = rank.getBoundingClientRect();
  const corner = card.querySelector(".corner-suit path").getBoundingClientRect();
  const picture = card.querySelector("image.picture");
  const centre = (picture ?? card.querySelector(".suit path")).getBoundingClientRect();
  return {
    court: picture ? { href: picture.getAttribute("href"), left: centre.left - box.left, right: box.right - centre.right, top: centre.top - Math.max(svg.getBoundingClientRect().top + Number(rank.getAttribute("y")) * scale, corner.bottom), bottom: box.bottom - centre.bottom, w: centre.width / box.width } : null,
    card: card.dataset.card,
    mark: rank.textContent,
    capHeight: Number(rank.getAttribute("font-size")) * scale * cap,
    rankInside: r.left >= box.left + 1 - 0.01,
    cornerInside: corner.right <= box.right - 1 + 0.01,
    apart: r.right <= corner.left + 0.01,
    corner: [corner.width, corner.height],
    centre: [centre.width, centre.height],
  };
}), INTER_CAP_HEIGHT);

for (const size of SIZES) for (const look of size.width === 412 && size.height === 915 ? [...LOOKS, ...PIXEL_LOOKS] : LOOKS) {
  test(`C6 table shape at ${size.width}x${size.height}, ${look.layout} with the ${look.deck} deck: every card box stays the same to the pixel through a scripted game; nothing off screen or overlapping; targets and indices big enough`, async ({ page }) => {
    await page.setViewportSize(size);
    await openWith(page, look.layout === "classic" && look.deck === "modern" ? {} : { [LOOK_KEY]: { version: 1, ...look } });
    await expect(page.locator("body")).toHaveAttribute("data-layout", look.layout);
    await checkScreen(page, size); // the start screen
    await page.locator("#open-stats").click();
    await checkScreen(page, size);
    await page.locator("#back").click();
    await page.locator("#play").click();
    await expect(table(page)).toHaveAttribute("data-deal", "6");
    // the sizes below are measured with the real font, not a fallback
    expect(await page.evaluate(() => ["400", "700"].map((w) => [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Inter" && f.weight === w && f.status === "loaded")))).toEqual([true, true]);
    const first = await boxes(page);
    // (Phase 3) every step is also checked in the middle of its animation: the taps and the stop at half
    // their time happen in one task in the page (fix round: so a slow machine cannot let the pictures
    // end first), and a step with pictures must have some; the boxes must already be the still ones
    const same = async (step, selectors = [], animated = false) => {
      const count = await page.evaluate((list) => {
        for (const sel of list) document.querySelector(sel).click();
        const anims = document.getAnimations();
        for (const a of anims) {
          const end = a.effect.getComputedTiming().endTime;
          a.pause();
          a.currentTime = end / 2;
        }
        return anims.length;
      }, selectors);
      if (animated) expect(count, `pictures for: ${step}`).toBeGreaterThan(0);
      expect(await boxes(page), `in the middle of: ${step}`).toEqual(first);
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      await settled(page);
      expect(await boxes(page), `after: ${step}`).toEqual(first);
      await checkScreen(page, size);
    };
    await same("the deal");
    for (const i of await indices(page)) {
      expect(i.capHeight, `${i.card} rank height`).toBeGreaterThanOrEqual(12);
      expect(i.rankInside, `${i.card} rank ${i.mark} inside the card`).toBe(true);
      expect(i.cornerInside, `${i.card} corner suit inside the card`).toBe(true);
      expect(i.apart, `${i.card} rank ${i.mark} and corner suit apart`).toBe(true);
      expect(i.corner[0], `${i.card} corner suit width`).toBeGreaterThanOrEqual(8);
      expect(i.corner[1], `${i.card} corner suit height`).toBeGreaterThanOrEqual(8);
      if (i.court === null) {
        expect(i.centre[0], `${i.card} centre suit width`).toBeGreaterThanOrEqual(16);
        expect(i.centre[1], `${i.card} centre suit height`).toBeGreaterThanOrEqual(16);
      } else {
        // Jack, Queen, King (Phase 4): the deck's picture, under the index and inside the card, as wide
        // as nearly the whole card and reaching nearly to its foot
        expect(i.court.href, `${i.card} picture`).toBe(`vendor/${look.deck === "modern" ? "cardmeister@0ce99ba" : "vector-playing-cards@861b338"}/${i.card.toLowerCase()}.svg`);
        expect(i.court.top, `${i.card} picture under the index`).toBeGreaterThanOrEqual(-0.01);
        expect(Math.min(i.court.left, i.court.right, i.court.bottom), `${i.card} picture inside the card`).toBeGreaterThanOrEqual(0);
        expect(i.court.w, `${i.card} picture's width`).toBeGreaterThanOrEqual(0.85);
        expect(i.court.bottom, `${i.card} picture reaches the card's foot`).toBeLessThanOrEqual(i.centre[1] * 0.1);
      }
    }
    expect((await indices(page)).find((i) => i.mark === "10"), "deal 6 shows a 10").toBeTruthy();
    expect((await indices(page)).filter((i) => i.court).length, "deal 6 shows court cards").toBeGreaterThan(0);
    const at = (m) => (m === "s" ? "#stock" : `#table .slot[data-slot="${m}"]`);
    await same("a tap that does not fit", [at(18)], true); // a shake
    await expect(page.locator("#status")).toHaveAttribute("data-message", "not-touching");
    await same("a run of four", DEAL6_LINE.slice(0, 4).map(at), true);
    await tool(page, "hint-button");
    await same("a hint asked for");
    await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking", { timeout: 20_000 });
    await same("a hint shown");
    await tool(page, "new-game");
    await same("the New game confirm");
    await page.locator("#confirm-no").click();
    await same("turns of the stock and a play", DEAL6_LINE.slice(4, 7).map(at), true);
    await same("an undo", ["#undo"], true);
    await same("plays that free one and two cards", DEAL6_LINE.slice(6, 12).map(at), true);
    await same("Undo 5", ["#undo-five"], true);
    await expect(table(page)).toHaveAttribute("data-moves", "7");
    await playMoves(page, DEAL6_LINE.slice(7, -2));
    await same("most of the deal cleared", [at(DEAL6_LINE.at(-2))], true);
    await same("the finished screen", [at(DEAL6_LINE.at(-1))], true);
    await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
    await page.locator("#back").click();
    await page.locator("#play").click();
    await expect(table(page)).toHaveAttribute("data-deal", "7");
    await same("the next deal");
    const [w, h] = first.slot18.split(",").slice(2).map(Number);
    const [sw, sh] = first.stock.split(",").slice(2).map(Number);
    console.log(`card size at ${size.width}x${size.height} (${look.layout}): peak ${w}x${h}, stock box ${sw}x${sh}`);
  });
}
