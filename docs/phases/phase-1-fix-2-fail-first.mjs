// Phase 1, second fix round (after the targeted re-check): fail-first proof for every new or strengthened
// test. As
// phase-1-fail-first.mjs: each mutation changes a temporary copy of the repo (never the repo itself),
// rebuilds the service worker list there when a file in public/ changed, runs the tests that should
// catch it and records whether they failed. A mutation may make several changes, in one or more files.
// Run from the repo root: node docs/phases/phase-1-fix-2-fail-first.mjs > docs/phases/phase-1-fix-2-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = process.cwd();
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-fix-2-"));
const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).trim().split("\n");
for (const f of files) cpSync(join(root, f), join(copy, f));
symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));

const unit = (name) => `node --test --test-timeout=200000 test/unit/${name}.test.mjs`;
const browser = (name, grep = "") => `npx playwright test test/browser/${name}.spec.mjs --project game --no-deps --reporter=line --global-timeout=200000${grep ? ` -g "${grep}"` : ""}`;
const CSS = "public/css/app.css";
const APP = "public/js/app.js";

// [name, [[file, from, to], ...], commands]
const MUTATIONS = [
  ["A a cancelled deal goes on when the list comes", [[APP, "  if (ticket !== dealTicket) return; // cancelled meanwhile: nothing changes\n", ""]], [browser("review-fixes", "Keep playing cancels")]],
  ["A cancelling does nothing", [[APP, "  if (!dealing) return;\n  dealTicket += 1;\n  dealing = false;\n  dealState = \"\";", "  return;"]], [browser("review-fixes", "Keep playing cancels")]],
  ["A no words while a deal waits on the game screen", [[APP, '  if (dealing) return { key: "deal-loading", text: DEALS.loading };\n', ""]], [browser("review-fixes", "Keep playing cancels")]],
  ["A the confirm button stays on while a deal waits", [[APP, "  ui.buttons.confirmYes.disabled = dealing;\n", ""]], [browser("review-fixes", "Keep playing cancels")]],
  ["A Try again beside a game in progress", [[APP, '    ui.dealRetry.hidden = dealState !== "failed" || inProgress();', '    ui.dealRetry.hidden = dealState !== "failed";']], [browser("review-fixes", "Try again is never offered")]],
  ["A Continue keeps the failure's words", [[APP, '    dealState = ""; // a failed list\'s words go; Try again is only for a start with no game in progress\n', ""]], [browser("review-fixes", "Try again is never offered")]],
  ["B no rule for very short upright screens", [[CSS, "@media (max-height: 529px) and (max-width: 559px) { :root { --panel-h: 128px; --pile: 1.4; } }", ""]], [browser("table-shape", "360x500")]],
  ["B piles 1.2 times a peak card (the stock under 44 px)", [[CSS, "--panel-h: 128px; --pile: 1.4; } }", "--panel-h: 128px; --pile: 1.2; } }"]], [browser("table-shape", "360x500")]],
  ["D the statistics are always taken from storage", [[APP, "  return fresh.free.played >= stats.free.played ? fresh : stats;", "  return fresh;"]], [browser("review-fixes", "storage (full|blocked)")]],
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
console.log(`Phase 1 fix round 2 fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${browser("review-fixes")} && ${browser("table-shape", "360x500")}`);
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
