// Phase 1, after the fresh review: fail-first proof for every new or strengthened test. As
// phase-1-fail-first.mjs: each mutation changes a temporary copy of the repo (never the repo itself),
// rebuilds the service worker list there when a file in public/ changed, runs the tests that should
// catch it and records whether they failed. A mutation may make several changes, in one or more files.
// Run from the repo root: node docs/phases/phase-1-fix-1-fail-first.mjs > docs/phases/phase-1-fix-1-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = process.cwd();
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-fix-1-"));
const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).trim().split("\n");
for (const f of files) cpSync(join(root, f), join(copy, f));
symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));

const unit = (name) => `node --test --test-timeout=200000 test/unit/${name}.test.mjs`;
const browser = (name, grep = "") => `npx playwright test test/browser/${name}.spec.mjs --project game --no-deps --reporter=line --global-timeout=200000${grep ? ` -g "${grep}"` : ""}`;
const CSS = "public/css/app.css";
const APP = "public/js/app.js";

// [name, [[file, from, to], ...], commands]
const MUTATIONS = [
  ["1 the sideways layout's sizes are never used", [[CSS, "@media (max-height: 539px) and (min-width: 560px) {\n  :root {", "@media (max-height: 1px) and (min-width: 560px) {\n  :root {"]],
    [browser("table-shape", "915x412|800x360"), browser("review-fixes", "short and sideways")]],
  ["1 the table is never put on the left", [[CSS, "@media (max-height: 539px) and (min-width: 560px) {\n  .layout { max-width: none; }", "@media (max-height: 1px) and (min-width: 560px) {\n  .layout { max-width: none; }"]],
    [browser("table-shape", "915x412|800x360"), browser("review-fixes", "short and sideways")]],
  ["1 no smallest size for the cards", [[CSS, "max(var(--pitch-min), round(down,", "max(0px, round(down,"]], [browser("review-fixes", "short and sideways")]],
  ["1 the side column's message card takes the height of its words", [[CSS, ".panel { grid-area: panel; height: auto; max-width: none; width: auto; align-self: stretch; }", ".panel { grid-area: panel; height: auto; max-width: none; width: auto; }"]],
    [browser("table-shape", "915x412|800x360")]],
  ["2 without the list a random deal is dealt (the bug found)", [[APP, "  const ready = !fromList || (await loadDeals());", "  await loadDeals();\n  const ready = true;"], [APP, "  startDeal(fromList ? nextListedDeal() :", "  startDeal(fromList && deals ? nextListedDeal() :"]],
    [browser("review-fixes", "cannot be loaded")]],
  ["2 the list is never asked for again after a failure", [[APP, "      dealsLoading = null;\n      return ok;", "      if (ok) dealsLoading = null;\n      return ok;"]], [browser("review-fixes", "cannot be loaded")]],
  ["2 the failure is not said", [[APP, '    dealState = "failed";\n    row', '    dealState = "";\n    row']], [browser("review-fixes", "cannot be loaded")]],
  ["3 pull-to-refresh is left on", [[CSS, "background: var(--bg); overscroll-behavior: none; }", "background: var(--bg); }"]], [browser("review-fixes", "pull-to-refresh")]],
  ["4 a second tap on Play deals again", [[APP, "  if (dealing) return; // a second tap while the list is on its way is ignored\n", ""], [APP, "    ui.play.disabled = dealing;", "    ui.play.disabled = false;"]],
    [browser("review-fixes", "two quick taps")]],
  ["4 the list is waited for a minute", [[APP, "export const DEALS_WAIT_MS = 10_000;", "export const DEALS_WAIT_MS = 60_000;"]], [browser("review-fixes", "never comes")]],
  ["5 the statistics kept in memory are added to", [[APP, "  const fresh = loadStats(storage);\n  stats = addGame(fresh", "  const fresh = stats;\n  stats = addGame(fresh"]], [browser("review-fixes", "another tab")]],
  ["6 the hint's worker is made at the first hint", [[APP, '  if (screen === "game" && inProgress()) solverWorker();\n', ""]], [browser("hint", "worker is made")]],
  ["7 the old words for a deal that cannot be won", [["public/js/words.js", 'lost: "This deal cannot be won from here.",', 'lost: "This deal can no longer be won.",']], [unit("words"), browser("hint", "cannot be won")]],
  ["8 \"This deal can be won.\" for any listed number", [[APP, "record.fromList === true", "deals?.includes(record.deal) === true"]], [browser("review-fixes", "picked from the list")]],
  ["8 new games are saved without fromList", [["public/js/storage.js", "  return { version: 2, id, deal, moves: [], undos: 0, hints: 0, result: null, fromList: Boolean(fromList) };", "  return { version: 1, id, deal, moves: [], undos: 0, hints: 0, result: null };"]],
    [unit("review-fixes"), browser("review-fixes", "picked from the list")]],
  ["8 a version 1 save is turned into version 2 on load", [["public/js/storage.js", "  if (data.version === 2) record.fromList = data.fromList;", "  record.version = 2;\n  record.fromList = data.fromList ?? false;"]], [unit("review-fixes"), unit("storage")]],
  ["9 Continue forgets the hint's row", [[APP, "    // the More row and confirms close on leaving; a \"cannot be won\" hint comes back with its row\n    row = hint?.kind === \"lost\" ? \"hint-lost\" : \"normal\";", "    row = \"normal\";"]], [browser("hint", "Back and then Continue")]],
  ["10 \"Scroll down for more.\" never shows", [[APP, "  ui.panelMore.hidden = !more;", "  ui.panelMore.hidden = true;"]], [browser("review-fixes", "longer than the card")]],
  ["10 \"Scroll down for more.\" stays after scrolling to the end", [[APP, "box.scrollTop + box.clientHeight < box.scrollHeight - 1", "box.scrollTop >= 0"]], [browser("review-fixes", "longer than the card")]],
  ["11 the start screen's header is 48 px again", [[CSS, 'body[data-screen="start"] .head { height: 56px; }', ""]], [browser("table-shape", "412x915")]],
  ["12 the shipped licence differs", [["public/LICENSE.txt", "GNU GENERAL PUBLIC LICENSE", "GNU GENERAL PUBLIC LICENCE"]], [unit("review-fixes")]],
  ["12 the Licences page links the licence on another site", [["public/licences.html", '<a href="LICENSE.txt">the licence</a>', '<a href="https://www.gnu.org/licenses/gpl-3.0.html">the licence</a>']], [unit("review-fixes")]],
  ["13 a start switch sets no start-screen mark", [["public/js/updates.js", "if (canSwitchAtStart()) useNow();", "if (canSwitchAtStart()) useNow({ start: false });"]], [unit("app-updates")]],
  ["16 the solver takes any limit", [["public/js/solver.js", "  if (!(Number.isInteger(limit) && limit >= 0 && limit <= SIZE / 2)) throw new RangeError(String(limit));\n", ""]], [unit("review-fixes")]],
  ["17 the card's copy is never removed", [[APP, "  animation.onfinish = () => flyer.remove();\n  animation.oncancel = () => flyer.remove();", ""]], [browser("game", "moves to the waste")]],
  ["17 the card's move takes 400 ms", [[APP, "export const FLY_MS = 150;", "export const FLY_MS = 400;"]], [browser("game", "moves to the waste")]],
  ["18 a late hint is shown after a move", [[APP, "if (mine !== hintAsk || !inProgress()) return; // the player moved meanwhile", "if (!inProgress()) return;"]], [browser("hint", "cancels it")]],
  ["20 the cards are measured with a fallback font (Inter 700 missing)", [[CSS, 'url("../vendor/inter@5.3.1/inter-latin-700-normal.woff2")', 'url("../vendor/inter@5.3.1/missing-700.woff2")']], [browser("table-shape", "412x915")]],
  ["21 the cover table does not match the places", [["public/js/deal.js", "    out[3 + q] = [9 + 3 * p + k, 10 + 3 * p + k];", "    out[3 + q] = [9 + 3 * p + k, 11 + 3 * p];"]], [unit("review-fixes")]],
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
console.log(`Phase 1 fix round 1 fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("review-fixes")} && ${browser("review-fixes")} && ${browser("hint")} && ${browser("table-shape", "915x412|800x360|412x915")} && ${browser("game", "moves to the waste")}`);
console.log(`baseline (unmutated copy, the new and strengthened tests): exit ${base.code}\n`);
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
    if (changes.some(([f]) => f.startsWith("public/"))) execSync("node scripts/build-sw.mjs", { cwd: copy, stdio: "ignore" });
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
}
rmSync(copy, { recursive: true, force: true });
console.log(`\n${allCaught ? "Every mutation was caught by the tests named for it." : "SOME MUTATIONS WERE NOT CAUGHT."}`);
process.exit(allCaught ? 0 : 1);
