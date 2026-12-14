// Phase 1 fail-first proof: every new test is shown to fail against a deliberately broken copy of the
// code. Each mutation changes one thing in a temporary copy of the repo (never in the repo itself),
// rebuilds the service worker list there when a file in public/ changed (so a failure comes from the
// broken behaviour, not from a stale list), runs the tests that should catch it, and records whether
// they failed. Run from the repo root: node docs/phases/phase-1-fail-first.mjs > docs/phases/phase-1-fail-first.log
import { execSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = process.cwd();
const copy = mkdtempSync(join(tmpdir(), "family-solitaire-fail-first-"));
const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).trim().split("\n");
for (const f of files) cpSync(join(root, f), join(copy, f));
symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));

const unit = (name) => `node --test --test-timeout=200000 test/unit/${name}.test.mjs`;
const browser = (name, project = "game") => `npx playwright test test/browser/${name}.spec.mjs --project "${project}" --no-deps --reporter=line --global-timeout=200000`;

// [name, file, from, to, commands]
const MUTATIONS = [
  ["C1 the king and the ace do not go round", "public/js/deal.js", "return d === 1 || d === 12;", "return d === 1;", [unit("rules"), browser("game")]],
  ["C1 a covered card counts as face up when one covering card is gone", "public/js/rules.js", "COVERED_BY[slot].every((c) => this.isCleared(c))", "COVERED_BY[slot].some((c) => this.isCleared(c)) || COVERED_BY[slot].length === 0", [unit("rules"), browser("game")]],
  ["C1 the game is never lost", "public/js/rules.js", 'if (this.turned === STOCK_COUNT && this.playableSlots().length === 0) return "lost";', "", [unit("rules"), browser("game")]],
  ["C1 the stock turns without moving its card to the waste", "public/js/rules.js", "this.waste.push(this.layout.stock[this.turned]);", "", [unit("rules"), browser("game")]],
  ["C1 undo takes back two moves", "public/js/rules.js", "const moves = this.moves.slice(0, -1);", "const moves = this.moves.slice(0, -2);", [unit("rules"), browser("game")]],
  ["C1 the card moves to the waste in 400 ms", "public/js/app.js", "export const FLY_MS = 150;", "export const FLY_MS = 400;", [browser("game")]],
  ["C1 the card moves even when the device asks for reduced motion", "public/js/app.js", "if (reduceMotion() || typeof", "if (typeof", [browser("game")]],
  ["C2 the shuffle stops one place early", "public/js/deal.js", "for (let i = 51; i > 0; i -= 1) {", "for (let i = 51; i > 1; i -= 1) {", [unit("deals")]],
  ["C2 the first waste card is taken from the stock's place", "public/js/deal.js", "return { peak: cards.slice(0, 28), waste: cards[28], stock: cards.slice(29) };", "return { peak: cards.slice(0, 28), waste: cards[51], stock: cards.slice(28, 51) };", [unit("deals")]],
  ["C2 the solver tries the stock before the peak cards", "public/js/solver.js", "    for (let s = 0; s < PEAK_COUNT; s += 1) {\n      if ((cleared & BIT[s]) !== 0 || (cleared & COVER_MASK[s]) !== COVER_MASK[s]) continue;", "    if (turned < STOCK_COUNT && steps % 2 === 0) {\n      line.push(TURN);\n      if (dfs(cleared, turned + 1, stockRanks[turned])) return true;\n      line.pop();\n    }\n    for (let s = 0; s < PEAK_COUNT; s += 1) {\n      if ((cleared & BIT[s]) !== 0 || (cleared & COVER_MASK[s]) !== COVER_MASK[s]) continue;", [unit("deals")]],
  ["C2 the solver forgets the waste rank in its states (wrong proofs)", "public/js/solver.js", "if (!addKey((cleared * 24 + turned) * 13 + waste)) return false;", "if (!addKey(cleared * 24 + turned)) return false;", [unit("deals"), unit("hints")]],
  ["C2 reaching the limit is reported as lost", "public/js/solver.js", 'return { status: hitLimit ? "unknown" : "lost", line: null, steps };', 'return { status: "lost", line: null, steps };', [unit("deals")]],
  ["C2 the easy rule needs only 50 wins", "public/js/solver.js", "export const EASY = { playouts: 200, wins: 100, seedOffset: 1_000_000 };", "export const EASY = { playouts: 200, wins: 50, seedOffset: 1_000_000 };", [unit("deals")]],
  ["C2 a deal that is not easy slips into the list", "public/data/deals.json", "    6, 7, 9, 11,", "    2, 6, 7, 9, 11,", [unit("deals")]],
  ["C2 with winnable deals only off the list is still used", "public/js/app.js", "if (prefs.winnableOnly && deals.length > 0) {", "if (deals.length > 0) {", [browser("game")]],
  ["C2 a deal from the list does not say it can be won", "public/js/app.js", 'return { key: "can-win", text: `${GAME.canWin} ${GAME.prompt}` };', 'return { key: "prompt", text: GAME.prompt };', [browser("game")]],
  ["C2 the CI no longer checks the whole deal list", ".github/workflows/ci.yml", "      - run: npm run deals:check", "      - run: echo skipped", [unit("ci")]],
  ["C3 the hint is the solver's second move", "public/js/solver-worker.js", "result.line.length > 0 ? result.line[0] : null", "result.line.length > 1 ? result.line[1] : null", [unit("hints"), browser("hint")]],
  ["C3 a proved loss is shown as no hint", "public/js/app.js", '    hint = { kind: "lost" };\n    row = "hint-lost";', '    hint = { kind: "none" };', [browser("hint")]],
  ["C3 an undecided search is shown as a loss", "public/js/app.js", '  } else {\n    hint = { kind: "none" };\n  }', '  } else {\n    hint = { kind: "lost" };\n    row = "hint-lost";\n  }', [browser("hint")]],
  ["C3 a late hint is shown after the player has moved", "public/js/app.js", "if (mine !== hintAsk || !inProgress()) return; // the player moved meanwhile", "if (!inProgress()) return;", [browser("hint")]],
  ["C3 a hint press is not counted", "public/js/app.js", "  current.record.hints += 1;\n  save();", "  save();", [browser("hint")]],
  ["C4 a saved result is not checked against the moves", "public/js/storage.js", 'if (data.result === "won" && status !== "won") return null;', "", [unit("storage")]],
  ["C4 negative undo counts are accepted", "public/js/storage.js", "const isCount = (n) => Number.isSafeInteger(n) && n >= 0;", "const isCount = (n) => Number.isSafeInteger(n);", [unit("storage")]],
  ["C4 the saved game keeps unknown fields", "public/js/storage.js", 'if (!hasExactKeys(data, ["version", "id", "deal", "moves", "undos", "hints", "result"])) return null;', 'if (data === null || typeof data !== "object") return null;', [unit("storage"), browser("saving")]],
  ["C4 undo is not counted", "public/js/app.js", "  current.record.undos += 1;\n", "", [browser("game"), browser("saving")]],
  ["C4 Give up needs no confirm", "public/js/app.js", 'b.giveUp.addEventListener("click", () => {\n  row = "confirm-give-up";', 'b.giveUp.addEventListener("click", () => {\n  giveUp();\n  row = "finished";', [browser("game")]],
  ["C4 New deal needs no confirm", "public/js/app.js", 'b.newDeal.addEventListener("click", () => {\n  row = "confirm-new-deal";', 'b.newDeal.addEventListener("click", () => {\n  newDeal();\n  row = "normal";', [browser("game")]],
  ["C4 the back arrow loses the game", "public/js/app.js", "  if (screen === \"stats\") screen = statsFrom;\n  else screen = \"start\";", "  if (screen === \"stats\") screen = statsFrom;\n  else {\n    screen = \"start\";\n    current = null;\n  }", [browser("saving")]],
  ["C5 a game is counted again on every reload", "public/js/stats.js", "if (!counts(record) || stats.lastCounted === record.id) return stats;", "if (!counts(record)) return stats;", [unit("stats"), browser("saving")]],
  ["C5 a win with hints counts as clean", "public/js/stats.js", "if (record.hints === 0 && record.undos === 0) g.wonClean += 1;", "if (record.undos === 0) g.wonClean += 1;", [unit("stats"), browser("saving")]],
  ["C5 fewest moves keeps the largest", "public/js/stats.js", "Math.min(g.fewestMoves, record.moves.length)", "Math.max(g.fewestMoves, record.moves.length)", [unit("stats")]],
  ["C5 a game given up is not counted", "public/js/app.js", '  current.record.result = "gave-up";\n  hint = null;\n  hintAsk += 1;\n  message = null;\n  save();\n  countIfFinished();', '  current.record.result = "gave-up";\n  hint = null;\n  hintAsk += 1;\n  message = null;\n  save();', [browser("saving")]],
  ["C5 a game ended before the page closed is never counted", "public/js/app.js", "  countIfFinished(); // a game that ended just before the page closed is counted now (never twice)", "", [browser("saving")]],
  ["C6 the message card grows with its text, moving the table", "public/css/app.css", "  flex: none; height: var(--panel-h); overflow-y: auto;", "  flex: none; height: auto; overflow-y: auto;", [browser("table-shape")]],
  ["C6 a cleared card's place collapses", "public/css/app.css", '.slot[data-face="gone"] { visibility: hidden; }', '.slot[data-face="gone"] { visibility: hidden; height: 0; }', [browser("table-shape")]],
  ["C6 the Licences link is a small target", "public/css/app.css", ".foot-link { min-height: 44px; min-width: 44px;", ".foot-link { min-height: 20px; min-width: 20px;", [browser("table-shape")]],
  ["C6 the rank is drawn too small", "public/js/cards.js", "export const RANK_SIZE = 56;", "export const RANK_SIZE = 44;", [browser("table-shape")]],
  ["C6 the suit is drawn too small", "public/js/cards.js", "export const SUIT_SIZE = 52;", "export const SUIT_SIZE = 44;", [browser("table-shape")]],
  ["C6 the table is wider than the phone", "public/css/app.css", "round(down, (min(100vw, 744px) - 12px) / 10, 1px),", "round(down, (min(100vw, 744px) + 40px) / 10, 1px),", [browser("table-shape")]],
  ["C7 the worker list is out of date", "public/sw.js", "const PREFIX = \"family-solitaire-\";", "const PREFIX = \"family-solitaire-\"; // edited by hand", [unit("app-sw")], { noSw: true }],
  ["C7 the worker does not serve its cache", "public/sw.js", "    const kept = await cache.match(key);\n    if (kept) return kept;", "    const kept = null;", [unit("app-sw"), browser("z-offline-play", "offline app")]],
  ["C7 the worker takes over without being asked", "public/sw.js", 'if (event.data === "use-now") event.waitUntil(self.skipWaiting());', "event.waitUntil(self.skipWaiting());", [unit("app-sw")]],
  ["C7 the update is offered during a game (the offer moved out of the start screen and shown whenever ready)", "public/js/app.js", 'ui.updateOffer.hidden = !ready || screen !== "start";', "ui.updateOffer.hidden = !ready;", [browser("z-offline-update", "offline app")],
    { also: [["public/index.html", '      <div id="update-offer" class="offer" data-state="" hidden>', '      </section><section>\n      <div id="update-offer" class="offer" data-state="" hidden>']] }],
  ["C7 a waiting version is switched to at start with a game in progress", "public/js/app.js", 'canSwitchAtStart: () => screen === "start" && !inProgress(),', "canSwitchAtStart: () => true,", [browser("z-offline-update", "offline app")]],
  ["C7 updates ignore the agreed moment", "public/js/updates.js", "if (canSwitchAtStart()) useNow({ start: false });", "useNow({ start: false });", [unit("app-updates")]],
  ["C7 the manifest has another name", "public/manifest.webmanifest", '"name": "Family solitaire",', '"name": "Solitaire",', [unit("app-manifest")]],
  ["C7 an icon source changed without npm run icons", "assets/icons/icon.svg", 'rx="112"', 'rx="100"', [unit("app-manifest")]],
  ["C8 a word with an em dash", "public/js/words.js", 'canWin: "This deal can be won.",', 'canWin: "This deal can be won — really.",', [unit("words")]],
  ["C8 words written in the game's code", "public/js/app.js", '  ui.statsNote.textContent = STATS.lostNote;', '  ui.statsNote.textContent = "Given up games count as lost";', [unit("words")]],
  ["C8 text set as HTML", "public/js/app.js", "    dd.textContent = value;", "    dd.innerHTML = value;", [unit("words")]],
  ["C8 a banned name", "public/js/words.js", 'game: "TriPeaks",', 'game: "TriPeaks Daily Challenge",', [unit("names"), unit("words")]],
  ["C8 the policy allows inline scripts", "vercel.json", "script-src 'self';", "script-src 'self' 'unsafe-inline';", [unit("app-headers")]],
  ["C8 the page asks another site for a font", "public/index.html", '<link rel="stylesheet" href="css/app.css">', '<link rel="stylesheet" href="css/app.css">\n  <link rel="preconnect" href="https://fonts.example.invalid">\n  <img src="https://fonts.example.invalid/x.png" alt="">', [browser("security")]],
  ["C8 a font file differs from its package", "public/vendor/inter@5.3.1/LICENSE", "SIL Open Font License", "SIL Open Font Licence", [unit("fonts")]],
  ["C8 an action not pinned to a SHA", ".github/workflows/ci.yml", "      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n      - uses: actions/setup-node", "      - uses: actions/checkout@v7\n      - uses: actions/setup-node", [unit("ci")]],
  ["C9 the version number is 2", "public/js/version.js", "number: 1,", "number: 2,", [unit("release"), browser("version")]],
  ["C9 the date is written the US way", "public/js/version-line.js", "const date = fill(VERSION.date, { day, month: VERSION.months[month - 1], year });", "const date = `${VERSION.months[month - 1]} ${day}, ${year}`;", [unit("release"), browser("version")]],
];

