// Phase 6 (Version 6), the fix round after the fresh review: fail-first proof for every new test. Each mutation is a deliberately broken copy of
// the code (never committed), made in a temporary copy of the repo; the tests named for it must fail, and
// the unmutated copy must pass them first.
// Run from the repo root: node docs/phases/phase-6-fix-fail-first.mjs > docs/phases/phase-6-fix-fail-first.log
// (node docs/phases/phase-6-fix-fail-first.mjs --check only checks that every mutation's text is found.)
import { execSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const unit = (name) => `node --test --test-timeout=300000 test/unit/${name}.test.mjs`;
const browser = (name, grep = "") => `npx playwright test test/browser/${name}.spec.mjs --project game --no-deps --reporter=line --global-timeout=400000${grep ? ` -g "${grep}"` : ""}`;
const offline = (name) => `npx playwright test test/browser/${name}.spec.mjs --project "offline app" --no-deps --reporter=line --global-timeout=400000`;
const CSS = "public/css/app.css";
const APP = "public/js/app.js";
const LEVELS = "public/js/levels.js";
const STORAGE = "public/js/storage.js";
const MOTION = "public/js/motion.js";
const OWNER = "Owner's correction";

// [name, [[file, from, to], ...], commands]
const MUTATIONS = [
  ["Fix 1 the levels reaching 60,000 bounded by the backs again", [[LEVELS, "  if (data.reached > 0 && (data.bestTotal ?? 0) < MILESTONES[2]) return null;", "  if (data.reached > data.backs || (data.reached > 0 && (data.bestTotal ?? 0) < MILESTONES[2])) return null;"]], [unit("phase-6"), unit("compat-6"), browser("phase-6", "Fix 1")]],
  ["Fix 1 the levels reaching 60,000 bounded by the levels finished", [[LEVELS, "  if (data.reached > 0 && (data.bestTotal ?? 0) < MILESTONES[2]) return null;", "  if (data.reached > data.levels || (data.reached > 0 && (data.bestTotal ?? 0) < MILESTONES[2])) return null;"]], [unit("phase-6")]],
  ["Fix 2 Version 5's level game read whenever Version 6's is missing", [[STORAGE, "  if (storage.getItem(LEVELS_KEY) !== null) return null;\n  return readOnly(storage, LEVEL_GAME_V5_KEY, (d) => (d?.board === LEVEL_BOARD || d?.result !== null || d?.week !== week ? null : checkLevelRecord(d)));", "  return readOnly(storage, LEVEL_GAME_V5_KEY, (d) => (d?.board === LEVEL_BOARD ? null : checkLevelRecord(d)));"]], [unit("phase-6"), browser("phase-6", "Fix 2")]],
  ["Fix 2 a finished Version 5 level game carried over", [[STORAGE, "d?.board === LEVEL_BOARD || d?.result !== null || d?.week !== week ? null", "d?.board === LEVEL_BOARD || d?.week !== week ? null"]], [unit("phase-6")]],
  ["Fix 2 Version 5's level game of a closed week carried over", [[STORAGE, "d?.board === LEVEL_BOARD || d?.result !== null || d?.week !== week ? null", "d?.board === LEVEL_BOARD || d?.result !== null ? null"]], [unit("phase-6")]],
  ["Fix 3 the peak line follows the player to the next game", [[APP, "  if (peak && peak.of === current && row", "  if (peak && row"], [APP, "function openLevelGame() {\n  clearPeak(); // (after the Phase 6 fresh review)", "function openLevelGame() {"], [APP, "  motion.finishAll();\n  clearPeak(); // (after the Phase 6 fresh review)", "  motion.finishAll();"], [APP, "  if (flushCelebration()) return;\n  clearPeak(); // (after the Phase 6 fresh review)\n  stopCelebrations();\n  cancelWaitingDeal();", "  if (flushCelebration()) return;\n  stopCelebrations();\n  cancelWaitingDeal();"]], [browser("phase-6", "Fix 3")]],
  ["Fix 4 the finished board's level total from this game's score", [[APP, '  if (r.result === "won") return levelTotal(store.scores, r.level);\n', ""]], [browser("phase-6", "Fix 4")]],
  // (second run: the test now also answers the switch question for the level board after midnight, the
  // one way to startBoard that has no week check of its own; the first run's test did not reach it)
  ["Fix 5 a level board started in a closed week", [[APP, "  const store = forWeek(latestLevels(), thisWeek());\n  if (!boardOpen(store.boards, level, board)) {\n    toLevels();\n    return;\n  }", "  const store = forWeek(latestLevels(), thisWeek());"]], [browser("phase-6", "Fix 5")]],
  ["Fix 5 a closed week's level board win finishes the level", [[APP, '    if (record.result === "won" && record.week === week) {\n      tick = tickBoard(store, record.week,', '    if (record.result === "won") {\n      tick = tickBoard({ ...store, week: record.week }, record.week,']], [browser("phase-6", "won after Sunday midnight")]],
  ["Fix 6 a tap on a closed week's board does nothing until the 60 s check", [[APP, '    if (screen === "levels") toLevels();\n    return;\n  }\n  levelStore = store;\n  const r = levelGame?.record;', '    return;\n  }\n  levelStore = store;\n  const r = levelGame?.record;']], [browser("phase-6", "left open over Sunday midnight")]],
  ["Fix 6 the new week's store kept before the board is looked at", [[APP, "  const store = forWeek(latestLevels(), week);\n  if (!boardOpen(store.boards, level, board)) {", "  const store = forWeek(latestLevels(), week);\n  levelStore = store;\n  if (!boardOpen(store.boards, level, board)) {"]], [browser("phase-6", "left open over Sunday midnight")]],
];

const root = process.cwd();
// --only <text>: run only the mutations whose name holds the text (a second run after a test was fixed)
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
if (only) MUTATIONS.splice(0, MUTATIONS.length, ...MUTATIONS.filter(([name]) => only.split("|").some((o) => name.includes(o))));
if (process.argv.includes("--check")) {
  let ok = true;
  for (const [name, changes] of MUTATIONS) {
    for (const [file, from] of changes) {
      if (!readFileSync(join(root, file), "utf8").includes(from)) {
        ok = false;
        console.log(`text not found: ${name} (${file})`);
      }
    }
  }
  console.log(ok ? `all ${MUTATIONS.length} mutations' texts found` : "some texts not found");
  process.exit(ok ? 0 : 1);
}

const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-6-fix-"));
const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).trim().split("\n");
for (const f of files) {
  mkdirSync(dirname(join(copy, f)), { recursive: true });
  cpSync(join(root, f), join(copy, f));
}
symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
execSync("git init -q && echo node_modules >> .git/info/exclude && git add -A", { cwd: copy });
// (Versions 1 to 5's commits: the compat and update tests take their files from them)
for (const commit of ["89f94bb55046253ff3c4ffcc2353f9f3b8eb1866", "8de7475fd56f3f166d7dd2f223e19292abbff9a9", "4faf33ec34fde956bf1414973432a37df61f8d4c", "47d2bb2678d5e93614e66e8c1e29fb83428a27ff", "f9665b808041cb56e4d0a5149e637b68d055e57e"]) {
  execSync(`git fetch -q ${JSON.stringify(root)} ${commit}`, { cwd: copy });
}
const stage = () => execSync("git add -A", { cwd: copy });

