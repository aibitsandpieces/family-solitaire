// Phase 5 (Version 5): fail-first proof for every new and strengthened test. Each mutation is a
// deliberately broken copy of the code (never committed), made in a temporary copy of the repo; the tests
// named for it must fail, and the unmutated copy must pass them first.
// Run from the repo root: node docs/phases/phase-5-fail-first.mjs > docs/phases/phase-5-fail-first.log
// (node docs/phases/phase-5-fail-first.mjs --check only checks that every mutation's text is found.)
import { execSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const unit = (name) => `node --test --test-timeout=300000 test/unit/${name}.test.mjs`;
const browser = (name, grep = "") => `npx playwright test test/browser/${name}.spec.mjs --project game --no-deps --reporter=line --global-timeout=400000${grep ? ` -g "${grep}"` : ""}`;
const offline = (name) => `npx playwright test test/browser/${name}.spec.mjs --project "offline app" --no-deps --reporter=line --global-timeout=400000`;
const CSS = "public/css/app.css";
const APP = "public/js/app.js";
const WEEK = "public/js/week.js";
const LEVELS = "public/js/levels.js";
const SCORE = "public/js/score.js";
const STATS = "public/js/stats.js";
const STORAGE = "public/js/storage.js";
const WORDS = "public/js/words.js";
const FIREWORKS = "public/js/fireworks.js";
const DAWN = "public/backs/day-1-dawn.svg";

// [name, [[file, from, to], ...], commands]
const MUTATIONS = [
  // ---- C1: the week ----
  ["C1 the week in UTC, not UK time", [[WEEK, 'export const WEEK_ZONE = "Europe/London";', 'export const WEEK_ZONE = "UTC";']], [unit("phase-5"), browser("phase-5", "summer time")]],
  ["C1 week 0 a day early (a Sunday)", [[WEEK, "export const WEEK_ZERO = Date.UTC(2026, 11, 14);", "export const WEEK_ZERO = Date.UTC(2026, 11, 13);"]], [unit("phase-5"), browser("phase-5", "New York")]],
  ["C1 the device's own date read for the week", [[WEEK, "export function weekNumber(when = Date.now()) {\n  return Math.floor(ukDayNumber(when) / 7);", "export function weekNumber(when = Date.now()) {\n  const d = new Date(when);\n  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - WEEK_ZERO) / 86_400_000 / 7);"]], [unit("phase-5"), browser("phase-5", "New York")]],
  ["C1 days left one short", [[WEEK, "  return 7 - ukWeekday(when);", "  return 6 - ukWeekday(when);"]], [unit("phase-5"), browser("phase-5", "summer time")]],
  // ---- C1: the boards ----
  ["C1 the weeks overlap (a stride of 11)", [[LEVELS, "  return LEVEL_DEALS[12 * w + BOARD_COUNT * (level - 1) + (board - 1)];", "  return LEVEL_DEALS[11 * w + BOARD_COUNT * (level - 1) + (board - 1)];"]], [unit("phase-5")]],
  ["C1 a board repeated within a week", [[LEVELS, "  return LEVEL_DEALS[12 * w + BOARD_COUNT * (level - 1) + (board - 1)];", "  return LEVEL_DEALS[12 * w + BOARD_COUNT * (level - 1) + ((board - 1) % 2)];"]], [unit("phase-5")]],
  ["C1 a free play deal among the boards", [["public/js/level-deals.js", "  500001, 500004,", "  6, 500004,"]], [unit("phase-5")]],
  ["C1 the levels' list not checked in CI", [[".github/workflows/ci.yml", "      - run: npm run levels:check\n", ""]], [unit("phase-5")]],
  ["C1 a board that is not easy among the boards", [["public/js/level-deals.js", "  500001, 500004,", "  500001, 500002,"]], [unit("phase-5")]],
  // ---- C2, C4: progress and rewards ----
  ["C2 level 2 open from the start", [[LEVELS, "export const isOpen = (boards, level) => level === 1 || levelDone(boards, level - 1);", "export const isOpen = (boards, level) => level <= 2 || levelDone(boards, level - 1);"]], [unit("phase-5"), browser("phase-5", "level 1 is open")]],
  ["C2 the week's end keeps the ticks", [[LEVELS, "  return { ...store, week, boards: Array(LEVEL_COUNT * BOARD_COUNT).fill(false), scores: noScores() };", "  return { ...store, week };"]], [unit("phase-5"), browser("phase-5", "week's end")]],
  ["C4 a reward given again for a board already won", [[LEVELS, "  if (store.boards[i]) return { ...none, store: recordWin(store, week, level, board, score) };\n", ""]], [unit("phase-5"), browser("phase-5", "two tabs")]],
  ["C4 every finished level said to unlock a new back", [[LEVELS, "    out.firstBack = store.backs < level;", "    out.firstBack = true;"]], [unit("phase-5"), browser("phase-5", "plain facts")]],
  ["C4 the tables in another order", [[LEVELS, 'export const TABLES = ["green", "blue", "burgundy", "teal", "charcoal", "walnut"];', 'export const TABLES = ["green", "blue", "teal", "burgundy", "charcoal", "walnut"];']], [unit("phase-5")]],
  ["C4 the old XP rewards", [[LEVELS, "export const XP_LEVEL = 5000;", "export const XP_LEVEL = 250;"]], [unit("phase-5"), browser("phase-5", "level 1 is open")]],
  ["C5 a tick in a locked level accepted", [[LEVELS, "    if ([0, 1, 2].some((i) => b[BOARD_COUNT * (level - 1) + i]) && !levelDone(b, level - 1)) return null;", "    if (false) return null;"]], [unit("phase-5")]],
  // ---- Addenda: milestones, the new scoring, its store ----
  ["Addendum 1 a level counted again each time its total grows past 60,000", [[LEVELS, "    if (total >= last && !(wasDone && before >= last)) next.reached = store.reached + 1;", "    if (total >= last) next.reached = store.reached + 1;"]], [unit("phase-5")]],
  ["Addendum 1 a board's later, lower score replaces its best", [[LEVELS, "(store.scores[i] !== null && store.scores[i] >= score)", "(store.scores[i] === score)"]], [unit("phase-5")]],
  ["Addendum 1 a streak rising by 100, not 200", [[SCORE, "streakStep: 200", "streakStep: 100"]], [unit("phase-5"), unit("score")]],
  ["Addendum 1 peaks scored by which peak, not the order cleared", [[SCORE, "        total += SCORE.peaks[peaks];", "        total += SCORE.peaks[move];"]], [unit("phase-5")]],
  ["Addendum 1 a turn does not end the streak", [[SCORE, "    if (move === TURN) {\n      streak = 0;\n    } else {", "    if (move === TURN) {\n      // (the streak goes on)\n    } else {"]], [unit("phase-5"), unit("score")]],
  ["Addendum 1 a bonus for stock cards left at a win", [[SCORE, "    totals.push(total);", "    if (game.status === \"won\") total += 50 * game.stockLeft;\n    totals.push(total);"]], [unit("phase-5")]],
  ["Addendum 1 the score and the longest run kept from the first time they were worked out (undo not followed)", [[SCORE, "export function scoreOf(game) {\n", "export function scoreOf(game) {\n  if (game.kept !== undefined) return game.kept;\n  game.kept = 0;\n  const kept = scoreSteps(game.layout, game.moves);\n  game.kept = kept.length ? kept[kept.length - 1] : 0;\n"], [SCORE, "export function longestStreak(game) {\n", "export function longestStreak(game) {\n  if (game.run === undefined) game.run = walk(game.layout, game.moves).longest;\n  return game.run;\n"]], [unit("phase-5")]],
  ["Addendum 1 the old score store's free play group still grown", [[STATS, "  return { ...scores, xp: scores.xp + score, counted: [...scores.counted, record.id].slice(-COUNTED_KEPT) };", "  return { ...scores, xp: scores.xp + score, free: { bestScore: Math.max(scores.free.bestScore ?? 0, score), scoreTotal: scores.free.scoreTotal + score, scored: scores.free.scored + 1 }, counted: [...scores.counted, record.id].slice(-COUNTED_KEPT) };"]], [unit("phase-5"), browser("saving", "C5 statistics")]],
  ["Addendum 2 a band counts only scores above its line", [[STATS, "    bands: store.bands.map((n, i) => (score >= BANDS[i] ? n + 1 : n)),", "    bands: store.bands.map((n, i) => (score > BANDS[i] ? n + 1 : n)),"]], [unit("phase-5")]],
  ["Addendum 1 the longest run not kept", [[STATS, "    streak: Math.max(store.streak, streak),", "    streak,"]], [unit("phase-5")]],
  ["Addendum 2 the boards lost row shows the boards won", [[APP, '    ["boards-lost", STATS.boardsLost, String(lg.lost)],', '    ["boards-lost", STATS.boardsLost, String(lg.won)],']], [browser("phase-5", "Statistics shows")]],
  ["Addendum 1 the level total missing from the level-complete screen", [[APP, '  lines.push(["level-total", fill(LEVEL_DONE.levelTotal, { n: number(c.total) })]);\n', ""]], [browser("phase-5", "plain facts")]],
  ["Addendum 1 a level game counted in free play's statistics", [[APP, "  if (entry === levelGame) {", "  if (false) {"]], [browser("phase-5", "Statistics shows")]],
  // ---- C5: the stores ----
  ["C5 a style the game does not know removed", [[STORAGE, "  const data = rawStyle(storage) ?? {};", "  const data = rawStyle(storage) ?? {};\n  if (data.theme !== undefined && !THEMES.includes(data.theme)) storage.removeItem(STYLE_KEY);"]], [unit("phase-5"), browser("phase-5", "does not know")]],
  ["C5 a choice rewrites the other fields with defaults", [[STORAGE, "  const data = rawStyle(storage) ?? defaultStyle();\n  storage.setItem(STYLE_KEY, JSON.stringify({ ...data, ...change }));", "  storage.setItem(STYLE_KEY, JSON.stringify({ ...loadStyle(storage), ...change }));"]], [unit("phase-5")]],
  ["C5 a level game's deal not checked against its board", [[STORAGE, "  if (data.deal !== boardDeal(data.week, data.level, data.board)) return null;\n", ""]], [unit("phase-5")]],
  ["C5 the style kept in Version 4's look key", [[STORAGE, 'export const STYLE_KEY = "family-solitaire:style";', 'export const STYLE_KEY = "family-solitaire:look";']], [unit("compat-5"), browser("phase-5", "locked backs and tables")]],
  ["C5 the new scale kept in the old score key", [[STORAGE, 'export const SCORING_KEY = "family-solitaire:scoring";', 'export const SCORING_KEY = "family-solitaire:score";']], [unit("compat-5")]],
  ["C5 a locked back shown", [[APP, "    back: backUnlocked(levelStore, style.back) ? style.back : DEFAULT_BACK,", "    back: style.back,"]], [browser("phase-5", "does not know")]],
  ["C5 locked backs can be chosen", [[APP, "{ checked: shown.back === back, disabled: locked,", "{ checked: shown.back === back, disabled: false,"]], [browser("phase-5", "locked backs and tables")]],
  ["C5 the theme-color meta left green", [[APP, '  ui.themeColour?.setAttribute("content", TABLE_COLOURS[shown.table][2]);\n', ""]], [browser("phase-5", "locked backs and tables")]],
  // ---- C2: level games, the week's end ----
  // (changed in the fix round after the fresh review: the code it breaks changed)
  ["C2 a closed week's win ticks this week's board", [[APP, "    const fresh = record.week === week ? forWeek(latest, week) : latest;", "    const fresh = forWeek(latest, week);"], [APP, '    if (record.result === "won" && record.week === week) {\n      tick = tickBoard(store, record.week,', '    if (record.result === "won") {\n      tick = tickBoard(store, week,']], [browser("phase-5", "week's end")]],
  ["C2 a closed week's unfinished game counted as lost", [[APP, "    // a level game of a closed week, left unfinished: removed quietly, counted nowhere\n    levelGame = null;\n    clearLevelGame(storage);", "    levelGame.record.result = \"lost\";\n    countIfFinished(levelGame);\n    levelGame = null;\n    clearLevelGame(storage);"]], [browser("phase-5", "found later")]],
  ["C2 a board left on screen across the week's end kept when the player goes back", [[APP, "    current = null; // (a level game of a closed week, left unfinished, is then removed by catchUpWeek)\n", ""]], [browser("phase-5", "left unfinished on screen")]],
  ["C2 no words for a new week", [[APP, "  const began = older &&", "  const began = false &&"]], [browser("phase-5", "week's end")]],
  ["C2 Restart without asking", [[APP, '    row = "confirm-restart";', '    startBoard(current.record.level, current.record.board);\n    return;']], [browser("phase-5", "Restart asks first")]],
  ["C2 another board started without asking", [[APP, '  if (r && r.result === null && r.week === week && levelGame.game.moves.length > 0 && screen === "levels") {', "  if (false) {"]], [browser("phase-5", "Restart asks first")]],
  ["C2 a reload forgets the open board", [[APP, "  if (levelMarked() && levelGame) {", "  if (false && levelGame) {"]], [browser("phase-5", "Restart asks first")]],
  ["C2 the start screen says Continue for a level game", [[APP, "    ui.play.textContent = freeInProgress() ? START.continue : START.play;", "    ui.play.textContent = freeInProgress() || levelGame ? START.continue : START.play;"]], [browser("phase-5", "free play is exactly")]],
  // ---- C3: themes ----
  ["C3 a theme change clears the progress", [[APP, "function chooseStyle(change) {\n  saveStyleChoice(storage, change);", "function chooseStyle(change) {\n  saveStyleChoice(storage, change);\n  storage.removeItem(\"family-solitaire:levels\");"]], [browser("phase-5", "switching theme")]],
  ["C3 the level names always the mountain's", [[APP, "const levelName = (level, theme = shownStyle().theme) =>", "const levelName = (level, theme = \"mountain\") =>"]], [browser("phase-5", "switching theme")]],
  // ---- C6: fit ----
  ["C6 the board buttons too small", [[CSS, "  position: relative; width: 44px; height: 44px; padding: 0; font: inherit;", "  position: relative; width: 40px; height: 40px; padding: 0; font: inherit;"]], [browser("phase-5", "fit at every agreed size")]],
  ["C6 the level game's line as large as free play's", [[CSS, 'body[data-kind="level"]:is([data-screen="game"], [data-screen="finished"]) .cards-left { font-size: 15px; }', 'body[data-kind="level"]:is([data-screen="game"], [data-screen="finished"]) .cards-left { font-size: 18px; }']], [browser("phase-5", "stay on one line")]],
  // ---- C7: fireworks ----
  ["C7 the fireworks take taps", [[CSS, ".fireworks { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none;", ".fireworks { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: auto;"]], [browser("phase-5", "a small show")]],
  ["C7 a tap does not end the show", [[FIREWORKS, '  window.addEventListener("pointerdown", () => { if (kindNow) stop(); }, { capture: true, passive: true });\n', ""]], [browser("phase-5", "a small show")]],
  ["C7 fireworks with reduced motion", [[FIREWORKS, "    if (reduced()) {", "    if (false) {"]], [browser("phase-5", "reduced motion")]],
  ["C7 a show that flashes the sky", [[FIREWORKS, "export function drawFrame(ctx, kind, t, w, h) {\n  ctx.clearRect(0, 0, w, h);", "export function drawFrame(ctx, kind, t, w, h) {\n  ctx.clearRect(0, 0, w, h);\n  if (t < SHOWS[kind].length && Math.floor(t / 100) % 2) {\n    ctx.fillStyle = \"#ffffff\";\n    ctx.globalAlpha = 0.6;\n    ctx.fillRect(0, 0, w, h);\n    ctx.globalAlpha = 1;\n  }"]], [browser("phase-5", "measured frame by frame")]],
  ["C7 the board's show too long", [[FIREWORKS, "  board: { length: 1200,", "  board: { length: 3000,"]], [browser("phase-5", "a small show"), browser("phase-5", "measured frame by frame")]],
  ["C7 the level-complete screen never opens", [[APP, '  screen = "level-done";\n  markLevelScreen(false);', '  markLevelScreen(false);']], [browser("phase-5", "a small show")]],
  // ---- C8: backs and tables ----
  ["C8 Teal's middle as on the design page", [[CSS, 'html[data-table="teal"] { --felt-light: #20736e;', 'html[data-table="teal"] { --felt-light: #24807a;'], [LEVELS, '  teal: ["#20736e", "#1b6460", "#114541"],', '  teal: ["#24807a", "#1b6460", "#114541"],']], [unit("phase-5")]],
  ["C8 Walnut's grain lighter than the wood", [[CSS, "rgba(0, 0, 0, 0.06) 10px", "rgba(255, 255, 255, 0.06) 10px"]], [unit("phase-5")]],
  ["C8 a back not as approved", [[DAWN, 'fill="#ffe8a3"', 'fill="#ffe8a4"']], [unit("phase-5")]],
  ["C8 a back that fetches from another site", [[DAWN, "</svg>", '<image href="https://pictures.invalid/a.png" width="9" height="9"/></svg>']], [unit("phase-5")]],
  ["C8 the fan's edges stay blue for one back", [[CSS, 'body[data-back="day-1"] .stock-edge { background-image: url("../backs/day-1-dawn.svg"); }', ""]], [unit("phase-5"), browser("phase-5", "every back reads")]],
  ["C8 the face-down cards keep the blue back", [["public/js/cards.js", "  if (typeof from !== \"string\" || from === DEFAULT_BACK || !BACKS.includes(from)) return drawBlueBack();", "  return drawBlueBack();"]], [browser("phase-5", "every back reads")]],
  // ---- C9: words and names ----
  ["C9 a Microsoft feature name in the words", [[WORDS, '  levels: "Levels", // (Phase 5)', '  levels: "Levels", // (Phase 5)\n  extra: "Achievements",']], [unit("phase-5"), unit("names")]],
  // (the browser tests read their words from words.js, as the screen does, so a word changed there is the
  // unit test's to catch; the first run also named the New York test here, which passed, as it should)
  ["C9 the week's words changed", [[WORDS, '  ends: "Open until the end of Sunday, UK time.",', '  ends: "Open until Sunday.",']], [unit("phase-5")]],
  ["C9 a challenge on the Levels screen", [[WORDS, '  title: "Levels",\n  level: "Level {n}: {name}",', '  title: "Weekly challenge",\n  level: "Level {n}: {name}",']], [unit("phase-5"), browser("phase-5", "no screen says")]],
  // ---- C10: the update ----
  ["C10 the levels' key written at every start", [[APP, "levelStore = latestLevels();\napplyLook();", "levelStore = latestLevels();\nsaveLevels(storage, levelStore);\napplyLook();"]], [offline("z-offline-v4")]],
  ["C10 the backs left out of the offline cache", [["scripts/build-sw.mjs", "  return out.filter((p) => p !== SW_FILE).sort(byPath);", "  return out.filter((p) => p !== SW_FILE && !p.startsWith(\"backs/\")).sort(byPath);"]], [offline("z-offline-v4")]],
  // ---- The fix round after the Phase 5 fresh review ----
  ["Fix 1 the XP added by the score store's shared list alone", [[APP, "  scores = addXp(counted ? addGameXp(freshScores, record, score) : freshScores,", "  scores = addXp(addGameXp(freshScores, record, score),"]], [browser("phase-5", "Fix 1")]],
  ["Fix 1 the Scores' guard ignores the stream", [[STATS, '  const last = stream === "level" ? "lastLevel" : "lastFree";', '  const last = "lastFree";']], [unit("phase-5"), browser("phase-5", "Fix 1")]],
  ["Fix 2 counting a closed week's game moves the store to this week", [[APP, "    const fresh = record.week === week ? forWeek(latest, week) : latest;", "    const fresh = forWeek(latest, week);"]], [browser("phase-5", "Fix 2")]],
  ["Fix 2 the moved week never saved, so its words come again", [[APP, "  if ((older && stored.week !== null) || began) saveLevels(storage, levelStore);", "  if (false) saveLevels(storage, levelStore);"]], [browser("phase-5", "Fix 2")]],
  ["Fix 3 Restart after the week's end asks to start the board again", [[APP, "    if (current.record.week !== thisWeek()) {\n      toLevels();\n      return;\n    }\n    if (!inProgress() || current.game.moves.length === 0) return;", "    if (!inProgress() || current.game.moves.length === 0) return;"]], [browser("phase-5", "Fix 3")]],
  ["Fix 3 Try again after the week's end starts a board", [[APP, "  else toLevels(); // (after the Phase 5 fresh review) its week has ended", "  else startBoard(r.level, r.board);"]], [browser("phase-5", "Fix 3")]],
  ["Fix 3 a board started in a level not open this week", [[APP, "  if (!isOpen(levelStore.boards, level)) {\n    toLevels();\n    return;\n  }\n  const record", "  const record"]], [browser("phase-5", "Fix 3")]],
  ["Fix 6 no total XP with only level games", [[APP, "  const xpHere = g.played === 0 && scores.xp > 0;", "  const xpHere = false;"]], [browser("phase-5", "Fixes 6 and 7")]],
  ["Fix 7 last week's board shown as this week's", [[APP, "  const board = levelGame && levelGame.record.week === thisWeek() ? levelGame : null;", "  const board = levelGame;"]], [browser("phase-5", "Fixes 6 and 7")]],
  ["Fix 8 the new back's line without Settings", [[APP, '    lines.push(["back-settings", LEVEL_DONE.inSettings]);\n', ""]], [browser("phase-5", "plain facts")]],
  ["Fix 8 the new table's line without Settings", [[APP, '    if (c.table) lines.push(["table-settings", LEVEL_DONE.inSettings]);\n', ""]], [browser("phase-5", "a small show")]],
  ["Fix 10 a streak of wins in the words", [[WORDS, '  streak: "Longest streak",', '  streak: "Longest streak of wins",']], [unit("words"), unit("phase-5")]],
  ["Fix 10 \"streak\" in another sentence", [[WORDS, '  newWeek: "A new week has begun, with new boards for every level.",', '  newWeek: "A new week has begun. Keep your streak going.",']], [unit("words")]],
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

const copy = mkdtempSync(join(tmpdir(), "family-solitaire-phase-5-"));
const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).trim().split("\n");
for (const f of files) {
  mkdirSync(dirname(join(copy, f)), { recursive: true });
  cpSync(join(root, f), join(copy, f));
}
symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
execSync("git init -q && echo node_modules >> .git/info/exclude && git add -A", { cwd: copy });
// (Versions 1 to 4's commits: the compat and update tests take their files from them)
for (const commit of ["89f94bb55046253ff3c4ffcc2353f9f3b8eb1866", "8de7475fd56f3f166d7dd2f223e19292abbff9a9", "4faf33ec34fde956bf1414973432a37df61f8d4c", "47d2bb2678d5e93614e66e8c1e29fb83428a27ff"]) {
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
console.log(`Phase 5 fail-first run, ${new Date().toISOString()}, ${MUTATIONS.length} mutations\n`);
const base = run(`${unit("phase-5")} && ${unit("compat-5")} && ${unit("score")} && ${unit("names")} && ${browser("phase-5")} && ${browser("saving", "C5 statistics")} && ${offline("z-offline-v4")}`);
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
