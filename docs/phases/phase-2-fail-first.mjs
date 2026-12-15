// Phase 2 (Version 2, the felt table): fail-first proof for every new or strengthened test. As
// phase-1-fail-first.mjs: each mutation changes a temporary copy of the repo (never the repo itself),
// rebuilds the service worker list there when a file in public/ changed, runs the tests that should
// catch it and records whether they failed. A mutation may make several changes, in one or more files,
// and may add a file (from null): the copy is its own git repository with every change staged, so the
// tests that read `git ls-files` see it. The guide image is read from its place outside the repo (the
// first argument) only to be put in the temporary copy; it is never committed.
// Run from the repo root:
//   node docs/phases/phase-2-fail-first.mjs /home/claude/briefs/guide/tripeaks-guide.png > docs/phases/phase-2-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = process.cwd();
const guide = process.argv[2];
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-2-"));
const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).trim().split("\n");
for (const f of files) cpSync(join(root, f), join(copy, f));
symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
// (node_modules is a link here, which the .gitignore's "node_modules/" does not match)
execSync("git init -q && echo node_modules >> .git/info/exclude && git add -A", { cwd: copy });
// (Version 1's commit, which the update test takes its files from)
execSync(`git fetch -q ${JSON.stringify(root)} 89f94bb55046253ff3c4ffcc2353f9f3b8eb1866`, { cwd: copy });
const stage = () => execSync("git add -A", { cwd: copy });

const unit = (name) => `node --test --test-timeout=200000 test/unit/${name}.test.mjs`;
const browser = (name, grep = "") => `npx playwright test test/browser/${name}.spec.mjs --project game --no-deps --reporter=line --global-timeout=300000${grep ? ` -g "${grep}"` : ""}`;
const offline = (name) => `npx playwright test test/browser/${name}.spec.mjs --project "offline app" --no-deps --reporter=line --global-timeout=300000`;
const CSS = "public/css/app.css";
const APP = "public/js/app.js";
const SCORE = "public/js/score.js";
const STORAGE = "public/js/storage.js";
const STATS = "public/js/stats.js";
const CARDS = "public/js/cards.js";
const WORDS = "public/js/words.js";
const VERSION = "public/js/version.js";
const ICON = "assets/icons/icon.svg";
const MANIFEST = "public/manifest.webmanifest";

