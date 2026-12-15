// Phase 3 (Version 3): fail-first proof for every new and strengthened test. As the Phase 2 scripts:
// each mutation changes a temporary copy of the repo (a git repository of its own, with Version 1's
// commit fetched; Version 2's too, for the tests that use it), never the repo itself; the service
// worker list is rebuilt there when a file in public/ changed.
// Run from the repo root: node docs/phases/phase-3-fail-first.mjs > docs/phases/phase-3-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = process.cwd();
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-3-"));
const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).trim().split("\n");
for (const f of files) cpSync(join(root, f), join(copy, f));
symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
// (node_modules is a link here, which the .gitignore's "node_modules/" does not match)
execSync("git init -q && echo node_modules >> .git/info/exclude && git add -A", { cwd: copy });
// (Version 1's commit, which the update test takes its files from)
execSync(`git fetch -q ${JSON.stringify(root)} 89f94bb55046253ff3c4ffcc2353f9f3b8eb1866`, { cwd: copy });
execSync(`git fetch -q ${JSON.stringify(root)} 8de7475fd56f3f166d7dd2f223e19292abbff9a9`, { cwd: copy });
const stage = () => execSync("git add -A", { cwd: copy });

const unit = (name) => `node --test --test-timeout=200000 test/unit/${name}.test.mjs`;
const browser = (name, grep = "") => `npx playwright test test/browser/${name}.spec.mjs --project game --no-deps --reporter=line --global-timeout=300000${grep ? ` -g "${grep}"` : ""}`;
const offline = (name) => `npx playwright test test/browser/${name}.spec.mjs --project "offline app" --no-deps --reporter=line --global-timeout=300000`;
const MOTIONJS = "public/js/motion.js";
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
  ["Undo 5 counts one undo", [[APP, "  record.undos += steps.length;", "  record.undos += 1;"]], [browser("phase-3", "C2 Undo 5")]],
  ["Undo 5 takes back four", [[APP, "export const UNDO_MANY = 5; // Undo 5", "export const UNDO_MANY = 4; // Undo 5"]], [browser("phase-3", "C2 Undo 5")]],
  ["Undo 5 on with nothing to undo", [[APP, "  ui.buttons.undoFive.disabled = back;", "  ui.buttons.undoFive.disabled = false;"]], [browser("phase-3", "C2 Undo 5")]],
  ["the old failure words back", [[WORDS, 'failed: "The deals could not be loaded.",', 'failed: "The list of winnable deals could not be loaded.",']], [unit("phase-3"), browser("phase-3", "C3 words")]],
  ["a tap during a picture is ignored", [[APP, "function tapSlot(slot) {\n  motion.finishAll();", "function tapSlot(slot) {\n  if (ui.body.dataset.moving) return;\n  motion.finishAll();"]], [browser("phase-3", "ten quick taps")]],
  ["Undo 5's pictures go on under the next tap", [[APP, "function tapSlot(slot) {\n  motion.finishAll();", "function tapSlot(slot) {"], [MOTIONJS, "  function play(steps) {\n    finishAll();", "  function play(steps) {"]], [browser("phase-3", "during Undo 5")]],
  ["a slower glide (400 ms)", [[MOTIONJS, "  play: 250, // a peak card glides to the waste", "  play: 400, // a peak card glides to the waste"]], [unit("phase-3"), browser("game", "about 250 ms")]],
  ["the waste shows the new card at once (Version 2's way)", [[MOTIONJS, "          change(key, start, EMPTY);\n          change(\"waste\", start + D, A.waste);", "          change(key, start, EMPTY);"]], [browser("phase-3", "a play glides")]],
  ["both freed cards turn over together", [[MOTIONJS, "      const gap = quick ? 0 : MOTION.revealGap;", "      const gap = 0;"]], [browser("phase-3", "a play glides")]],
  ["Undo 5's steps all at once", [[MOTIONJS, "      t0 += D;\n", ""]], [browser("phase-3", "undo glides")]],
  ["a still copy animates a box property", [[MOTIONJS, "  const shown = [{ opacity: 1 }, { opacity: 1 }];", "  const shown = [{ opacity: 1, top: \"auto\" }, { opacity: 1, top: \"auto\" }];"]], [browser("phase-3", "a play glides")]],
  ["the real card is pushed aside instead of hidden", [[MOTIONJS, "      if (end > 0) animate(view.element(key), [{ opacity: 0 }, { opacity: 0 }], 0, end);", "      if (end > 0) animate(view.element(key), [{ transform: \"translateY(6px)\" }, { transform: \"translateY(6px)\" }], 0, end);"]], [browser("table-shape", "412x915")]],
  ["pictures with reduced motion", [[MOTIONJS, "    if (view.reduced() || typeof Element.prototype.animate !== \"function\" || steps.length === 0) return 0;", "    if (typeof Element.prototype.animate !== \"function\" || steps.length === 0) return 0;"]], [browser("phase-3", "reduced motion")]],
  ["the hint's ring appears without its fade", [[APP, "      motion.fadeIn(ui.hint, MOTION.hintFade);\n", ""]], [browser("phase-3", "a win is calm")]],
  ["the result appears without its fade", [[APP, "  if (screen === \"finished\" && length > 0) motion.fadeIn(ui.status, MOTION.finishFade, length);\n", ""]], [browser("phase-3", "a win is calm")]],
  ["a duration written as a number", [[APP, "    { duration: MOTION.shake, easing: \"ease-in-out\" },", "    { duration: 150, easing: \"ease-in-out\" },"]], [unit("phase-3")]],
  ["a transition in the stylesheet", [[CSS, "  background: rgba(10, 34, 16, 0.92); border-radius: 14px 14px 0 0;\n}", "  background: rgba(10, 34, 16, 0.92); border-radius: 14px 14px 0 0; transition: opacity 200ms;\n}"]], [unit("phase-3")]],
  ["the felt keeps no room for the panel", [[CSS, "  --below: var(--panel); /* the felt kept free under the band */", "  --below: 0px; /* the felt kept free under the band */"]], [browser("table-shape", "412x400|412x430|360x500")]],
  ["New game asks with no move made", [[APP, "  if (inProgress() && current.game.moves.length > 0) {\n    row = \"confirm-new-game\";", "  if (inProgress()) {\n    row = \"confirm-new-game\";"]], [browser("game", "New game mid-game")]],
  ["New game does not count the deal as lost", [[APP, "    current.record.result = \"gave-up\";\n", ""]], [browser("game", "New game mid-game")]],
  ["prefs written back with the switch on", [[APP, "  prefs = { ...prefs, nextIndex: (index + 1) % deals.length };", "  prefs = { version: 1, winnableOnly: true, nextIndex: (index + 1) % deals.length };"]], [browser("review-fixes", "fresh review 8")]],
  ["the game save raised to version 3 in place", [[STORAGE, "  return { version: 2, id, deal, moves: [], undos: 0, hints: 0, result: null, fromList: Boolean(fromList) };", "  return { version: 3, id, deal, moves: [], undos: 0, hints: 0, result: null, fromList: Boolean(fromList) };"]], [unit("compat")]],
  ["the new version takes over at once (no waiting, no offer)", [["public/sw.js", "self.addEventListener(\"install\", (event) => {", "self.addEventListener(\"install\", (event) => {\n  self.skipWaiting();"]], [offline("z-offline-v2")]],
  ["the slim finished result on one line", [[CSS, '  body[data-screen="finished"] .status { height: 32px; font-size: 13px; line-height: 16px; white-space: normal; }\n', ""]], [browser("review-fixes", "tools bar \\(Phase 2\\) at 412x400")]],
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
console.log(`Phase 3 fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("phase-3")} && ${unit("compat")} && ${browser("phase-3")} && ${browser("game")} && ${browser("phase-2", "C1 panel")} && ${browser("review-fixes", "fresh review 8|412x400")} && ${browser("table-shape", "412x915|412x400|412x430|360x500")} && ${offline("z-offline-v2")}`);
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
