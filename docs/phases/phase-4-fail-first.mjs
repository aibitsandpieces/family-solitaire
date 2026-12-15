// Phase 4 (Version 4): fail-first proof for every new and strengthened test. Each mutation is a
// deliberately broken copy of the code (never committed), made in a temporary copy of the repo; the tests
// named for it must fail, and the unmutated copy must pass them first.
// Run from the repo root: node docs/phases/phase-4-fail-first.mjs > docs/phases/phase-4-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = process.cwd();
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-4-"));
const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).trim().split("\n");
for (const f of files) cpSync(join(root, f), join(copy, f));
symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
// (node_modules is a link here, which the .gitignore's "node_modules/" does not match)
execSync("git init -q && echo node_modules >> .git/info/exclude && git add -A", { cwd: copy });
// (Version 1's commit, which the update test takes its files from)
execSync(`git fetch -q ${JSON.stringify(root)} 89f94bb55046253ff3c4ffcc2353f9f3b8eb1866`, { cwd: copy });
execSync(`git fetch -q ${JSON.stringify(root)} 8de7475fd56f3f166d7dd2f223e19292abbff9a9`, { cwd: copy });
// (Version 3's commit: the Classic, compat and update tests take its files from it)
execSync(`git fetch -q ${JSON.stringify(root)} 4faf33ec34fde956bf1414973432a37df61f8d4c`, { cwd: copy });
const stage = () => execSync("git add -A", { cwd: copy });

const unit = (name) => `node --test --test-timeout=200000 test/unit/${name}.test.mjs`;
const browser = (name, grep = "") => `npx playwright test test/browser/${name}.spec.mjs --project game --no-deps --reporter=line --global-timeout=300000${grep ? ` -g "${grep}"` : ""}`;
const offline = (name) => `npx playwright test test/browser/${name}.spec.mjs --project "offline app" --no-deps --reporter=line --global-timeout=300000`;
const CSS = "public/css/app.css";
const APP = "public/js/app.js";
const CARDS = "public/js/cards.js";
const STORAGE = "public/js/storage.js";
const WORDS = "public/js/words.js";
const SCRIPT = "scripts/extract-courts.mjs";
const BUILD_SW = "scripts/build-sw.mjs";
const KS = "public/vendor/vector-playing-cards@861b338/ks.svg";
const QH = "public/vendor/cardmeister@0ce99ba/qh.svg";
const GUIDE = "/mnt/user-data/uploads/dfccdaaa-image.png"; // the owner's Compact screenshot (only ever in the copy)
const guide = (() => {
  try {
    return readFileSync(GUIDE);
  } catch {
    return null;
  }
})();

