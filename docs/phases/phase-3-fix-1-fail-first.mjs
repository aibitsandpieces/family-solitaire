// Phase 3 fix round (after the fresh review of Version 3): fail-first proof for every new and
// strengthened test of the round. As phase-3-fail-first.mjs, in a temporary copy of the repo.
// Run from the repo root: node docs/phases/phase-3-fix-1-fail-first.mjs > docs/phases/phase-3-fix-1-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = process.cwd();
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-3-fix-1-"));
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
const STORAGE = "public/js/storage.js";
const WORDS = "public/js/words.js";

// [name, [[file, from, to], ...], commands]; from null adds the file (to: its bytes)
const MUTATIONS = [
  ["1 the gliding copies made first, under the turning ones", [[MOTIONJS, "    for (const make of [...turns, ...glides]) make();", "    for (const make of [...glides, ...turns]) make();"]], [browser("phase-3", "drawn above")]],
  ["2 no pictures at all (the shape test must not pass emptily)", [[MOTIONJS, "    if (view.reduced() || typeof Element.prototype.animate !== \"function\" || steps.length === 0) return 0;", "    if (true) return 0;"]], [browser("table-shape", "412x915")]],
  ["3 an empty place has no copy while its card is away", [[MOTIONJS, "    if (to <= from || state.kind === \"turning\") return;", "    if (to <= from || state.kind === \"turning\" || state.kind === \"empty\") return;"]], [browser("phase-3", "stepped 8 ms")]],
  ["3 a turning place also keeps a clear copy", [[MOTIONJS, "        change(key, at, TURNING);", "        change(key, at, EMPTY);"]], [browser("phase-3", "stepped 8 ms")]],
  ["3 the copies are never taken away", [[MOTIONJS, "    view.layer.replaceChildren();\n", ""]], [browser("phase-3", "after quick taps")]],
  ["4 a taller slim panel", [[CSS, "  :root { --strip-h: 48px; --panel: 90px;", "  :root { --strip-h: 48px; --panel: 98px;"]], [browser("table-shape", "360x356")]],
  ["5 no smallest tier for the buttons", [[CSS, "@media (max-width: 359px) { .actions { gap: 6px; } .action { font-size: 13px; padding: 0; } }\n", ""]], [browser("phase-3", "one line")]],
  ["6 Undo works behind a question", [[APP, "  if (!inProgress() || current.game.moves.length === 0 || row !== \"normal\") return;", "  if (!inProgress() || current.game.moves.length === 0) return;"]], [browser("phase-3", "do nothing while a question")]],
  ["7 a resize leaves the pictures running", [[APP, "window.addEventListener(\"resize\", () => motion.finishAll());\n", ""]], [browser("phase-3", "size ends the pictures")]],
  ["8 Hint on while a deal waits", [[APP, " || hint?.kind === \"lost\" || dealing;", " || hint?.kind === \"lost\";"]], [browser("phase-3", "do nothing while a question")]],
  ["9 the slim finished row with no room to spare", [[CSS, "  body[data-screen=\"finished\"] .panel { padding: 5px 10px; }\n  body[data-screen=\"finished\"] .status { height: 30px; font-size: 13px; line-height: 15px; white-space: normal; }", "  body[data-screen=\"finished\"] .status { height: 32px; font-size: 13px; line-height: 16px; white-space: normal; }"]], [browser("phase-3", "2 px to spare")]],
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
console.log(`Phase 3 fix round fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${browser("phase-3")} && ${browser("table-shape", "412x915|360x356")}`);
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