// [name, [[file, from, to], ...], commands]; from null adds the file (to: its bytes)
const MUTATIONS = [
  ["C2 the run does not end at a turn of the stock", [[SCORE, "      run = 0;\n", ""]], [unit("score"), browser("phase-2", "C2 score")]],
  ["C2 no bonus for a peak top", [[SCORE, "      if (PEAK_TOPS.includes(move)) total += SCORE.peakTop;\n", ""]], [unit("score"), browser("phase-2", "C2 score")]],
  ["C2 no bonus for the stock cards left at a win", [[SCORE, "    if (game.status === \"won\") total += SCORE.perStockCardLeft * game.stockLeft;\n", ""]], [unit("score"), browser("phase-2", "C2 score")]],
  ["C2 a version 3 save with a wrong score loads", [[STORAGE, "  if (data.version === 3 && data.score !== scoreOf(game)) return null;\n", ""]], [unit("score")]],
  ["C2 the header leaves out the win bonus", [[APP, "fill(HEADER.score, { n: number(score) })", "fill(HEADER.score, { n: number(current.game.status === \"won\" ? score - 50 * current.game.stockLeft : score) })"]], [browser("phase-2", "C2 score")]],
  ["C3 a won game adds no XP", [[STATS, "xp: stats.xp + score,", "xp: stats.xp,"]], [unit("stats"), browser("phase-2", "C3 XP")]],
  ["C3 a reload counts the game again", [[STATS, " || stats.lastCounted === record.id", ""]], [unit("stats"), browser("phase-2", "C3 XP")]],
  ["C3 the header shows free play's score total, not the XP", [[APP, "fill(HEADER.xp, { n: number(stats.xp) })", "fill(HEADER.xp, { n: number(stats.free.scoreTotal) })"]], [browser("phase-2", "C3 XP")]],
  ["C3 no XP on the start screen", [[CSS, "[hidden] { display: none !important; }", "[hidden] { display: none !important; }\nbody[data-screen=\"start\"] #xp { visibility: hidden; }"]], [browser("phase-2", "C3 XP")]],
  ["C3 an old statistics store keeps no XP of 0", [[STATS, "const xp = version === 1 ? 0 : data.xp;", "const xp = data.xp;"]], [unit("stats")]],
  ["C1 the closed tools bar can still be reached", [[APP, "ui.toolsBody.inert = !open;", "ui.toolsBody.inert = false;"]], [browser("phase-2", "C1 tools bar")]],
  ["C1 the open tools bar moves the table", [[CSS, ".tools[data-open=\"true\"] { transform: none; }", ".tools[data-open=\"true\"] { transform: none; }\nbody:has(.tools[data-open=\"true\"]) .felt-area { transform: translateY(-40px); }"]], [browser("phase-2", "C1 tools bar")]],
  ["C6 the shake lasts 400 ms", [[APP, "export const SHAKE_MS = 150;", "export const SHAKE_MS = 400;"]], [browser("phase-2", "shakes for 150 ms")]],
  ["C6 the shake ignores reduced motion", [[APP, "  if (reduceMotion() || typeof Element.prototype.animate !== \"function\") return;\n  const drawing", "  if (typeof Element.prototype.animate !== \"function\") return;\n  const drawing"]], [browser("phase-2", "no shake")]],
  ["C6 a card that does not fit opens the bar with words", [[APP, "if (notTouching) return { key: \"not-touching\", text: \"\" };", "if (notTouching) return { key: \"not-touching\", text: GAME.notTouching ?? \"-\" };"], [APP, "  if (sideways() || screen === \"finished\") return true;", "  if (sideways() || screen === \"finished\" || notTouching) return true;"]], [browser("phase-2", "shakes for 150 ms")]],
  ["C4 a lighter felt", [[CSS, "--felt-light: #2a7339;", "--felt-light: #3d9150;"]], [unit("look")]],
  ["C4 paler muted words", [[CSS, "--on-felt-muted: #e3ece4;", "--on-felt-muted: #a9bfae;"]], [unit("look")]],
  ["C4 a dimmer gold star", [[CSS, "--gold: #f2c14e;", "--gold: #8a6a20;"]], [unit("look")]],
  ["C4 a pale tools tab", [[CSS, "  background: var(--strip); color: var(--on-felt); cursor: pointer;\n}\n.tools-tab svg", "  background: var(--strip); color: #8fb79a; cursor: pointer;\n}\n.tools-tab svg"]], [unit("look")]],
  ["C6 the guide image committed under another name", [["docs/phases/phase-2-screens/felt.png", null, guide && existsSync(guide) ? readFileSync(guide) : null]], [unit("look")]],
  ["C6 a picture in the shipped site (a card back)", [["public/img/back.png", null, readFileSync(join(root, "public/icons/icon-192.png"))]], [unit("look")]],
  ["C5 the icon's backs are not blue", [[ICON, 'fill="#1f4e9c"', 'fill="#7a2e2e"']], [unit("app-manifest")]],
  ["C5 the manifest keeps the old cream colours", [[MANIFEST, '"background_color": "#17431f"', '"background_color": "#f4efe6"'], [MANIFEST, '"theme_color": "#17431f"', '"theme_color": "#f4efe6"']], [unit("app-manifest")]],
  ["C1 a smaller court letter", [[CARDS, "export const COURT_LETTER = 56;", "export const COURT_LETTER = 50;"]], [browser("table-shape", "360x640")]],
  ["C1 a smaller corner suit", [[CARDS, "export const CORNER_SUIT = 32;", "export const CORNER_SUIT = 30;"]], [browser("table-shape", "360x640")]],
  ["C1 a smaller centre suit", [[CARDS, "export const CENTRE_SUIT = 64;", "export const CENTRE_SUIT = 58;"]], [browser("table-shape", "360x640")]],
  ["C1 the sideways start screen in one column", [[CSS, "  .start { display: grid; grid-template-columns: 1fr 1fr; align-content: start; gap: 8px 16px; padding-top: 10px; }\n", ""]], [browser("table-shape", "800x360")]],
  ["C1 cards below 32 by 48 on a very short screen", [[CSS, "max(34px, round(down,", "max(26px, round(down,"]], [browser("review-fixes", "never below 32 by 45")]],
  ["C6 the short upright bar with no room for two lines", [[CSS, "{ :root { --bar: 126px; } }", "{ :root { --bar: 110px; } }"]], [browser("review-fixes", "tools bar \\(Phase 2\\) at 360x500")]],
  ["C2 the finished screen without the deal's score", [[APP, "    return { key: result.key, text: `${result.text} ${fill(GAME.finalScore, { n: number(scoreOf(game)) })}` };", "    return { key: result.key, text: result.text };"]], [browser("game", "clearing all 28 cards wins")]],
  ["C3 a hint's words are not announced", [[APP, "  if (ui.announce.textContent !== words) ui.announce.textContent = words;\n", ""]], [browser("hint", "on positions of real deals")]],
  ["C3 Statistics without the best score", [[APP, "    [\"best\", STATS.best, none(g.bestScore, number)],\n", ""]], [browser("saving", "scripted games")]],
  ["Version 1 left as it was", [[VERSION, "number: 2,", "number: 1,"]], [unit("release"), browser("version")]],
  ["C7 Version 2 throws away a version 2 save (the game in progress from Version 1)", [[STORAGE, "  } else if (data?.version === 2) {\n    if (!hasExactKeys(data, [...V1_KEYS, \"fromList\"]) || typeof data.fromList !== \"boolean\") return null;\n", ""]], [offline("z-offline-v1")]],
  ["C7 Version 2 throws away a version 1 statistics store", [[STATS, "  if (version === 1) {\n    if (!keysAre(data, [\"version\", \"free\", \"lastCounted\"])) return null;\n  } else if", "  if"]], [offline("z-offline-v1")]],
  ["C7 the worker keeps no new version waiting (it takes over at once)", [["public/sw.js", "self.addEventListener(\"install\", (event) => {", "self.addEventListener(\"install\", (event) => {\n  self.skipWaiting();"]], [offline("z-offline-v1")]],
  ["the XP's words changed", [[WORDS, 'xp: "{n} XP",', 'xp: "{n} points",']], [unit("words")]],
];
function run(command) {
  const r = spawnSync(command, { cwd: copy, shell: true, encoding: "utf8", env: { ...process.env, CI: "1" }, maxBuffer: 64 * 1024 * 1024, timeout: 600_000, killSignal: "SIGKILL" });
  const out = `${r.stdout}\n${r.stderr}`;
  if (r.status === null) return { code: `stopped after 10 minutes (${r.signal})`, failed: [] };
  const failed = [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1])
    .concat([...out.matchAll(/^\s+\d+\) \[[^\]]+\] › \S+ › (.+?)\s*$/gm)].map((m) => m[1]));
  return { code: r.status, failed: [...new Set(failed)] };
}

