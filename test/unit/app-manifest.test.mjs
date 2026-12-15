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
const LOOK = { background: "#f4efe6", green: [0x2f, 0x6b, 0x4f], cream: [0xf4, 0xef, 0xe6], red: [0xb3, 0x26, 0x1e] };
const near = (a, b, d = 6) => b.every((v, i) => Math.abs(a[i] - v) <= d);

test("C7 manifest: name \"Family solitaire\", start address, standalone display, portrait, the look's colours", () => {
  assert.equal(manifest.name, "Family solitaire");
  assert.equal(manifest.short_name, "Family solitaire");
  assert.equal(manifest.id, "./");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.orientation, "portrait");
  assert.equal(manifest.background_color, LOOK.background);
  assert.equal(manifest.theme_color, LOOK.background);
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

test("C7 icons: drawn from the committed SVGs (made-from.json matches them), plain shapes of our own, no picture or text from elsewhere", () => {
  const made = JSON.parse(readFileSync(repo("assets/icons/made-from.json"), "utf8"));
  assert.deepEqual(Object.keys(made).sort(), ["icon-maskable.svg", "icon.svg"]);
  for (const [svg, hash] of Object.entries(made)) {
    const text = readFileSync(repo(`assets/icons/${svg}`), "utf8");
    assert.equal(createHash("sha256").update(text).digest("hex"), hash, `${svg} changed: run npm run icons`);
    const tags = [...text.matchAll(/<([a-zA-Z]+)/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(tags)].filter((t) => !["svg", "rect", "g", "path"].includes(t)), [], `${svg} uses only plain shapes`);
    assert.ok(!/href|<image|<text|url\(/.test(text), `${svg} refers to nothing outside`);
    assert.match(text, /fill="#2f6b4f"/);
    assert.match(text, /fill="#f4efe6"/);
  }
});

test("C7 icons: cream cards on the green; the maskable icon is full-bleed and keeps the cards inside the central safe zone", () => {
  for (const size of [192, 512]) {
    const any = icon(`icons/icon-${size}.png`);
    assert.equal(any.pixel(0, 0)[3], 0, "rounded corners are clear");
    assert.ok(near(any.pixel(size / 2, Math.round(size * 0.58)), LOOK.cream), "the middle card is cream");
    assert.ok(near(any.pixel(size / 2, Math.round(size * 0.43)), LOOK.red, 10), "the red diamond");
    assert.ok(near(any.pixel(Math.round(size * 0.1), size / 2), LOOK.green), "the background is the green");
    const mask = icon(`icons/icon-maskable-${size}.png`);
    let outside = 0;
    let drawn = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const p = mask.pixel(x, y);
        assert.equal(p[3], 255, `opaque at ${x},${y}`);
        if (!near(p.slice(0, 3), LOOK.green, 2)) {
          drawn++;
          if (Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) > size * 0.4) outside++;
        }
      }
    }
    assert.equal(outside, 0, `cards inside the safe zone (${size})`);
    assert.ok(drawn > size * size * 0.08, "the cards are there");
  }
});