function run(command) {
  const r = spawnSync(command, { cwd: copy, shell: true, encoding: "utf8", env: { ...process.env, CI: "1" }, maxBuffer: 64 * 1024 * 1024, timeout: 600_000, killSignal: "SIGKILL" });
  const out = `${r.stdout}\n${r.stderr}`;
  if (r.status === null) return { code: `stopped after 10 minutes (${r.signal})`, failed: [] };
  const failed = [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1])
    .concat([...out.matchAll(/^\s+\d+\) \[[^\]]+\] › \S+ › (.+?)\s*$/gm)].map((m) => m[1]));
  return { code: r.status, failed: [...new Set(failed)] };
}

let allCaught = true;
console.log(`Phase 6 fix round fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("phase-6")} && ${unit("compat-6")} && ${browser("phase-6", "Fix")}`);
console.log(`baseline (unmutated copy, the new and strengthened tests): exit ${base.code}\n`);
for (const t of base.failed) console.log(`  baseline failure: ${t}`);
if (base.code !== 0) allCaught = false;
for (const [name, changes, commands] of MUTATIONS) {
  const originals = new Map();
  let applied = true;
  for (const [file, from, to] of changes) {
    const path = join(copy, file);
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
    if (changes.some(([f]) => f.startsWith("public/") || f.startsWith("scripts/"))) execSync("node scripts/build-sw.mjs", { cwd: copy, stdio: "ignore" });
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
  for (const [path, text] of originals) writeFileSync(path, text);
  writeFileSync(join(copy, "public/sw.js"), sw);
  stage();
}
rmSync(copy, { recursive: true, force: true });
console.log(`\n${allCaught ? "Every mutation was caught by the tests named for it." : "SOME MUTATIONS WERE NOT CAUGHT."}`);
process.exit(allCaught ? 0 : 1);
