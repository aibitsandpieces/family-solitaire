// Phase 6 (Version 6): fail-first proof for every new test. Each mutation is a deliberately broken copy of
// the code (never committed), made in a temporary copy of the repo; the tests named for it must fail, and
// the unmutated copy must pass them first.
// Run from the repo root: node docs/phases/phase-6-fail-first.mjs > docs/phases/phase-6-fail-first.log
// (node docs/phases/phase-6-fail-first.mjs --check only checks that every mutation's text is found.)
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
  // ---- The owner's correction: the level total is boards 1 to 3 only ----
  ["Owner: the level total counts the level board", [[LEVELS, "  return [1, 2, 3].reduce((sum, b) => sum + (scores[place(level, b)] ?? 0), 0);", "  return [1, 2, 3, 4].reduce((sum, b) => sum + (scores[place(level, b)] ?? 0), 0);"]], [unit("phase-6"), browser("phase-6", OWNER)]],
  // (second run: the browser test now also plays board 1 again once the level board is won)
  ["Owner: the running total counts the level board", [[LEVELS, "  return [1, 2, 3].filter((x) => x !== board)", "  return [1, 2, 3, 4].filter((x) => x !== board)"]], [unit("phase-6"), browser("phase-6", OWNER)]],
  ["Owner: the level board's header carries the level total", [[APP, "  const carried = board && isLevel() && current.record.board !== LEVEL_BOARD;", "  const carried = board && isLevel();"]], [browser("phase-6", OWNER)]],
  ["Q11 boards 1 to 3 show Score, not Level over Board", [[APP, "  const carried = board && isLevel() && current.record.board !== LEVEL_BOARD;", "  const carried = false;"]], [browser("phase-6", OWNER), browser("phase-6", "Q11 fit")]],
  // ---- Q1, Q5, Q8: the level board ----
  ["Q1 every level of a week gets the same level board", [[LEVELS, "  if (board === LEVEL_BOARD) return LEVEL_BOARD_DEALS[LEVEL_COUNT * w + (level - 1)];", "  if (board === LEVEL_BOARD) return LEVEL_BOARD_DEALS[LEVEL_COUNT * w];"]], [unit("phase-6"), unit("phase-5")]],
  ["Q8 the level board open before its three boards", [[LEVELS, "export const boardOpen = (boards, level, board) => isOpen(boards, level) && (board !== LEVEL_BOARD || threeDone(boards, level));", "export const boardOpen = (boards, level, board) => isOpen(boards, level);"]], [unit("phase-6"), browser("phase-6", "Q8 levels")]],
  ["Q8 the level board's button too narrow", [[CSS, ".level-board-button { width: auto; min-width: 44px; padding: 0 10px 0 6px; gap: 6px; font-size: 15px; }", ".level-board-button { width: 40px; min-width: 40px; padding: 0 10px 0 6px; gap: 6px; font-size: 15px; overflow: hidden; }"]], [browser("phase-6", "Q8 fit")]],
  // ---- Q2, Q3, Q4, Q30: Version 5's progress ----
  ["Q2 Version 5's progress not carried over", [[STORAGE, "  if (storage.getItem(LEVELS_KEY) === null) return readOnly(storage, LEVELS_V5_KEY, fromVersion5) ?? emptyLevels();", "  if (storage.getItem(LEVELS_KEY) === null) return emptyLevels();"]], [unit("compat-6"), browser("phase-6", "carry-over"), offline("z-offline-v5")]],
  ["Q2 the progress kept in Version 5's key", [[STORAGE, 'export const LEVELS_KEY = "family-solitaire:levels-2";', 'export const LEVELS_KEY = "family-solitaire:levels";']], [unit("compat-6"), unit("phase-6")]],
  ["Q3 Version 5's level game not carried over", [[STORAGE, "  if (storage.getItem(LEVEL_GAME_KEY) === null) return readOnly(storage, LEVEL_GAME_V5_KEY, (d) => (d?.board === LEVEL_BOARD ? null : checkLevelRecord(d)));", "  if (storage.getItem(LEVEL_GAME_KEY) === null) return null;"]], [unit("compat-6"), browser("phase-6", "carry-over"), offline("z-offline-v5")]],
  ["Q4, Q30 a level Version 5 finished not finished", [[LEVELS, "    if (threeDone(store.boards, level)) store.boards[place(level, LEVEL_BOARD)] = true;\n", ""]], [unit("phase-6"), unit("compat-6"), browser("phase-6", "carry-over")]],
  // ---- Q6: the level board's back ----
  ["Q6 the level board keeps the blue back", [[APP, "  if (current && isLevel() && current.record.board === LEVEL_BOARD && shown.back === DEFAULT_BACK", "  if (false && current && isLevel() && current.record.board === LEVEL_BOARD && shown.back === DEFAULT_BACK"]], [browser("phase-6", "Q5, Q6, Q9")]],
  ["Q6 the level's back replaces a picture back the player chose", [[APP, "current.record.board === LEVEL_BOARD && shown.back === DEFAULT_BACK && (screen", "current.record.board === LEVEL_BOARD && (screen"]], [browser("phase-6", "Q5, Q6, Q9")]],
  // ---- Q13, Q15: the peak line ----
  ["Q13 no peak line", [[APP, "  showPeak(slot);\n", ""]], [browser("phase-6", "Q13, Q15 peaks")]],
  ["Q13 the peak line does not fade", [[APP, "  if (!reduceMotion() && typeof ui.status.animate === \"function\") {", "  if (false) {"]], [browser("phase-6", "in free play the bonus")]],
  ["Q13 the peak line fades with reduced motion", [[APP, "  if (!reduceMotion() && typeof ui.status.animate === \"function\") {", "  if (typeof ui.status.animate === \"function\") {"]], [browser("phase-6", "without fading")]],
  // (second run: the line is cleared by the hint and the questions and also ranked below them in the
  // message line, so a mutation must break both; the first run broke only the ranking, which was not caught)
  ["Q13 a hint or a question does not replace the peak line", [[APP, '  if (peak && row !== "confirm-new-game" && row !== "confirm-restart" && !hint) return', "  if (peak) return"], [APP, '  clearPeak(); // (Phase 6)\n  hint = { kind: "looking" };', '  hint = { kind: "looking" };'], [APP, '    row = "confirm-restart";\n    clearPeak();', '    row = "confirm-restart";']], [browser("phase-6", "a later move, a hint or a question")]],
  // ---- Q16, Q17, Q18: one tap ----
  ["Q16 Use this card back does nothing", [[APP, "  if (!backUnlocked(levelStore, back)) return;\n  chooseStyle({ back });", "  return;"]], [browser("phase-6", "Q16 one tap")]],
  ["Q16 Use this table does nothing", [[APP, "  if (!tableUnlocked(levelStore, table)) return;\n  chooseStyle({ table });", "  return;"]], [browser("phase-6", "Q16 one tap")]],
  ["Q17 Card backs opens Settings at the top", [[APP, "    ui.settings.scrollTop = el.offsetTop - ui.settings.offsetTop;\n", ""]], [browser("phase-6", "Q17 one tap")]],
  ["Q17 Settings' back arrow from Levels goes to the start screen", [[APP, '  else if (screen === "settings" && settingsFrom === "levels") screen = "levels"; // (Phase 6)\n', ""]], [browser("phase-6", "Q17 one tap")]],
  ["Q18 a locked-looking back cannot be chosen", [[APP, "{ checked: shown.back === back, disabled: locked,", "{ checked: shown.back === back, disabled: locked || back.endsWith(\"-4\"),"]], [browser("phase-6", "Q18 one tap")]],
  // ---- Q11: the header's fit ----
  ["Q11 the header's numbers at 12 px under 340 wide", [[CSS, "@media (max-width: 339px) { .level-score:not(:empty) + .score, .level-score:not(:empty) { font-size: 13px; } }", "@media (max-width: 339px) { .level-score:not(:empty) + .score, .level-score:not(:empty) { font-size: 12px; } }"]], [browser("phase-6", "Q11 fit")]],
  ["Q11 the header's numbers too large to fit beside the XP", [[CSS, ".level-score:not(:empty) + .score, .level-score:not(:empty) { font-size: 16px; line-height: 1.15; }", ".level-score:not(:empty) + .score, .level-score:not(:empty) { font-size: 24px; line-height: 1.15; }"]], [browser("phase-6", "Q11 fit")]],
  // ---- Q20, Q21, Q22: the smoother cards ----
  ["Q20 a flat squash in place of the 3D turn", [[MOTION, "    for (const [state, from, to] of [[first, 0, 180], [second, -180, 0]]) {", "    for (const [state, from, to] of [[first, 0, 90], [second, -90, 0]]) {"]], [browser("phase-6", "Q20, Q22 motion")]],
  // (second run: the stepped check now counts a face turned away as shown when its back is visible)
  ["Q20 the hidden face shows through", [[CSS, ".copy-turn { backface-visibility: hidden;", ".copy-turn { backface-visibility: visible;"]], [browser("phase-6", "Q20, Q22 motion"), browser("phase-3", "stepped 8 ms")]],
  ["Q20 no lift", [[MOTION, "  lift: 1.06,", "  lift: 1,"]], [unit("phase-3"), browser("phase-6", "Q20, Q22 motion")]],
  ["Q22 the moving copies not promoted", [[CSS, '.copy-glide, .copy-turn, .copy-shadow, .copy[data-motion="reveal"], .copy[data-motion="undo"] { will-change: transform, opacity; }', ""]], [browser("phase-6", "Q20, Q22 motion")]],
  ["Q22 the court pictures not fetched ahead", [[APP, "  for (const card of [10, 11, 12, 23, 24, 25, 36, 37, 38, 49, 50, 51]) files.push(courtPicture(card));\n", ""]], [browser("phase-6", "Q20, Q22 motion")]],
  ["Q21 Version 5's play timing", [[MOTION, "  play: 300,", "  play: 250,"]], [unit("phase-3"), browser("game", "glides to the waste"), browser("phase-6", "Q20, Q22 motion")]],
  // (second run: the motion test now checks the faces' delays)
  ["Q21 the turn in halves, as Version 5", [[MOTION, "    for (const [state, from, to] of [[first, 0, 180], [second, -180, 0]]) {", "    for (const [state, from, to] of [[first, 0, 180], [second, -180, 0]]) {\n      if (state === second) start += duration / 2;"]], [browser("phase-3", "freed cards turn over"), browser("phase-6", "Q20, Q22 motion")]],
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

const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-6-"));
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
console.log(`Phase 6 fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("phase-6")} && ${unit("compat-6")} && ${unit("phase-3")} && ${browser("phase-6")} && ${browser("phase-3", "C4 animations")} && ${browser("game", "glides to the waste")} && ${offline("z-offline-v5")}`);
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
