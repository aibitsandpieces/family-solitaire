// Criterion 8 (and the look): the fonts are self-hosted (Fontsource packages, exact-pinned), copied
// unchanged with their OFL licence, small, and listed on the Licences page; the stylesheet asks for no
// font from another site. Adapted from family-chess (test/unit/fonts.test.mjs at origin/main f094c9e,
// GPL-3.0-or-later).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { FONTS, fontDir, versionOf } from "../../scripts/vendor.mjs";
import { DECKS } from "../../scripts/extract-courts.mjs";

const root = new URL("../../", import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

test("C8 fonts: the vendored font files match the pinned Fontsource packages exactly, with their OFL licence", () => {
  for (const font of FONTS) {
    assert.equal(versionOf(font.name), pkg.devDependencies[font.name], `${font.name} installed version`);
    const dir = fontDir(font);
    assert.ok(existsSync(dir), `${dir} missing: run npm run vendor`);
    assert.deepEqual(readdirSync(dir).sort(), font.files.map((f) => basename(f)).sort());
    for (const file of font.files) {
      const source = readFileSync(join(root, "node_modules", font.name, file));
      assert.ok(source.equals(readFileSync(join(dir, basename(file)))), `${font.name}/${file} differs`);
    }
    assert.match(readFileSync(join(dir, "LICENSE"), "utf8"), /SIL Open Font License, Version 1\.1/);
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".woff2"))) assert.ok(statSync(join(dir, f)).size < 30_000, `${f} is small`);
  }
  // (Phase 4, agreed: the two decks' court pictures have their own folders, checked by courts.test.mjs)
  const decks = Object.values(DECKS).map((d) => d.folder);
  assert.deepEqual(readdirSync(join(root, "public", "vendor")).sort(), ["fraunces@5.3.1", "inter@5.3.1", ...decks].sort(), "no other third-party files");
});

test("C8 fonts: the stylesheet loads only the vendored woff2 files, never another site", () => {
  const css = readFileSync(join(root, "public", "css", "app.css"), "utf8");
  const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]);
  assert.equal(urls.filter((u) => u.endsWith(".woff2")).length, 4);
  for (const u of urls) {
    assert.ok(!/^(https?:)?\/\//.test(u), `${u} is on another site`);
    assert.ok(existsSync(join(root, "public", "css", u)), `${u} exists`);
  }
  assert.ok(!/@import/.test(css));
});

test("C8 licences: the Licences page lists both fonts with their licence, and this game's own licence and source", () => {
  const html = readFileSync(join(root, "public", "licences.html"), "utf8");
  for (const font of FONTS) {
    const id = `licence-${font.folder}`;
    const item = html.slice(html.indexOf(`id="${id}"`), html.indexOf("</li>", html.indexOf(`id="${id}"`)));
    assert.ok(item.length > 50, id);
    assert.match(item, /SIL Open Font Licence 1\.1/);
    assert.match(item, new RegExp(`vendor/${font.folder}@${versionOf(font.name).replace(/\./g, "\\.")}/LICENSE`));
  }
  const own = html.slice(html.indexOf('id="licence-family-solitaire"'));
  assert.match(own, /GNU General Public License, version 3 or later/);
  assert.match(own, /github\.com\/aibitsandpieces\/family-solitaire/);
  assert.equal(pkg.license, "GPL-3.0-or-later");
  assert.match(readFileSync(join(root, "LICENSE"), "utf8"), /GNU GENERAL PUBLIC LICENSE\s+Version 3, 29 June 2007/);
});
