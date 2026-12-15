// Phase 2, C4: the white words and marks on the felt read at 4.5:1 or more, worked out from the
// stylesheet itself (its custom properties and its translucent layers composited over the lightest
// felt, which is the worst case). C6: the owner's guide screenshot is never committed, and no picture
// in the repo is anything but our own drawings and our own screenshots.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../../", import.meta.url).pathname;
const css = readFileSync(join(root, "public/css/app.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// the declarations of the first rule whose selector list is exactly `selector`
function rule(selector) {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].trim() === selector) return m[2];
  }
  throw new Error(`no rule ${selector}`);
}
function prop(selector, name) {
  const m = rule(selector).match(new RegExp(`(?:^|;|\\s)${name}\\s*:\\s*([^;]+)`));
  if (!m) throw new Error(`${selector} has no ${name}`);
  return m[1].trim();
}
const VARS = Object.fromEntries([...rule(":root").matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)].map((m) => [m[1], m[2].trim()]));

// a colour as [r, g, b, a] (0 to 255, alpha 0 to 1), following var() through :root
function colour(value) {
  const v = value.trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) return colour(VARS[ref[1]]);
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
  const rgba = v.match(/^rgba?\(([^)]+)\)$/);
  if (rgba) {
    const p = rgba[1].split(",").map((s) => Number(s.trim()));
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  throw new Error(`not a colour: ${value}`);
}
// layers from the bottom up, each laid over the one before
function over(...layers) {
  let out = colour(layers[0]).slice(0, 3);
  for (const layer of layers.slice(1)) {
    const [r, g, b, a] = colour(layer);
    out = [r, g, b].map((c, i) => c * a + out[i] * (1 - a));
  }
  return out;
}
const lum = (rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("C4 contrast (Phase 2): the felt's lightest point is the felt the gradient starts from", () => {
  const felt = prop("body", "background");
  assert.match(felt, /radial-gradient\([^)]*var\(--felt-light\) 0%/);
  // the lightest of the three greens really is --felt-light
  for (const other of ["var(--felt-mid)", "var(--felt-dark)"]) assert.ok(lum(over("var(--felt-light)")) > lum(over(other)), other);
});

test("C4 contrast (Phase 2): every white or pale word and mark is at least 4.5:1 against what is under it", () => {
  const felt = "var(--felt-light)";
  const strip = prop(".strip", "background");
  const tools = prop(".tools-body", "background");
  const square = prop(".square-button", "background");
  const white = over(prop(":root", "color"));
  const muted = over(prop(".muted", "color"));
  const pairs = [
    ["white on the felt (the deal line, titles, links)", white, over(felt)],
    ["pale words on the felt (the subtitle, notes)", muted, over(felt)],
    ["white in the header strip (the score)", white, over(felt, strip)],
    ["white on the back button", over(prop(".square-button", "color")), over(felt, strip, square)],
    ["white in the XP pill", white, over(felt, strip, prop(".pill", "background"))],
    ["white on a glass button or box", over(prop(".big-button, .small-button, .action", "color")), over(felt, prop(".big-button, .small-button, .action", "background"))],
    ["pale row names on Statistics", over(prop(".stats-row dt", "color")), over(felt, prop(".stats-rows", "background"))],
    ["white in the tools bar", white, over(felt, tools)],
    ["pale info line in the tools bar", over(prop(".info", "color")), over(felt, tools)],
    ["the tools tab's arrow", over(prop(".tools-tab", "color")), over(felt, prop(".tools-tab", "background"))],
    ["green words on a cream button", over(prop(".primary", "color")), over(prop(".primary", "background"))],
    ["the hint ring on the felt", over("var(--ring)"), over(felt)],
    ["the hint ring on the band", over("var(--ring)"), over(felt, prop(".band", "background"))],
    ["the focus outline on the felt", over("var(--ring)"), over(felt)],
    ["the gold star in the XP pill", over(prop(".star", "fill")), over(felt, strip, prop(".pill", "background"))],
  ];
  for (const [name, fg, bg] of pairs) {
    const r = ratio(fg, bg);
    assert.ok(r >= 4.5, `${name}: ${r.toFixed(2)}:1`);
  }
  // and the focus outline really is the ring's white
  assert.match(prop(":focus-visible", "outline"), /var\(--ring\)/);
});

const GUIDE_SHA256 = "83350cc2b97b2d57a81579b7c6a791983b3cda886949ba2dfbfd10ed83484855";

test("C6 guide (Phase 2): the owner's guide screenshot is not in the repo, under any name", () => {
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root }).toString().split("\0").filter(Boolean);
  assert.ok(tracked.length > 50);
  for (const file of tracked) {
    assert.ok(!/guide|tripeaks/i.test(file.split("/").pop()) || /\.(mjs|md|js|json)$/.test(file), `${file} is named like the guide`);
    const sha = createHash("sha256").update(readFileSync(join(root, file))).digest("hex");
    assert.notEqual(sha, GUIDE_SHA256, `${file} is the guide image`);
  }
});

test("C6 guide (Phase 2): the only pictures are our icons (made from our own SVGs) and our own screenshots", () => {
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root }).toString().split("\0").filter(Boolean);
  const pictures = tracked.filter((f) => /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(f));
  for (const file of pictures) {
    assert.ok(/^public\/icons\/icon(-maskable)?-(192|512)\.png$/.test(file) || /^docs\/phases\/phase-\d+-screens\//.test(file), `${file}`);
  }
  // the cards and their back are drawn in code, never a picture
  assert.ok(!pictures.some((f) => f.startsWith("public/") && !f.startsWith("public/icons/")));
  const made = JSON.parse(readFileSync(join(root, "assets/icons/made-from.json"), "utf8"));
  assert.deepEqual(Object.keys(made).sort(), ["icon-maskable.svg", "icon.svg"]);
});

test("C4 contrast (fix round 8): the keyboard's focus on a card or a pile is white with a dark edge each side, as the hint's ring", () => {
  const shadow = prop(".slot:focus-visible, .pile:focus-visible", "box-shadow");
  const layers = shadow.split(/,(?![^(]*\))/).map((l) => l.trim());
  assert.deepEqual(layers.map((l) => l.match(/var\((--[\w-]+)\)/)[1]), ["--ring-edge", "--ring", "--ring-edge"]);
  // each layer reaches further out than the one before (inner edge, white, outer edge)
  const spreads = layers.map((l) => Number(l.match(/0 0 0 (\d+)px/)[1]));
  assert.ok(spreads[0] < spreads[1] && spreads[1] < spreads[2], shadow);
  // the white against the dark edge, and the dark edge against the lightest felt and a white card
  assert.ok(ratio(over("var(--ring)"), over("var(--ring-edge)")) >= 4.5);
  assert.ok(ratio(over("var(--ring-edge)"), over("var(--felt-light)")) >= 1.5);
  assert.ok(ratio(over("var(--ring-edge)"), [255, 255, 255]) >= 4.5);
});

test("C1 shape (fix round 16): the felt's height leaves out the room a phone drawn edge to edge keeps at the bottom", () => {
  assert.match(VARS["--felt-h"], /- env\(safe-area-inset-bottom, 0px\)\)$/);
  assert.match(prop(".layout", "padding-bottom"), /^env\(safe-area-inset-bottom, 0px\)$/);
});
