// Phase 4 (Version 4): the look store, the Settings words, the Compact layout's numbers and Classic's
// Version 3 numbers in the stylesheet, and the owner's two layout screenshots kept out of the repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DECKS, LAYOUTS, LOOK_KEY, checkLook, defaultLook, loadLook, saveLook } from "../../public/js/storage.js";
import { SETTINGS, START, STATS, GAME } from "../../public/js/words.js";

const root = new URL("../../", import.meta.url).pathname;
const css = readFileSync(join(root, "public", "css", "app.css"), "utf8");

function memory(initial = {}) {
  const items = new Map(Object.entries(initial));
  const removed = [];
  const written = [];
  return {
    items,
    removed,
    written,
    getItem: (k) => (items.has(k) ? items.get(k) : null),
    setItem: (k, v) => {
      written.push(k);
      items.set(k, String(v));
    },
    removeItem: (k) => {
      removed.push(k);
      items.delete(k);
    },
  };
}

test("C2 look (Phase 4): family-solitaire:look version 1 { version, layout, deck }; the defaults are Classic and Modern", () => {
  assert.equal(LOOK_KEY, "family-solitaire:look");
  assert.deepEqual(LAYOUTS, ["classic", "compact"]);
  assert.deepEqual(DECKS, ["modern", "traditional"]);
  assert.deepEqual(defaultLook(), { version: 1, layout: "classic", deck: "modern" });
  for (const layout of LAYOUTS) for (const deck of DECKS) assert.deepEqual(checkLook({ version: 1, layout, deck }), { version: 1, layout, deck });
});

test("C2 look (Phase 4): checked field by field: anything not exactly right gives the defaults and is removed; missing gives the defaults and writes nothing", () => {
  const bad = [
    "{oops",
    "null",
    "[]",
    "7",
    JSON.stringify({ version: 2, layout: "compact", deck: "modern" }),
    JSON.stringify({ version: 1, layout: "Compact", deck: "modern" }),
    JSON.stringify({ version: 1, layout: "compact", deck: "classic" }),
    JSON.stringify({ version: 1, layout: "compact" }),
    JSON.stringify({ version: 1, layout: "compact", deck: "modern", extra: true }),
    JSON.stringify({ version: "1", layout: "compact", deck: "modern" }),
    JSON.stringify({ version: 1, layout: null, deck: "traditional" }),
  ];
  for (const text of bad) {
    const store = memory({ [LOOK_KEY]: text });
    assert.deepEqual(loadLook(store), defaultLook(), text);
    assert.deepEqual(store.removed, [LOOK_KEY], text);
    assert.deepEqual(store.written, [], text);
  }
  const empty = memory();
  assert.deepEqual(loadLook(empty), defaultLook());
  assert.deepEqual([...empty.items.keys()], []);
  assert.deepEqual(empty.removed, []);
  const good = memory();
  saveLook(good, { version: 1, layout: "compact", deck: "traditional" });
  assert.equal(good.items.get(LOOK_KEY), '{"version":1,"layout":"compact","deck":"traditional"}');
  assert.deepEqual(loadLook(good), { version: 1, layout: "compact", deck: "traditional" });
  assert.deepEqual(good.removed, []);
});

test("C2 words (Phase 4): the Settings screen's words and the Statistics rows that took the info line's numbers", () => {
  assert.equal(START.settings, "Settings");
  assert.equal(SETTINGS.title, "Settings");
  assert.equal(SETTINGS.layout, "Table layout");
  assert.equal(SETTINGS.classic, "Classic");
  assert.equal(SETTINGS.compact, "Compact");
  assert.equal(SETTINGS.cards, "Cards");
  assert.equal(SETTINGS.modern, "Modern");
  assert.equal(SETTINGS.traditional, "Traditional");
  assert.equal(STATS.thisDeal, "This deal");
  assert.deepEqual([STATS.deal, STATS.moves, STATS.undos, STATS.hints], ["Deal", "Moves", "Undos", "Hints"]);
  assert.equal(GAME.info, undefined, "the info line's words went");
});