function run(command) {
  // a broken copy can make a test wait forever: after 10 minutes the run is stopped and counts as failed
  const r = spawnSync(command, { cwd: copy, shell: true, encoding: "utf8", env: { ...process.env, CI: "1" }, maxBuffer: 64 * 1024 * 1024, timeout: 600_000, killSignal: "SIGKILL" });
  const out = `${r.stdout}\n${r.stderr}`;
  if (r.status === null) return { code: `stopped after 10 minutes (${r.signal})`, failed: [] };
  const failed = [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1])
    .concat([...out.matchAll(/^\s+\d+\) \[[^\]]+\] › \S+ › (.+?)\s*$/gm)].map((m) => m[1]));
  return { code: r.status, failed: [...new Set(failed)] };
}

let allCaught = true;
console.log(`Phase 1 fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("rules")} && ${unit("deals")} && ${browser("game")}`);
console.log(`baseline (unmutated copy, rules, deals and game tests): exit ${base.code}\n`);
if (base.code !== 0) allCaught = false;
for (const [name, file, from, to, commands, options = {}] of MUTATIONS) {
  const path = join(copy, file);
  const original = readFileSync(path, "utf8");
  if (!original.includes(from)) {
    console.log(`MUTATION NOT APPLIED: ${name} (${file}): text not found`);
    allCaught = false;
    continue;
  }
  const sw = readFileSync(join(copy, "public/sw.js"), "utf8");
  writeFileSync(path, original.replace(from, to));
  // a mutation may need a second change (in another file) to take effect
  const also = (options.also ?? []).map(([f, a, b]) => {
    const p = join(copy, f);
    const text = readFileSync(p, "utf8");
    if (!text.includes(a)) throw new Error(`${name}: ${f}: text not found`);
    writeFileSync(p, text.replace(a, b));
    return [p, text];
  });
  if (file.startsWith("public/") && !options.noSw) execSync("node scripts/build-sw.mjs", { cwd: copy, stdio: "ignore" });
  console.log(`## ${name}\n   file: ${file}`);
  for (const command of commands) {
    const r = run(command);
    const caught = r.code !== 0;
    if (!caught) allCaught = false;
    console.log(`   ${caught ? "FAILED as expected" : "NOT CAUGHT"}: ${command} (exit ${r.code})`);
    for (const t of r.failed.slice(0, 4)) console.log(`     - ${t}`);
  }
  writeFileSync(path, original);
  for (const [p, text] of also) writeFileSync(p, text);
  writeFileSync(join(copy, "public/sw.js"), sw);
}
rmSync(copy, { recursive: true, force: true });
console.log(`\n${allCaught ? "Every mutation was caught by the tests named for it." : "SOME MUTATIONS WERE NOT CAUGHT."}`);
process.exit(allCaught ? 0 : 1);
