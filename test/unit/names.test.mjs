// Criterion 8: the game never uses Microsoft's names or its solitaire games' feature names.
// (As family-chess's names test does for Chess.com.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { BANNED } from "./banned.mjs";

const root = new URL("../../", import.meta.url).pathname;
const files = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]));

test("C8 names: no shipped file uses Microsoft's names or its solitaire feature names", () => {
  const checked = files(join(root, "public")).filter((f) => !/\.(woff2|png)$/.test(f));
  assert.ok(checked.length > 15);
  for (const file of checked) {
    const text = readFileSync(file, "utf8");
    for (const pattern of BANNED) assert.ok(!pattern.test(text), `${file} matches ${pattern}`);
  }
  for (const file of ["manifest.webmanifest", "licences.html", "index.html"]) assert.ok(checked.some((f) => f.endsWith(file)), file);
});

test("C8 names: nor do the icons' sources or the README", () => {
  for (const file of ["assets/icons/icon.svg", "assets/icons/icon-maskable.svg", "README.md"]) {
    const text = readFileSync(join(root, file), "utf8");
    for (const pattern of BANNED) assert.ok(!pattern.test(text), `${file} matches ${pattern}`);
  }
});

test("C8 names: the banned list catches each name", () => {
  for (const name of ["Microsoft Solitaire Collection", "Daily Challenges", "Star Club", "Premium Edition", "Xbox", "microsoft solitaire"]) {
    assert.ok(BANNED.some((p) => p.test(name)), name);
  }
  assert.ok(!BANNED.some((p) => p.test("Family solitaire, TriPeaks")));
});
