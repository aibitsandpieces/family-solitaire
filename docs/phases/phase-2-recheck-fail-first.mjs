// Phase 2, after the re-check (R1, R2): fail-first proof for the tests added. As
// phase-2-fix-1-fail-first.mjs, in a temporary copy of the repo.
// Run from the repo root: node docs/phases/phase-2-recheck-fail-first.mjs > docs/phases/phase-2-recheck-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = process.cwd();
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-2-recheck-"));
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
  ["R1 the finished screen's Statistics stays on while a deal waits", [[APP, "  ui.buttons.finishedStats.disabled = dealing; // (re-check R1) off while a deal waits, as New deal is\n", ""]], [browser("phase-2-fixes", "Statistics is off")]],
  ["R1 opening Statistics leaves the waiting deal", [[APP, "  cancelWaitingDeal(); // leaving for Statistics drops a deal still waiting for the list\n", ""]], [browser("phase-2-fixes", "drops the deal")]],
  ["R2 the score store remembers only the last game", [[STATS, "counted: [...scores.counted, record.id].slice(-COUNTED_KEPT) };", "counted: [record.id] };"]], [unit("stats")]],
  ["R2 the guard looks only at the last id", [[STATS, "  if (!counts(record) || scores.counted.includes(record.id)) return scores;", "  if (!counts(record) || scores.counted.at(-1) === record.id) return scores;"]], [unit("stats")]],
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
console.log(`Phase 2 re-check fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("stats")} && ${browser("phase-2-fixes", "re-check R1")}`);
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