// The value of a custom property in a rule whose selector is exactly sel (inside any media query).
const values = (sel, name) => [...css.matchAll(new RegExp(`(^|[}\\s])${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "g"))]
  .map((m) => m[2].match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim()).filter(Boolean);

test("C3 layout (Phase 4): Classic keeps Version 3's room under the band (142, 126 and 90 px) for its card sizes and place, though the panel is shorter (121, 105, 90)", () => {
  assert.deepEqual(values(":root", "--room"), ["142px", "126px", "90px", "8px"]);
  assert.deepEqual(values(":root", "--panel"), ["121px", "105px", "90px"]);
  assert.equal(values(":root", "--below")[0], "var(--room)");
  // the pitch is worked out from the room (never from the panel), in the main rule and the fallback
  const pitches = [...css.matchAll(/--pitch:([^;]+);/g)].map((m) => m[1]);
  assert.equal(pitches.length, 2);
  for (const p of pitches) assert.ok(p.includes("var(--room)") && !p.includes("var(--panel)") && !p.includes("var(--below)"), p);
  // Version 3's own numbers, from its commit
  const v3 = execFileSync("git", ["show", "4faf33ec34fde956bf1414973432a37df61f8d4c:public/css/app.css"], { cwd: root }).toString();
  assert.deepEqual([...v3.matchAll(/--panel:\s*(\d+px)/g)].map((m) => m[1]), ["142px", "126px", "90px"]);
  assert.ok(!/\.info\s*\{/.test(css), "no info line");
});

test("C3 layout (Phase 4): Compact puts the box's middle at 62 per cent of the screen's height, 12 px under the peaks, held above the real panel; never sideways", () => {
  assert.deepEqual(values(":root", "--box-at"), ["0.62"]);
  assert.deepEqual(values(":root", "--box-pad"), ["12px"]);
  assert.deepEqual(values(":root", "--gap-tb"), ["12px", "6px"]);
  const compact = css.match(/@media not all and \(max-height: 539px\) and \(min-width: 560px\) \{([\s\S]*?)\n\}/)[1];
  assert.match(compact, /body\[data-layout="compact"\] \{\s*--below: var\(--panel\);/);
  assert.ok(compact.includes("var(--vh) * var(--box-at) - var(--strip-h) - var(--line-h) - var(--table-h) - var(--gap-tb) - var(--band-h) / 2"));
  assert.ok(compact.includes("var(--felt-h) - var(--below) - var(--block-h)"));
  assert.match(compact, /\.band \{ left: calc\(50% - var\(--box-w\) \/ 2\); right: auto; width: var\(--box-w\); border-radius: 12px; \}/);
  // nothing about Compact outside that media query (sideways, Compact is Classic's layout)
  const outside = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media not all and \(max-height: 539px\) and \(min-width: 560px\) \{[\s\S]*?\n\}/, "").replace(/@supports not[\s\S]*$/, "");
  assert.ok(!outside.includes('data-layout="compact"'));
});

const SCREENSHOTS = {
  classic: "0270cab2c27af95e1d3336b58525637294565195a6289d445de6fda77b9811ff",
  compact: "909eac37b6b49a0683bf5155e78e65ab803668d3da5048b941f9cbd97d3163db",
};

test("C6 guide (Phase 4): the owner's two layout screenshots are not in the repo, under any name", () => {
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root }).toString().split("\0").filter(Boolean);
  assert.ok(tracked.length > 50);
  for (const file of tracked) {
    const sha = createHash("sha256").update(readFileSync(join(root, file))).digest("hex");
    assert.ok(!Object.values(SCREENSHOTS).includes(sha), `${file} is one of the owner's screenshots`);
  }
});

// The owner's addition to Version 4 (agreed 15 December 2026): the home-screen app is called just
// "Solitaire"; its id, start address and scope stay exactly as in Version 3, so the installed app stays
// the same app and updates in place.
test("C10 name (Phase 4): the manifest's name and short name are \"Solitaire\", the same as the templates' and the page's title; the id, start address and scope are Version 3's", async () => {
  const manifest = JSON.parse(readFileSync(join(root, "public", "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.name, "Solitaire");
  assert.equal(manifest.short_name, "Solitaire");
  const { APP } = await import("../../public/js/words.js");
  assert.equal(APP.name, "Solitaire");
  assert.equal(APP.shortName, "Solitaire");
  assert.equal(readFileSync(join(root, "public", "index.html"), "utf8").match(/<title>([^<]*)<\/title>/)[1], "Solitaire");
  const v3 = JSON.parse(execFileSync("git", ["show", "4faf33ec34fde956bf1414973432a37df61f8d4c:public/manifest.webmanifest"], { cwd: root }).toString());
  assert.equal(v3.name, "Family solitaire");
  for (const key of ["id", "start_url", "scope"]) assert.equal(manifest[key], v3[key], key);
  assert.deepEqual([manifest.id, manifest.start_url, manifest.scope], ["./", "./", "./"]);
});
