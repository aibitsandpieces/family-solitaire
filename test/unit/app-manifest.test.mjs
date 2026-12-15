// Criterion 7: the manifest is complete for installing the game as a home-screen app, its words come
// from the templates file, and the icons are our own, drawn from the committed SVGs at the right sizes.
// Adapted from family-chess (test/unit/app-manifest.test.mjs at origin/main f094c9e, GPL-3.0-or-later).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { APP, UPDATE } from "../../public/js/words.js";
import { BANNED } from "./banned.mjs";
import { readPng } from "./png.mjs";

const repo = (p) => new URL(`../../${p}`, import.meta.url);
const manifest = JSON.parse(readFileSync(repo("public/manifest.webmanifest"), "utf8"));
const index = readFileSync(repo("public/index.html"), "utf8");
const icon = (src) => readPng(readFileSync(repo(`public/${src}`)));
const LOOK = { background: "#f4efe6", green: [0x2f, 0x6b, 0x4f], cream: [0xf4, 0xef, 0xe6], red: [0xc0, 0x28, 0x1f] };
const near = (a, b, d = 6) => b.every((v, i) => Math.abs(a[i] - v) <= d);

test("C7 manifest: name \"Solitaire\" (Phase 4, agreed wording change), start address, standalone display, portrait, the look's colours", () => {
  assert.equal(manifest.name, "Solitaire");
  assert.equal(manifest.short_name, "Solitaire");
  assert.equal(manifest.id, "./");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.orientation, "portrait");
  // (Phase 2: the felt's darkest green, so the splash and the bar match the table)
  assert.equal(manifest.background_color, "#17431f");
  assert.equal(manifest.theme_color, "#17431f");
  assert.equal(manifest.lang, "en-GB");
});

test("C7 manifest: icons of 192 and 512 px for any use and for masking, each a PNG that exists at that size", () => {
  const want = [["192x192", "any"], ["512x512", "any"], ["192x192", "maskable"], ["512x512", "maskable"]];
  for (const [sizes, purpose] of want) {
    const found = manifest.icons.find((i) => i.sizes === sizes && i.purpose === purpose);
    assert.ok(found, `${sizes} ${purpose}`);
    assert.equal(found.type, "image/png");
    assert.ok(existsSync(repo(`public/${found.src}`)), found.src);
    const png = icon(found.src);
    assert.equal(`${png.width}x${png.height}`, sizes, found.src);
  }
  assert.equal(manifest.icons.length, want.length);
});

test("C7 manifest: the pages link it and the tab icon; the bar colour matches", () => {
  assert.match(index, /<link rel="manifest" href="manifest\.webmanifest" crossorigin="use-credentials">/);
  assert.match(index, new RegExp(`<meta name="theme-color" content="${manifest.theme_color}">`));
  assert.match(index, /<link rel="icon" href="icons\/icon-192\.png" type="image\/png">/);
  assert.match(readFileSync(repo("public/licences.html"), "utf8"), /<link rel="icon" href="icons\/icon-192\.png" type="image\/png">/);
});

test("C8 manifest words: they are the templates file's APP words and the page's title, in the house style", () => {
  assert.equal(manifest.name, APP.name);
  assert.equal(manifest.short_name, APP.shortName);
  assert.equal(manifest.description, APP.description);
  assert.match(index, new RegExp(`<title>${APP.name}</title>`));
  for (const s of [...Object.values(APP), ...Object.values(UPDATE)]) {
    assert.ok(!s.includes("—") && !s.includes("–"), `dash in: ${s}`);
    for (const pattern of BANNED) assert.ok(!pattern.test(s), `banned name in: ${s}`);
    assert.ok(!/offline|internet|network|download/i.test(s), `nothing is said about the network: ${s}`);
  }
  assert.equal(UPDATE.readyNumber, "Version {n} is ready.");
  assert.equal(UPDATE.useNow, "Use it now");
});

// Phase 2: the icons are a designed pair (felt green with a soft light, our own cards with a soft
// shadow), so the sources may use gradients and a shadow filter, referring only to their own ids.
const ALLOWED_TAGS = ["svg", "rect", "g", "path", "defs", "radialGradient", "linearGradient", "stop", "filter", "feGaussianBlur", "feOffset", "feDropShadow", "feMerge", "feMergeNode"];

test("C5 icons: drawn from the committed SVGs (made-from.json matches them), shapes of our own, referring only to their own gradient and filter", () => {
  const made = JSON.parse(readFileSync(repo("assets/icons/made-from.json"), "utf8"));
  assert.deepEqual(Object.keys(made).sort(), ["icon-maskable.svg", "icon.svg"]);
  for (const [svg, hash] of Object.entries(made)) {
    const text = readFileSync(repo(`assets/icons/${svg}`), "utf8");
    assert.equal(createHash("sha256").update(text).digest("hex"), hash, `${svg} changed: run npm run icons`);
    const tags = [...text.matchAll(/<([a-zA-Z]+)/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(tags)].filter((t) => !ALLOWED_TAGS.includes(t)), [], `${svg} uses only allowed shapes`);
    assert.ok(!/href|<image|<text/.test(text), `${svg} has no picture, link or text`);
    const ids = new Set([...text.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, ref] of text.matchAll(/url\(([^)]*)\)/g)) assert.ok(/^#/.test(ref) && ids.has(ref.slice(1)), `${svg}: url(${ref}) is one of its own ids`);
    assert.match(text, /<radialGradient id="felt"/, "the felt green with a soft light");
    assert.match(text, /stop-color="#2a7339"/);
    assert.match(text, /fill="#1f4e9c"/, "our own blue card backs");
  }
});

// felt: green stronger than red and blue (the gradient and the cards' shadow on it)
const isFelt = ([r, g, b]) => g > r && g > b + 8;

test("C5 icons: our cards on the felt; the maskable icon is full-bleed and keeps the cards inside the central safe zone", () => {
  for (const size of [192, 512]) {
    const any = icon(`icons/icon-${size}.png`);
    const at = (fx, fy) => any.pixel(Math.round(size * fx), Math.round(size * fy));
    assert.equal(any.pixel(0, 0)[3], 0, "rounded corners are clear");
    assert.ok(near(at(0.5, 0.33), [255, 255, 255]), "the face card is white");
    assert.ok(near(at(0.5, 0.485), LOOK.red, 12), "its red heart");
    const back = at(0.78, 0.645);
    assert.ok(back[2] > back[0] + 30 && back[2] > back[1] + 20, `a blue card back (${back})`);
    assert.ok(isFelt(at(0.12, 0.5)) && isFelt(at(0.5, 0.12)), "the felt around them");
    const mask = icon(`icons/icon-maskable-${size}.png`);
    let outside = 0;
    let drawn = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const p = mask.pixel(x, y);
        assert.equal(p[3], 255, `opaque at ${x},${y}`);
        if (!isFelt(p)) {
          drawn++;
          if (Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) > size * 0.4) outside++;
        }
      }
    }
    assert.equal(outside, 0, `the cards inside the safe zone (${size})`);
    assert.ok(drawn > size * size * 0.08, "the cards are there");
  }
});