let allCaught = true;
console.log(`Phase 2 fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("score")} && ${unit("stats")} && ${unit("look")} && ${unit("app-manifest")} && ${unit("release")} && ${unit("words")} && ${browser("phase-2")} && ${browser("table-shape")} && ${browser("review-fixes", "Phase 2|never below")} && ${offline("z-offline-v1")}`);
console.log(`baseline (unmutated copy, the new and strengthened tests): exit ${base.code}\n`);
for (const t of base.failed) console.log(`  baseline failure: ${t}`);
if (base.code !== 0) allCaught = false;
for (const [name, changes, commands] of MUTATIONS) {
  const originals = new Map();
  let applied = true;
  for (const [file, from, to] of changes) {
    const path = join(copy, file);
    if (from === null) {
      if (to === null) {
        applied = false;
        console.log(`MUTATION NOT APPLIED: ${name} (${file}): no content (give the guide image's path)`);
        break;
      }
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, to);
      originals.set(path, null);
      continue;
    }
    if (!originals.has(path)) originals.set(path, readFileSync(path, "utf8"));
    const text = readFileSync(path, "utf8");
    if (!text.includes(from)) {
      applied = false;
      console.log(`MUTATION NOT APPLIED: ${name} (${file}): text not found`);
      break;
    }
    writeFileSync(path, text.replace(from, to));
  }
  const sw = readFileSync(join(copy, "public/sw.js"), "utf8");
  if (applied) {
    if (changes.some(([f]) => f.startsWith("public/"))) execSync("node scripts/build-sw.mjs", { cwd: copy, stdio: "ignore" });
    stage();
    console.log(`## ${name}\n   files: ${[...new Set(changes.map(([f]) => f))].join(", ")}`);
    for (const command of commands) {
      const r = run(command);
      const caught = r.code !== 0;
      if (!caught) allCaught = false;
      console.log(`   ${caught ? "FAILED as expected" : "NOT CAUGHT"}: ${command} (exit ${r.code})`);
      for (const t of r.failed.slice(0, 4)) console.log(`     - ${t}`);
    }
  } else allCaught = false;
  for (const [path, text] of originals) {
    if (text === null) rmSync(path, { force: true });
    else writeFileSync(path, text);
  }
  writeFileSync(join(copy, "public/sw.js"), sw);
  stage();
}
rmSync(copy, { recursive: true, force: true });
console.log(`\n${allCaught ? "Every mutation was caught by the tests named for it." : "SOME MUTATIONS WERE NOT CAUGHT."}`);
process.exit(allCaught ? 0 : 1);