// [name, [[file, from, to], ...], commands]; from null adds the file (to: its bytes)
const MUTATIONS = [
  ["1 a court file changed after the script made it", [[QH, "</svg>", "<rect width=\"9\" height=\"9\"/></svg>"]], [unit("courts")]],
  ["1 an ace in a deck's folder", [[ "public/vendor/vector-playing-cards@861b338/as.svg", null, "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1 1\"/>\n"]], [unit("courts")]],
  ["1 the script reads a file from CardMeister's revk folder", [[SCRIPT, "      \"package.json\": \"0c4e75489da917f92f078d787fdc4647c434891432c0182dae4ea51510c0f52c\",", "      \"package.json\": \"0c4e75489da917f92f078d787fdc4647c434891432c0182dae4ea51510c0f52c\",\n      \"revk/index.html\": \"0000000000000000000000000000000000000000000000000000000000000000\","]], [unit("courts")]],
  ["1 a picture with a style attribute and a link out", [[KS, "<path ", "<path style=\"fill:red\" href=\"https://example.invalid/x\" "]], [unit("courts")]],
  ["1 the game asks for the wrong court's file", [[CARDS, "${\"jqk\"[(card % 13) - 10]}${\"cdhs\"[Math.floor(card / 13)]}.svg", "${\"jqk\"[(card % 13) - 10]}${\"cdsh\"[Math.floor(card / 13)]}.svg"]], [unit("courts"), browser("phase-4", "twelve courts")]],
  ["1 a deck far too heavy", [[KS, "</svg>", `${" ".repeat(400_000)}</svg>`]], [unit("courts")]],
  ["1 the picture over the corner index", [[CARDS, "export const PICTURE = { x: 6, y: 48, w: 88, h: 96 };", "export const PICTURE = { x: 6, y: 30, w: 88, h: 96 };"]], [browser("table-shape", "412x915, classic with the modern")]],
  ["1 a court picture from another site", [[CARDS, "  traditional: \"vendor/vector-playing-cards@861b338\",", "  traditional: \"https://cards.invalid/vpc\","]], [browser("phase-4", "Settings, both decks")]],
  ["2 Compact by default", [[STORAGE, "  return { version: 1, layout: \"classic\", deck: \"modern\" };", "  return { version: 1, layout: \"compact\", deck: \"modern\" };"]], [unit("phase-4"), browser("phase-4", "Classic and Modern until")]],
  ["2 the look not checked field by field", [[STORAGE, "  if (!hasExactKeys(data, [\"version\", \"layout\", \"deck\"])) return null;\n  if (data.version !== 1 ||", "  if (typeof data !== \"object\" || data === null) return null;\n  if ("]], [unit("phase-4"), browser("phase-4", "corrupt or unknown look")]],
  ["2 a choice is not saved", [[APP, "  look = next;\n  saveLook(storage, look);", "  look = next;"]], [browser("phase-4", "Classic and Modern until")]],
  ["2 the look written at every start", [[APP, "buildTable();\nsetWords();\napplyLook();", "buildTable();\nsetWords();\napplyLook();\nsaveLook(storage, look);"]], [browser("phase-4", "Classic and Modern until"), offline("z-offline-v3")]],
  ["2 the look read again while a game is open", [[APP, "function render() {\n", "function render() {\n  look = loadLook(storage);\n  applyLook();\n"]], [browser("phase-4", "never changed mid-game")]],
  ["2 the radio does not cover its choice", [[CSS, ".choice input { position: absolute; inset: 0; width: 100%; height: 100%;", ".choice input { position: absolute; inset: 0; width: 20px; height: 20px;"]], [browser("phase-4", "every choice is at least 44")]],
  ["2 the Settings words changed", [[WORDS, "  compact: \"Compact\",", "  compact: \"Compact layout\","]], [unit("phase-4")]],
  ["3 the box at 58 per cent", [[CSS, "  --box-at: 0.62;", "  --box-at: 0.58;"]], [unit("phase-4"), browser("phase-4", "the box's middle at 62")]],
  ["3 Compact sideways too", [[CSS, "/* Compact (Phase 4), upright and on a computer; sideways it is Classic's layout */\n@media not all and (max-height: 539px) and (min-width: 560px) {", "/* Compact (Phase 4), upright and on a computer; sideways it is Classic's layout */\n@media all {"]], [unit("phase-4"), browser("phase-4", "on short phones")]],
  // (A first run also tried "Compact allowed into the panel" (--below 0): not caught, and it cannot be: at
  // 62 per cent the room under the box is always more than the panel's height (0.38 of the screen less
  // half the box, at least 120 px down to 400 px high, against a panel of 90 to 121), so that limit is
  // a guard that no agreed size reaches. The limit that short phones do reach is the top one.)
  ["3 Compact allowed above the line", [[CSS, "    --block-top: max(0px, round(down, min(var(--vh) * var(--box-at)", "    --block-top: max(-100px, round(down, min(var(--vh) * var(--box-at)"]], [browser("phase-4", "on short phones")]],
  ["3 Classic moved by the shorter panel", [[CSS, "  --room: 142px;", "  --room: 121px;"]], [unit("phase-4"), browser("phase-4", "exactly Version 3's")]],
  ["4 the info line back", [[CSS, "  --panel: 121px;", "  --panel: 142px;"]], [unit("phase-4"), browser("phase-4", "no info line")]],
  ["4 the undo count shown as the hints", [[APP, "    [\"undos\", STATS.undos, String(deal.record.undos)],", "    [\"undos\", STATS.undos, String(deal.record.hints)],"]], [browser("phase-4", "This deal"), browser("game", "undo takes back")]],
  ["5 the icons read out", [[APP, "  svg.setAttribute(\"aria-hidden\", \"true\");\n  svg.setAttribute(\"focusable\", \"false\");\n  svg.dataset.icon = name;", "  svg.setAttribute(\"focusable\", \"false\");\n  svg.dataset.icon = name;"]], [browser("phase-4", "line icon above")]],
  ["5 the icon beside the words", [[CSS, "white-space: nowrap; display: flex; flex-direction: column; align-items: center;", "white-space: nowrap; display: flex; flex-direction: row; align-items: center;"]], [browser("phase-4", "line icon above")]],
  ["5 Undo first again", [["public/index.html", "          <button type=\"button\" id=\"new-game\" class=\"action\"></button>\n          <button type=\"button\" id=\"hint-button\" class=\"action\"></button>\n          <button type=\"button\" id=\"undo-five\" class=\"action\"></button>\n          <button type=\"button\" id=\"undo\" class=\"action\"></button>", "          <button type=\"button\" id=\"undo\" class=\"action\"></button>\n          <button type=\"button\" id=\"undo-five\" class=\"action\"></button>\n          <button type=\"button\" id=\"hint-button\" class=\"action\"></button>\n          <button type=\"button\" id=\"new-game\" class=\"action\"></button>"]], [browser("phase-4", "line icon above")]],
  ["6 Version 4 writes into Version 3's prefs key", [[STORAGE, "export const LOOK_KEY = \"family-solitaire:look\";", "export const LOOK_KEY = \"family-solitaire:prefs\";"]], [unit("compat")]],
  ["6 the Traditional pictures left out of the offline cache", [[BUILD_SW, "  return out.filter((p) => p !== SW_FILE).sort(byPath);", "  return out.filter((p) => p !== SW_FILE && !p.includes(\"vector-playing-cards@\")).sort(byPath);"]], [offline("z-offline-v3")]],
  ["C10 the app still called \"Family solitaire\"", [["public/manifest.webmanifest", "  \"name\": \"Solitaire\",\n  \"short_name\": \"Solitaire\",", "  \"name\": \"Family solitaire\",\n  \"short_name\": \"Solitaire\","]], [unit("phase-4")]],
  ["C10 the short name not changed", [["public/manifest.webmanifest", "  \"short_name\": \"Solitaire\",", "  \"short_name\": \"Family solitaire\","]], [unit("phase-4")]],
  ["C10 the installed app made a different app (a new id)", [["public/manifest.webmanifest", "  \"id\": \"./\",", "  \"id\": \"./solitaire\","]], [unit("phase-4")]],
  ["C10 the page's title left behind", [["public/index.html", "<title>Solitaire</title>", "<title>Family solitaire</title>"]], [unit("phase-4")]],
  ["C6 the owner's screenshot committed", [["docs/phases/phase-4-screens/compact-guide.png", null, guide]], [unit("phase-4")]],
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
console.log(`Phase 4 fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("courts")} && ${unit("phase-4")} && ${unit("compat")} && ${browser("phase-4")} && ${browser("table-shape", "412x915")} && ${browser("game", "undo takes back")} && ${offline("z-offline-v3")}`);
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
    if (changes.some(([f]) => f.startsWith("public/") || f === BUILD_SW)) execSync("node scripts/build-sw.mjs", { cwd: copy, stdio: "ignore" });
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
