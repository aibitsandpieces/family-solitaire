// Phase 2 fix round (after the fresh review): fail-first proof for every new or strengthened test of
// the round. As phase-2-fail-first.mjs: each mutation changes a temporary copy of the repo (a git
// repository of its own, with Version 1's commit fetched for the tests that use it), never the repo
// itself; the service worker list is rebuilt there when a file in public/ changed.
// Run from the repo root: node docs/phases/phase-2-fix-1-fail-first.mjs > docs/phases/phase-2-fix-1-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = process.cwd();
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-2-fix-1-"));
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
  ["1 Version 2's first order of lines, and Give up leaves the list's line", [[APP, '  if (dealState === "failed") return { key: "deal-failed", text: DEALS.failed };\n', ""], [APP, "  // a question or a hint the player has just asked for comes before an older line about the list\n", '  if (dealState === "failed") return { key: "deal-failed", text: DEALS.failed };\n'], [APP, '  hintAsk += 1;\n  dealState = "";\n  render();', "  hintAsk += 1;\n  render();"]], [browser("phase-2-fixes", "Give up still shows")]],
  ["1 Version 2's first order of lines, and Hint leaves the list's line", [[APP, '  if (dealState === "failed") return { key: "deal-failed", text: DEALS.failed };\n', ""], [APP, "  // a question or a hint the player has just asked for comes before an older line about the list\n", '  if (dealState === "failed") return { key: "deal-failed", text: DEALS.failed };\n'], [APP, '  dealState = ""; // a failed list\'s line goes once the player does something else\n', ""]], [browser("phase-2-fixes", "lost position")]],
  ["2 the finished screen's failed New deal stays on the finished screen", [[APP, '    if (screen === "finished") screen = "start";\n', ""]], [browser("phase-2-fixes", "New deal on the finished screen")]],
  ["3 the XP and the score may shrink and be cut, with no smaller tiers", [[CSS, ".pill { flex: none; height: 40px;", ".pill { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; height: 40px;"], [CSS, ".score { flex: none; margin-left: auto;", ".score { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis;"], [CSS, "@media (max-width: 439px) { .strip-in", "@media (max-width: 1px) { .strip-in"], [CSS, "@media (max-width: 379px) { .strip-in", "@media (max-width: 1px) { .strip-in"], [CSS, "@media (max-width: 339px) { .score", "@media (max-width: 1px) { .score"]], [browser("phase-2-fixes", "C3 header")]],
  ["4 no slim layout on short phones", [[CSS, "  :root { --strip-h: 48px; --bar: 80px; --gap-tb: 6px; --band-pad: 4px; --top-min: 4px; }\n", ""]], [browser("table-shape", "412x400|360x450")]],
  ["4 the block never rises into the top room", [[CSS, "  --block-top: max(0px, round(down,", "  --block-top: max(var(--top-min), round(down,"]], [browser("table-shape", "412x400")]],
  ["4 the slim bar's message on two lines", [[CSS, "  .status { height: 19px; font-size: 14px; line-height: 19px; white-space: nowrap; overflow: hidden; }\n", ""]], [browser("review-fixes", "tools bar \\(Phase 2\\) at (412x400|412x430|360x450)")]],
  ["4 the slim finished bar keeps the tab's room empty", [[CSS, '  body[data-screen="finished"] .tools-body { height: calc(var(--tab) + var(--bar)); }\n', ""]], [browser("review-fixes", "tools bar \\(Phase 2\\) at 412x400")]],
  ["4 the slim start screen's title as large as before", [[CSS, '  body[data-screen="start"] .subline { padding-top: 6px; }\n  body[data-screen="start"] .head-title { font-size: 26px; }\n}', "}"]], [browser("table-shape", "412x400")]],
  ["5 the statistics raised to version 2 in place", [[STATS, "  return { version: 1, free: g, lastCounted: record.id };", "  return { version: 2, free: g, lastCounted: record.id };"]], [unit("compat"), unit("stats")]],
  ["5 the game save raised to version 3 in place", [[STORAGE, "  return { version: 2, id, deal, moves: [], undos: 0, hints: 0, result: null, fromList: Boolean(fromList) };", "  return { version: 3, id, deal, moves: [], undos: 0, hints: 0, result: null, fromList: Boolean(fromList) };"]], [unit("compat"), unit("score")]],
  ["5 the score store adds a game twice", [[STATS, "  if (!counts(record) || scores.lastCounted === record.id) return scores;", "  if (!counts(record)) return scores;"]], [unit("stats"), browser("phase-2", "C3 XP")]],
  ["5 the score store is never saved", [[APP, "  if (scores !== freshScores) saveScores(storage, scores);\n", ""]], [browser("phase-2", "C3 XP")]],
  ["6 no aria-live on the message line", [["public/index.html", ' class="status" aria-live="polite"', ' class="status"']], [browser("phase-2-fixes", "read out")]],
  ["7 no outline with reduced motion", [[APP, '    button.classList.add("no-fit");\n', ""]], [browser("phase-2-fixes", "dark outline")]],
  ["7 the outline stays for a second", [[APP, "export const NO_FIT_MS = 300;", "export const NO_FIT_MS = 1000;"]], [browser("phase-2-fixes", "dark outline")]],
  ["8 the card's focus without its dark edges", [[CSS, "box-shadow: 0 0 0 1px var(--ring-edge), 0 0 0 4px var(--ring), 0 0 0 6px var(--ring-edge); }", "box-shadow: 0 0 0 4px var(--ring); }"]], [unit("look")]],
  ["10 closing the bar leaves the hint working", [[APP, '    if (hint?.kind === "looking") {\n      hint = null;\n      hintAsk += 1;\n    }\n', ""]], [browser("phase-2-fixes", "closing the bar")]],
  ["11 messages too big at 320 wide", [[CSS, "@media (prefers-reduced-motion: reduce) { .tools { transition: none; } }", "@media (prefers-reduced-motion: reduce) { .tools { transition: none; } }\n@media (max-width: 339px) { .status { font-size: 19px; } }"]], [browser("review-fixes", "tools bar \\(Phase 2\\) at 320x568")]],
  ["12 a corner suit just under 8 px (7.99)", [[CARDS, "export const CORNER_SUIT = 32;", "export const CORNER_SUIT = 31.2;"]], [browser("table-shape", "360x640")]],
  ["15 no line saying from when scores count", [[APP, "  ui.statsScoreNote.textContent = STATS.scoreNote;\n", ""]], [browser("phase-2-fixes", "counted from Version 2")]],
  ["16 the felt's height without the edge-to-edge room", [[CSS, "  --felt-h: calc(var(--vh) - var(--strip-h) - var(--line-h) - env(safe-area-inset-bottom, 0px));", "  --felt-h: calc(var(--vh) - var(--strip-h) - var(--line-h));"]], [unit("look")]],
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
console.log(`Phase 2 fix round fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("compat")} && ${unit("stats")} && ${unit("score")} && ${unit("look")} && ${browser("phase-2-fixes")} && ${browser("phase-2", "C3 XP")} && ${browser("table-shape", "412x400|360x450|360x640")} && ${browser("review-fixes", "tools bar")}`);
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
