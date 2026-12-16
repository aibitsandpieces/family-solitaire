// The game's screens: the start screen, the game, the finished game, the statistics, Settings, and
// (Phase 5) the Levels screen and the screen after a level is finished.
// Every word comes from words.js and is set with textContent.
// Phase 2: the felt table (a header strip with the XP and the score, a line with the deal and the
// cards left, the peaks, the band with the waste and the fanned stock, and the tools bar that slides
// up from a tab at the bottom and holds every message), the score and the XP.
// Phase 3: the panel at the bottom (the message line and a fixed row: Undo, Undo 5, Hint, New game)
// replaces the tab and the bar; no words about winnable deals; the animations in motion.js.
// Phase 4: a Settings screen (the table layout, Classic or Compact, and the deck of court pictures,
// Modern or Traditional), no info line (its numbers are on Statistics), our own line icons on the
// buttons, and the row's new order: New game, Hint, Undo 5, Undo.
// Phase 5: weekly levels (levels.js, week.js): four levels of three boards a week, played as level
// games kept apart from free play's game (free play is unchanged); themes, card backs and tables chosen
// in Settings (unlocked by finishing levels and weeks); a screen after each level; fireworks
// (fireworks.js); and the new scoring (score.js) with its own store on Statistics.
import { PEAK_COUNT, isDealNumber } from "./deal.js";
import { Game, TURN } from "./rules.js";
import { courtPicture, drawBack, drawFace, setBack, setDeck } from "./cards.js";
import { MOTION, createMotion } from "./motion.js";
import { PEAK_TOPS, SCORE, longestStreak, scoreOf } from "./score.js";
import { createFireworks } from "./fireworks.js";
import { daysLeft, ukDayNumber, weekNumber } from "./week.js";
import {
  BACK_NAMES, BOARD_COUNT, DEFAULT_BACK, DEFAULT_TABLE, LEVEL_BOARD, LEVEL_COUNT, TABLES, TABLE_COLOURS, THEMES as THEME_IDS, XP_LEVEL, XP_WEEK,
  addLevelGame, backFile, backUnlocked, boardOpen, forWeek, hasTicks, isOpen, levelDone, levelTotal, newer, place, rewardXp, runningTotal, tableUnlocked,
  threeDone, tickBoard, weekDone,
} from "./levels.js";
import {
  DECKS, LAYOUTS, clearLevelGame, loadGame, loadLevelGame, loadLevels, loadLook, loadPrefs, loadScores, loadScoring, loadStats, loadStyle,
  newGameId, newGameRecord, newLevelRecord, safeStorage, saveGame, saveLevelGame, saveLevels, saveLook, savePrefs, saveScores, saveScoring,
  saveStats, saveStyleChoice,
} from "./storage.js";
import { BANDS, addGame, addGameXp, addScoring, addXp, averageOf, winPercent } from "./stats.js";
import {
  A11Y, APP, DEALS, GAME, HEADER, HINT, LEVELS, LEVEL_DONE, RESULT, SETTINGS, START, STATS, TABLE_NAMES, THEMES, UPDATE, cardName, fill,
} from "./words.js";
import { RELEASE } from "./version.js";
import { versionLine } from "./version-line.js";
import { takeAfterUpdate, watchForUpdates } from "./updates.js";

export const HINT_TIMEOUT_MS = 20_000;
export const DEALS_WAIT_MS = 10_000; // visible time allowed for the list of deals
export const UNDO_MANY = 5; // Undo 5
export const SIDEWAYS = "(max-height: 539px) and (min-width: 560px)"; // the same rule as app.css
export const LEVEL_MARK = "family-solitaire:level-screen"; // (Phase 5) sessionStorage: a level board is open
export const WEEK_CHECK_MS = 60_000; // (Phase 5) the Levels screen's words are checked once a minute

const $ = (id) => document.getElementById(id);
const ui = {
  body: document.body,
  root: document.documentElement,
  themeColour: document.querySelector('meta[name="theme-color"]'),
  back: $("back"),
  xp: $("xp"),
  xpText: $("xp-text"),
  score: $("score"),
  levelScore: $("level-score"), // (Phase 6)
  title: $("head-title"),
  sub: $("head-sub"),
  cardsLeft: $("cards-left"),
  start: $("start"),
  play: $("play"),
  openLevels: $("open-levels"),
  openStats: $("open-stats"),
  openSettings: $("open-settings"),
  updateOffer: $("update-offer"),
  updateOfferText: $("update-offer-text"),
  updateUse: $("update-use"),
  dealError: $("deal-error"),
  dealErrorText: $("deal-error-text"),
  dealRetry: $("deal-retry"),
  versionLine: $("version-line"),
  licencesLink: $("licences-link"),
  playArea: $("play-area"),
  table: $("table"),
  stock: $("stock"),
  waste: $("waste"),
  panel: $("panel"),
  status: $("status"),
  hint: $("hint"),
  announce: $("announce"),
  flying: $("flying"),
  stats: $("stats"),
  statsDealGroup: $("stats-deal-group"),
  statsDealRows: $("stats-deal-rows"),
  statsBoardGroup: $("stats-board-group"),
  statsBoardRows: $("stats-board-rows"),
  statsScoresGroup: $("stats-scores-group"),
  statsScoresRows: $("stats-scores-rows"),
  statsScoresNote: $("stats-scores-note"),
  statsLevelsGroup: $("stats-levels-group"),
  statsLevelsRows: $("stats-levels-rows"),
  statsLevelsNote: $("stats-levels-note"),
  settings: $("settings"),
  layoutInputs: [...document.getElementsByName("layout")],
  deckInputs: [...document.getElementsByName("deck")],
  previews: [...document.querySelectorAll("#settings .deck-preview")],
  themeList: $("theme-list"),
  backList: $("back-list"),
  tableList: $("table-list"),
  tableNote: $("table-note"),
  statsGroup: $("stats-group"),
  statsNone: $("stats-none"),
  statsRows: $("stats-rows"),
  statsNote: $("stats-note"),
  statsScoreNote: $("stats-score-note"),
  statsVersionLine: $("stats-version-line"),
  statsLicencesLink: $("stats-licences-link"),
  levels: $("levels"),
  levelsTheme: $("levels-theme"),
  levelsNewWeek: $("levels-new-week"),
  levelsEnds: $("levels-ends"),
  levelsLeft: $("levels-left"),
  levelsConfirm: $("levels-confirm"),
  levelsConfirmText: $("levels-confirm-text"),
  levelsConfirmYes: $("levels-confirm-yes"),
  levelsConfirmNo: $("levels-confirm-no"),
  levelsList: $("levels-list"),
  openBacks: $("open-backs"), // (Phase 6)
  useBack: $("use-back"),
  useTable: $("use-table"),
  levelDone: $("level-done"),
  doneTitle: $("done-title"),
  doneBack: $("done-back"),
  doneLines: $("done-lines"),
  nextLevel: $("next-level"),
  backToLevels: $("back-to-levels"),
  fireworks: $("fireworks"),
  glow: $("glow"),
  buttons: {
    undo: $("undo"),
    undoFive: $("undo-five"),
    hint: $("hint-button"),
    newGame: $("new-game"),
    confirmYes: $("confirm-yes"),
    confirmNo: $("confirm-no"),
    finishedNewGame: $("finished-new-game"),
    finishedStats: $("finished-stats"),
    nextBoard: $("next-board"),
    tryAgain: $("try-again"),
    playLevelBoard: $("play-level-board"), // (Phase 6)
    toLevels: $("to-levels"),
  },
};

// Which buttons each row of the panel shows (their order on screen is the page's: New game (Restart
// in a level game), Hint, Undo 5, Undo since Phase 4).
const ROWS = {
  normal: ["undo", "undoFive", "hint", "newGame"],
  "confirm-new-game": ["confirmYes", "confirmNo"],
  "confirm-restart": ["confirmYes", "confirmNo"], // (Phase 5) a level game started again
  finished: ["finishedNewGame", "finishedStats"],
  "level-won": ["nextBoard", "toLevels"], // (Phase 5) a board won, another board of its level to win
  "level-lost": ["tryAgain", "toLevels"], // (Phase 5) "No more moves"
  "level-closed": ["toLevels"], // (Phase 5) its level finished, or its week ended
  "level-board-open": ["playLevelBoard", "toLevels"], // (Phase 6) the third board won: the level board opens
};

const storage = safeStorage(() => window.localStorage);
let prefs = loadPrefs(storage);
let stats = loadStats(storage);
let scores = loadScores(storage);
let scoring = loadScoring(storage); // (Phase 5) the scores on the new scale
let look = loadLook(storage); // (Phase 4) the table layout and the deck, as chosen in Settings
let style = loadStyle(storage); // (Phase 5) the theme, the back and the table, as chosen in Settings
let levelStore = loadLevels(storage); // (Phase 5) the levels' progress and rewards
let deals = null; // the list of deals (all proved winnable and easy), once loaded
let dealsLoading = null; // the fetch on its way, if any
let dealing = false; // a new deal is waiting for the list: Play and New deal do nothing meanwhile
let dealTicket = 0; // each waiting deal's ticket; it goes on only if its ticket is still the current one
let dealState = ""; // the line about the list: "", "loading" or "failed"
let freeGame = null; // free play's game: { record, game }
let levelGame = null; // (Phase 5) the level game: { record, game }
let current = null; // the game on the game or finished screen (one of the two)
let screen = "start"; // start | game | finished | stats | settings | levels | level-done
let statsFrom = "start";
let row = "normal";
let notTouching = false; // the last tap was on a card that does not fit (a hook only; no words)
let hint = null; // { kind: "looking" | "slot" | "stock" | "lost" | "none", slot? }
let hintAsk = 0;
let updates = { ready: () => false, useNow: () => false, waitingNumber: () => null };
let pendingBoard = null; // (Phase 5) a board asked for while another has a game going: { level, board }
let newWeekNote = false; // (Phase 5) the Levels screen says a new week has begun, until it is left
let celebration = null; // (Phase 5) what the level-complete screen shows
let celebrateTimer = 0; // (Phase 5) the wait for the last card to land before a show or that screen
let pendingShow = ""; // (Phase 5) the fireworks waiting for that moment
let levelsDay = null; // (Phase 5) the UK day the Levels screen's words were worked out for
let peak = null; // (Phase 6) the peak bonus just scored, shown for MOTION.peak: { n, timer }
let settingsFrom = "start"; // (Phase 6) Settings opens from the start screen or the Levels screen
let backApplied = null; // (Phase 6) the back the cards are drawn with now
const slots = [];
const drawn = new Map(); // element -> what it shows, so a card is drawn again only when it changes

const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const inProgress = () => Boolean(current && current.record.result === null);
const freeInProgress = () => Boolean(freeGame && freeGame.record.result === null);
const isLevel = () => current !== null && current === levelGame;
const number = (n) => n.toLocaleString("en-GB");
const thisWeek = () => weekNumber(Date.now());

// ---- The deal list (public/data/deals.json, made by scripts/find-deals.mjs) ----
// A deal never comes from outside the list (Phase 3: always; the switch is gone): if the list cannot be
// had within DEALS_WAIT_MS of visible time, nothing is dealt and the game says so plainly (on the start
// screen, or in the message line). Prefs keep winnableOnly as they found it, for older versions.

// Resolves after ms of time while the page is visible (phones pause hidden pages).
function visibleDelay(ms) {
  return new Promise((resolve) => {
    let left = ms;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      if (document.visibilityState === "visible") left -= now - last;
      last = now;
      if (left <= 0) {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", reset);
        resolve();
      }
    };
    const reset = () => {
      tick();
      last = performance.now();
    };
    const timer = setInterval(tick, 200);
    document.addEventListener("visibilitychange", reset);
  });
}

async function fetchDeals() {
  try {
    const response = await fetch("data/deals.json");
    const data = await response.json();
    const list = data?.deals;
    if (!Array.isArray(list) || list.length === 0 || !list.every((n, i) => isDealNumber(n) && (i === 0 || n > list[i - 1]))) return false;
    deals = list;
    return true;
  } catch {
    return false;
  }
}

// True once the list is here; asks again each time it is called after a failure.
function loadDeals() {
  if (deals) return Promise.resolve(true);
  if (!dealsLoading) {
    dealsLoading = Promise.race([fetchDeals(), visibleDelay(DEALS_WAIT_MS).then(() => false)]).then((ok) => {
      dealsLoading = null;
      return ok;
    });
  }
  return dealsLoading;
}

function nextListedDeal() {
  const index = prefs.nextIndex % deals.length;
  prefs = { ...prefs, nextIndex: (index + 1) % deals.length };
  savePrefs(storage, prefs);
  return deals[index];
}

// ---- Building the page ----

function buildTable() {
  for (let s = 0; s < PEAK_COUNT; s += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "slot";
    button.dataset.slot = String(s);
    button.addEventListener("click", () => tapSlot(s));
    ui.table.append(button);
    slots.push(button);
  }
}

// Our own line icons (Phase 4), drawn in a 24 by 24 box: lines only, coloured by the button's words.
const ICONS = {
  newGame: ["M7.5 3h9a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z", "M12 8.5v7M8.5 12h7"],
  hint: ["M9.5 18h5M10.5 21h3", "M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"],
  undoFive: ["M8 3.5 4 7.5l4 4", "M13 3.5 9 7.5l4 4", "M9 7.5h6a5.5 5.5 0 0 1 0 11h-4"],
  undo: ["M9 3.5 5 7.5l4 4", "M5 7.5h9.5a5.5 5.5 0 0 1 0 11H9"],
  stats: ["M4 20h16", "M7 20v-6M12 20V5M17 20v-9"],
  play: ["M8 5.5v13l10-6.5z"],
  // (Phase 5) Restart and Try again: a circular arrow; Levels: four squares; Next board: two marks on
  restart: ["M19.5 12a7.5 7.5 0 1 1-2.2-5.3", "M19.5 3.5v4h-4"],
  levels: ["M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z"],
  next: ["M5 5.5v13l8-6.5z", "M15 5.5v13", "M19 5.5v13"],
  // (Phase 5) a lock and a tick
  lock: ["M7 11V8a5 5 0 0 1 10 0v3", "M5.5 11h13v9.5h-13z"],
  tick: ["M5 12.5l4.5 4.5L19 7.5"],
};
const SVG_NS = "http://www.w3.org/2000/svg";

function icon(name) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.dataset.icon = name;
  for (const d of ICONS[name]) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

// A button of the panel: its icon above its words.
function labelButton(button, iconName, words) {
  const label = document.createElement("span");
  label.className = "action-words";
  label.textContent = words;
  button.replaceChildren(icon(iconName), label);
}

function setWords() {
  document.title = APP.name;
  ui.back.setAttribute("aria-label", A11Y.back);
  ui.table.setAttribute("aria-label", A11Y.table);
  ui.openLevels.textContent = START.levels;
  ui.openStats.textContent = START.stats;
  ui.openSettings.textContent = START.settings;
  ui.updateUse.textContent = UPDATE.useNow;
  ui.dealRetry.textContent = DEALS.tryAgain;
  ui.licencesLink.textContent = START.licences;
  ui.statsLicencesLink.textContent = START.licences;
  ui.versionLine.textContent = versionLine(RELEASE);
  ui.statsVersionLine.textContent = versionLine(RELEASE);
  const b = ui.buttons;
  labelButton(b.undo, "undo", GAME.undo);
  labelButton(b.undoFive, "undoFive", GAME.undoFive);
  b.undoFive.setAttribute("aria-label", A11Y.undoFive);
  labelButton(b.hint, "hint", GAME.hint);
  labelButton(b.confirmNo, "play", GAME.keepPlaying);
  labelButton(b.finishedNewGame, "newGame", GAME.newGame);
  labelButton(b.finishedStats, "stats", GAME.stats);
  labelButton(b.nextBoard, "next", LEVELS.nextBoard);
  labelButton(b.tryAgain, "restart", LEVELS.tryAgain);
  labelButton(b.toLevels, "levels", LEVELS.levels);
  ui.statsGroup.textContent = STATS.freePlay;
  ui.statsNone.textContent = STATS.none;
  ui.statsNote.textContent = STATS.lostNote;
  ui.statsScoreNote.textContent = STATS.scoreNote;
  ui.statsDealGroup.textContent = STATS.thisDeal;
  ui.statsBoardGroup.textContent = STATS.thisBoard;
  ui.statsScoresGroup.textContent = STATS.scores;
  ui.statsScoresNote.textContent = STATS.newScoring;
  ui.statsLevelsGroup.textContent = STATS.levels;
  ui.statsLevelsNote.textContent = STATS.milestones;
  $("layout-legend").textContent = SETTINGS.layout;
  $("layout-classic").textContent = SETTINGS.classic;
  $("layout-classic-note").textContent = SETTINGS.classicNote;
  $("layout-compact").textContent = SETTINGS.compact;
  $("layout-compact-note").textContent = SETTINGS.compactNote;
  $("deck-legend").textContent = SETTINGS.cards;
  $("deck-modern").textContent = SETTINGS.modern;
  $("deck-traditional").textContent = SETTINGS.traditional;
  $("theme-legend").textContent = SETTINGS.theme;
  $("back-legend").textContent = SETTINGS.back;
  $("table-legend").textContent = SETTINGS.table;
  ui.levelsConfirmYes.textContent = LEVELS.start;
  ui.levelsConfirmNo.textContent = LEVELS.keepIt;
  ui.nextLevel.textContent = LEVEL_DONE.nextLevel;
  ui.openBacks.textContent = LEVELS.cardBacks;
  ui.backToLevels.textContent = LEVEL_DONE.backToLevels;
}

// The first button of the normal row and the question's yes: New game in free play, Restart in a level
// game (Phase 5). Drawn again only when it changes.
let firstLabel = "";
function labelFirst() {
  const want = isLevel() ? "level" : "free";
  if (want === firstLabel) return;
  firstLabel = want;
  const [name, words] = want === "level" ? ["restart", LEVELS.restart] : ["newGame", GAME.newGame];
  labelButton(ui.buttons.newGame, name, words);
  labelButton(ui.buttons.confirmYes, name, words);
}

// ---- The look (Phase 4) and the style (Phase 5) ----
// The layout is a mark on the page (body data-layout, read by app.css) and the deck is cards.js's; both
// change only on the Settings screen, which opens from the start screen only, so never while a game
// screen is open. A game left in progress shows the new look when it is continued.
// The style (Phase 5): the theme names the levels; the back is cards.js's and the fan's edges follow
// body data-back; the table is html data-table (app.css) and the theme-color meta follows its edge
// colour (agreed, flagged). A back or table that is not unlocked shows the default (the store is kept).
function shownStyle() {
  return {
    theme: style.theme,
    back: backUnlocked(levelStore, style.back) ? style.back : DEFAULT_BACK,
    table: tableUnlocked(levelStore, style.table) ? style.table : DEFAULT_TABLE,
  };
}

function applyLook() {
  const shown = shownStyle();
  ui.body.dataset.layout = look.layout;
  ui.body.dataset.deck = look.deck;
  ui.body.dataset.theme = shown.theme;
  ui.root.dataset.table = shown.table;
  ui.themeColour?.setAttribute("content", TABLE_COLOURS[shown.table][2]);
  setDeck(look.deck);
  backApplied = null;
  applyBack();
  drawn.clear(); // every card is drawn again, from the deck and back now chosen
  preloadPictures();
}

// (Phase 6) The back the cards are drawn with: the one chosen, except on a level board when the player
// has not chosen a picture back: then the level's own back of the current theme, for that board only
// (the saved choice never changes).
function wantedBack() {
  const shown = shownStyle();
  if (current && isLevel() && current.record.board === LEVEL_BOARD && shown.back === DEFAULT_BACK && (screen === "game" || screen === "finished")) {
    return `${shown.theme}-${current.record.level}`;
  }
  return shown.back;
}

function applyBack() {
  const back = wantedBack();
  if (back === backApplied) return;
  backApplied = back;
  ui.body.dataset.back = back;
  setBack(back);
  drawn.clear();
  preloadPictures();
}

// (Phase 6) The pictures a card may show next (the deck's twelve courts and the back in use) are
// fetched and decoded ahead, so no picture is decoded while a card turns or glides. Same site only.
const preloaded = new Map();
function preloadPictures() {
  if (typeof Image !== "function") return;
  const files = [...document.querySelectorAll("image")].map((i) => i.getAttribute("href"));
  for (const card of [10, 11, 12, 23, 24, 25, 36, 37, 38, 49, 50, 51]) files.push(courtPicture(card));
  if (backApplied && backApplied !== DEFAULT_BACK) files.push(backFile(backApplied));
  for (const file of files) {
    if (!file || preloaded.has(file)) continue;
    const img = new Image();
    img.src = file;
    preloaded.set(file, img);
    img.decode?.().catch(() => null);
  }
}

function choose(change) {
  const next = { ...look, ...change };
  if (next.layout === look.layout && next.deck === look.deck) return;
  look = next;
  saveLook(storage, look);
  applyLook();
  render();
}

function chooseStyle(change) {
  saveStyleChoice(storage, change);
  style = loadStyle(storage);
  applyLook();
  render();
}

const levelName = (level, theme = shownStyle().theme) => THEMES[theme].levels[level - 1];

// ---- Drawing ----

function show(element, what, make) {
  if (drawn.get(element) === what) return;
  drawn.set(element, what);
  for (const child of [...element.children]) if (child !== ui.hint) child.remove();
  if (make) element.prepend(make());
}

// The stock: the next card in full at the left, one edge for each further card fanned to its right.
function drawStock(left) {
  const box = document.createDocumentFragment();
  if (left === 0) {
    const empty = document.createElement("span");
    empty.className = "stock-empty";
    box.append(empty);
    return box;
  }
  for (let i = left - 1; i >= 1; i -= 1) {
    const edge = document.createElement("span");
    edge.classList.add("stock-card", "stock-edge");
    edge.style.setProperty("--i", String(i));
    box.append(edge);
  }
  const top = document.createElement("span");
  top.classList.add("stock-card", "stock-top");
  top.style.setProperty("--i", "0");
  top.append(drawBack());
  box.append(top);
  return box;
}

function renderTable() {
  const { game, record } = current;
  ui.table.dataset.deal = String(record.deal);
  ui.table.dataset.state = record.result === null ? "playing" : record.result;
  ui.table.dataset.moves = String(game.moves.length);
  ui.table.dataset.undos = String(record.undos);
  ui.table.dataset.hints = String(record.hints);
  ui.table.dataset.score = String(scoreOf(game));
  ui.table.dataset.kind = isLevel() ? "level" : "free";
  const playing = screen === "game" && record.result === null;
  for (let s = 0; s < PEAK_COUNT; s += 1) {
    const button = slots[s];
    const card = game.layout.peak[s];
    if (game.isCleared(s)) {
      button.dataset.face = "gone";
      delete button.dataset.card;
      button.disabled = true;
      button.removeAttribute("aria-label");
      show(button, "gone", null);
    } else if (game.isFaceUp(s)) {
      button.dataset.face = "up";
      button.dataset.card = cardCode(card);
      button.disabled = !playing;
      button.setAttribute("aria-label", fill(A11Y.card, { card: cardName(card) }));
      show(button, `up${card}`, () => drawFace(card));
    } else {
      button.dataset.face = "down";
      delete button.dataset.card;
      button.disabled = true;
      button.setAttribute("aria-label", A11Y.faceDown);
      show(button, "down", () => drawBack());
    }
  }
  const left = game.stockLeft;
  ui.stock.dataset.left = String(left);
  ui.stock.disabled = !playing || left === 0;
  ui.stock.setAttribute("aria-label", left > 0 ? fill(A11Y.stock, { n: left }) : A11Y.stockEmpty);
  show(ui.stock, `stock${left}`, () => drawStock(left));
  const open = game.wasteCard;
  ui.waste.dataset.card = cardCode(open);
  ui.waste.setAttribute("aria-label", fill(A11Y.waste, { card: cardName(open) }));
  show(ui.waste, `up${open}`, () => drawFace(open));
}

export function cardCode(card) {
  return `${"A23456789TJQK"[card % 13]}${"CDHS"[Math.floor(card / 13)]}`;
}

function resultText(record, game) {
  if (record.result === "won") return { key: "won", text: fill(RESULT.won, { moves: game.moves.length }) };
  const left = game.peaksLeft;
  if (record.result === "lost") return { key: "lost", text: left === 1 ? RESULT.lostOne : fill(RESULT.lost, { left }) };
  return { key: "gave-up", text: left === 1 ? RESULT.gaveUpOne : fill(RESULT.gaveUp, { left }) };
}

// The panel's message line. Phase 2 (the owner's change): no message box on the table; a hint that
// plays a card or turns the stock is the ring alone (its words are read out), a card that does not fit
// gives a short shake. Phase 3: no words while the list loads.
function statusText() {
  const { record, game } = current;
  if (dealing && !isLevel()) return { key: "deal-loading", text: "" };
  // (Phase 6) a peak bonus just scored shows first, for MOTION.peak, also on the finished screen (the last
  // card played is often a peak's top), then the result
  if (peak && peak.of === current && row !== "confirm-new-game" && row !== "confirm-restart" && !hint) return { key: "peak", text: fill(GAME.peak, { n: number(peak.n) }) };
  if (record.result !== null) {
    const result = resultText(record, game);
    if (isLevel() && record.board !== LEVEL_BOARD && record.result === "won") {
      // (Phase 6) boards 1 to 3: the board's score is in the header; the line says the level total, or that
      // the level board is open (the total is then in the header too)
      const opened = row === "level-board-open";
      const more = opened ? fill(LEVELS.levelBoardOpen, { name: levelName(record.level) }) : fill(LEVEL_DONE.levelTotal, { n: number(shownLevelTotal()) });
      return { key: result.key, text: `${result.text} ${more}` };
    }
    const scoreWords = isLevel() ? LEVEL_DONE.boardScore : GAME.finalScore;
    return { key: result.key, text: `${result.text} ${fill(scoreWords, { n: number(scoreOf(game)) })}` };
  }
  // a question or a hint the player has just asked for comes before an older line about the list
  if (row === "confirm-new-game") return { key: "confirm-new-game", text: GAME.confirmNewGame };
  if (row === "confirm-restart") return { key: "confirm-restart", text: LEVELS.confirmRestart };
  if (hint) {
    if (hint.kind === "looking") return { key: "hint-looking", text: HINT.looking };
    if (hint.kind === "slot") return { key: "hint-play", text: "" };
    if (hint.kind === "stock") return { key: "hint-turn", text: "" };
    if (hint.kind === "lost") return { key: "hint-lost", text: HINT.lost };
    return { key: "hint-none", text: HINT.none };
  }
  if (dealState === "failed" && !isLevel()) return { key: "deal-failed", text: DEALS.failed };
  if (notTouching) return { key: "not-touching", text: "" };
  return { key: "prompt", text: "" };
}

// The words read out for a hint (the ring shows it; the words are for screen readers only).
function hintWords() {
  if (hint?.kind === "slot") return fill(HINT.play, { card: cardName(current.game.layout.peak[hint.slot]) });
  if (hint?.kind === "stock") return HINT.turn;
  return "";
}

function renderHintRing() {
  const target = hint?.kind === "slot" ? slots[hint.slot] : hint?.kind === "stock" ? ui.stock.querySelector(".stock-top") : null;
  ui.hint.dataset.hint = !hint || hint.kind === "looking" ? "" : hint.kind === "slot" ? String(hint.slot) : hint.kind;
  if (target) {
    if (ui.hint.parentElement !== target) target.append(ui.hint);
    if (ui.hint.hidden) {
      ui.hint.hidden = false;
      motion.fadeIn(ui.hint, MOTION.hintFade);
    }
  } else {
    ui.hint.hidden = true;
    if (ui.hint.parentElement !== ui.playArea) ui.playArea.append(ui.hint);
  }
  const words = hintWords();
  if (ui.announce.textContent !== words) ui.announce.textContent = words;
}

function renderActions() {
  const { record, game } = current;
  labelFirst();
  const shown = new Set(ROWS[row]);
  for (const [name, button] of Object.entries(ui.buttons)) button.hidden = !shown.has(name);
  const playing = record.result === null;
  const back = !playing || game.moves.length === 0;
  ui.buttons.undo.disabled = back;
  ui.buttons.undoFive.disabled = back;
  const level = isLevel();
  // off while a hint is worked out, and after "This deal cannot be won from here." until something changes
  ui.buttons.hint.disabled = !playing || hint?.kind === "looking" || hint?.kind === "lost" || (dealing && !level);
  // while a new deal waits for the list, New game and Statistics are off; in the confirm row only
  // Keep playing can be pressed. (Phase 5) Restart is off with no move made.
  ui.buttons.newGame.disabled = level ? game.moves.length === 0 : dealing;
  ui.buttons.confirmYes.disabled = dealing && !level;
  ui.buttons.finishedNewGame.disabled = dealing;
  ui.buttons.finishedStats.disabled = dealing; // (re-check R1) off while a deal waits, as New game is
  // (Phase 6) the level board's button: its name (the whole sentence is read out)
  if (row === "level-board-open" && isLevel()) {
    const name = levelName(record.level);
    if (ui.buttons.playLevelBoard.dataset.name !== name) {
      labelButton(ui.buttons.playLevelBoard, "next", fill(LEVELS.levelBoard, { name }));
      ui.buttons.playLevelBoard.setAttribute("aria-label", fill(LEVELS.playLevelBoard, { name }));
      ui.buttons.playLevelBoard.dataset.name = name;
    }
  }
  $("actions").dataset.row = row;
}

function renderGame() {
  renderTable();
  const { key, text } = statusText();
  ui.status.dataset.message = key;
  ui.status.textContent = text;
  renderHintRing();
  renderActions();
}

function renderStats() {
  stats = latestStats(); // another tab or the installed app may have counted a game since
  scores = latestScores();
  scoring = latestScoring();
  const store = forWeek(latestLevels(), thisWeek());
  const g = stats.free;
  ui.statsNone.hidden = g.played > 0;
  ui.statsRows.hidden = g.played === 0;
  ui.statsNote.hidden = g.played === 0;
  ui.statsScoreNote.hidden = g.played === 0;
  ui.statsRows.dataset.played = String(g.played);
  const none = (v, f) => (v === null ? STATS.noneYet : f(v));
  // (Phase 5 addendum) free play's best and average on Version 2 to 4's scale are no longer shown
  fillRows(ui.statsRows, [
    ["played", STATS.played, String(g.played)],
    ["won", STATS.won, String(g.won)],
    ["lost", STATS.lost, String(g.lost)],
    ["percent", STATS.percent, none(winPercent(g), (n) => fill(STATS.percentValue, { n }))],
    ["fewest", STATS.fewest, none(g.fewestMoves, String)],
    ["clean", STATS.clean, String(g.wonClean)],
    ["xp", STATS.xp, number(scores.xp)],
  ]);
  // (Phase 5 addendum) the scores on the new scale, free play and levels together; (after the fresh
  // review) with the total XP when free play's rows, which hold it, are not shown
  const scored = scoring.scored > 0;
  const xpHere = g.played === 0 && scores.xp > 0;
  ui.statsScoresGroup.hidden = !scored && !xpHere;
  ui.statsScoresRows.hidden = !scored && !xpHere;
  ui.statsScoresNote.hidden = !scored;
  ui.statsScoresRows.dataset.scored = String(scoring.scored);
  fillRows(ui.statsScoresRows, [
    ...(xpHere ? [["xp", STATS.xp, number(scores.xp)]] : []),
    ...(scored ? [
    ["score-best", STATS.best, none(scoring.best, number)],
    ["score-average", STATS.average, none(averageOf(scoring), number)],
    ["scored", STATS.gamesScored, number(scoring.scored)],
    ["streak", STATS.streak, String(scoring.streak)],
    ...BANDS.map((band, i) => [`band-${band}`, fill(STATS.band, { n: number(band) }), number(scoring.bands[i])]),
    ] : []),
  ]);
  // (Phase 5) the levels: boards, levels and weeks, the level totals
  const lg = store.games;
  const any = lg.played > 0 || store.levels > 0 || store.boards.some(Boolean);
  ui.statsLevelsGroup.hidden = !any;
  ui.statsLevelsRows.hidden = !any;
  ui.statsLevelsNote.hidden = !any;
  ui.statsLevelsRows.dataset.played = String(lg.played);
  const totals = [];
  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    if (store.scores.slice(place(level, 1), place(level, LEVEL_BOARD)).some((x) => x !== null)) {
      totals.push([`week-${level}`, fill(STATS.levelThisWeek, { name: levelName(level) }), number(levelTotal(store.scores, level))]);
    }
  }
  fillRows(ui.statsLevelsRows, any ? [
    ["boards-played", STATS.boardsPlayed, String(lg.played)],
    ["boards-won", STATS.boardsWon, String(lg.won)],
    ["boards-lost", STATS.boardsLost, String(lg.lost)],
    ["levels", STATS.levelsFinished, String(store.levels)],
    ["weeks", STATS.weeksDone, String(store.weeks)],
    ["best-total", STATS.bestTotal, none(store.bestTotal, number)],
    ["reached", STATS.reached, String(store.reached)],
    ...totals,
  ] : []);
  // (Phase 4) the deal saved now, in progress or finished: the numbers the info line showed
  const deal = freeGame;
  ui.statsDealGroup.hidden = !deal;
  ui.statsDealRows.hidden = !deal;
  ui.statsDealRows.dataset.deal = deal ? String(deal.record.deal) : "";
  fillRows(ui.statsDealRows, deal ? [
    ["deal", STATS.deal, String(deal.record.deal)],
    ["moves", STATS.moves, String(deal.game.moves.length)],
    ["undos", STATS.undos, String(deal.record.undos)],
    ["hints", STATS.hints, String(deal.record.hints)],
  ] : []);
  // (Phase 5) the level board saved now, while its week lasts (after the fresh review: a board of a week
  // that has ended is not shown as if it were this week's)
  const board = levelGame && levelGame.record.week === thisWeek() ? levelGame : null;
  ui.statsBoardGroup.hidden = !board;
  ui.statsBoardRows.hidden = !board;
  fillRows(ui.statsBoardRows, board ? [
    ["level", STATS.level, fill(LEVELS.level, { n: board.record.level, name: levelName(board.record.level) })],
    ["board", STATS.board, board.record.board === LEVEL_BOARD ? fill(LEVELS.levelBoard, { name: levelName(board.record.level) }) : String(board.record.board)],
    ["moves", STATS.moves, String(board.game.moves.length)],
    ["undos", STATS.undos, String(board.record.undos)],
    ["hints", STATS.hints, String(board.record.hints)],
  ] : []);
}

function fillRows(list, rows) {
  list.replaceChildren();
  for (const [id, label, value] of rows) {
    const div = document.createElement("div");
    div.className = "stats-row";
    div.dataset.row = id;
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    div.append(dt, dd);
    list.append(div);
  }
}

// A large choice: a radio covering the whole choice, its mark, its words and (optionally) a picture.
function choiceLabel(name, value, words, { checked, disabled, picture, cls = ["option"] }) {
  const label = document.createElement("label");
  label.classList.add(...cls);
  label.dataset.value = value;
  const input = document.createElement("input");
  input.type = "radio";
  input.name = name;
  input.value = value;
  input.checked = checked;
  input.disabled = disabled;
  if (disabled) {
    label.dataset.locked = "true";
    input.setAttribute("aria-label", `${words}, ${A11Y.locked}`);
  }
  input.addEventListener("change", () => {
    if (!input.checked || input.disabled) return;
    if (name === "theme" && THEME_IDS.includes(value)) chooseStyle({ theme: value });
    if (name === "back" && backUnlocked(levelStore, value)) chooseStyle({ back: value });
    if (name === "table" && tableUnlocked(levelStore, value)) chooseStyle({ table: value });
  });
  const mark = document.createElement("span");
  mark.className = "mark";
  mark.setAttribute("aria-hidden", "true");
  const text = document.createElement("span");
  text.className = "choice-name";
  text.textContent = words;
  label.append(input);
  if (picture) label.append(picture);
  else label.append(mark);
  label.append(text);
  if (disabled) label.append(icon("lock"));
  return label;
}

function backPicture(back) {
  const span = document.createElement("span");
  span.className = "back-preview";
  span.setAttribute("aria-hidden", "true");
  span.append(drawBack(back));
  return span;
}

// The Settings screen: the choices as they are, and each deck's King, Queen and Jack of hearts; (Phase
// 5) the theme, the card backs by level (locked ones say how to unlock them) and the tables.
function renderSettings() {
  for (const input of ui.layoutInputs) input.checked = input.value === look.layout;
  for (const input of ui.deckInputs) input.checked = input.value === look.deck;
  for (const preview of ui.previews) {
    if (preview.childElementCount) continue;
    for (const card of [38, 37, 36]) {
      const span = document.createElement("span");
      span.className = "preview-card";
      span.append(drawFace(card, preview.dataset.deck));
      preview.append(span);
    }
  }
  levelStore = forWeek(latestLevels(), thisWeek());
  const shown = shownStyle();
  ui.themeList.replaceChildren(...THEME_IDS.map((t) => choiceLabel("theme", t, THEMES[t].name, { checked: t === shown.theme, disabled: false })));
  const rows = [choiceLabel("back", DEFAULT_BACK, SETTINGS.blue, { checked: shown.back === DEFAULT_BACK, disabled: false, picture: backPicture(DEFAULT_BACK), cls: ["back-choice"] })];
  const blueRow = document.createElement("div");
  blueRow.className = "back-row";
  blueRow.dataset.level = "0";
  blueRow.append(...rows);
  const backRows = [blueRow];
  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    const locked = levelStore.backs < level;
    const wrap = document.createElement("div");
    wrap.className = "back-group";
    wrap.dataset.level = String(level);
    wrap.dataset.locked = String(locked);
    const title = document.createElement("p");
    title.className = "back-row-title";
    title.textContent = fill(SETTINGS.backRow, { n: level });
    const grid = document.createElement("div");
    grid.className = "back-row";
    grid.dataset.level = String(level);
    for (const theme of THEME_IDS) {
      const back = `${theme}-${level}`;
      grid.append(choiceLabel("back", back, THEMES[theme].levels[level - 1], { checked: shown.back === back, disabled: locked, picture: backPicture(back), cls: ["back-choice"] }));
    }
    wrap.append(title, grid);
    if (locked) {
      const note = document.createElement("p");
      note.classList.add("choice-note", "back-note");
      note.textContent = fill(SETTINGS.backLocked, { n: level });
      wrap.append(note);
    }
    backRows.push(wrap);
  }
  ui.backList.replaceChildren(...backRows);
  ui.tableList.replaceChildren(...TABLES.map((t) => {
    const swatch = document.createElement("span");
    swatch.className = "table-swatch";
    swatch.dataset.table = t;
    swatch.setAttribute("aria-hidden", "true");
    return choiceLabel("table", t, TABLE_NAMES[t], { checked: shown.table === t, disabled: !tableUnlocked(levelStore, t), picture: swatch, cls: ["option", "table-choice"] });
  }));
  const allTables = levelStore.weeks >= TABLES.length - 1;
  ui.tableNote.textContent = allTables ? SETTINGS.allTables : SETTINGS.tableLocked;
  ui.tableNote.dataset.state = allTables ? "all" : "locked";
}

// ---- The Levels screen (Phase 5) ----

// The level's next board to win: one of its three boards, then (Phase 6) its level board; 0 if none.
function nextUnwon(level, boards = levelStore.boards) {
  for (let b = 1; b <= BOARD_COUNT; b += 1) if (!boards[place(level, b)]) return b;
  return boards[place(level, LEVEL_BOARD)] ? 0 : LEVEL_BOARD;
}

// The week as it stands: a level game of a closed week left unfinished is removed quietly (counted
// nowhere), and a store for an older week starts the week's ticks again (saved, so the new week's
// words are said once). Returns whether a new week has begun since the levels were last played.
function catchUpWeek() {
  const week = thisWeek();
  const stored = latestLevels();
  const older = stored.week !== week;
  const playedOld = Boolean(levelGame && levelGame.record.week !== week);
  const began = older && (hasTicks(stored) || playedOld);
  if (levelGame && levelGame.record.week !== week && levelGame.record.result === null && current !== levelGame) {
    levelGame = null;
    clearLevelGame(storage);
  }
  levelStore = forWeek(stored, week);
  // saved once moved, so the new week's words are said once (nothing is written for a player who has
  // never played a level)
  if ((older && stored.week !== null) || began) saveLevels(storage, levelStore);
  return began;
}

function renderLevels() {
  const week = thisWeek();
  levelStore = forWeek(latestLevels(), week);
  levelsDay = ukDayNumber();
  const boards = levelStore.boards;
  const theme = shownStyle().theme;
  ui.levels.dataset.week = String(week);
  ui.levelsTheme.textContent = THEMES[theme].name;
  ui.levelsNewWeek.hidden = !newWeekNote;
  ui.levelsNewWeek.textContent = newWeekNote ? LEVELS.newWeek : "";
  const left = daysLeft();
  ui.levelsEnds.textContent = weekDone(boards) ? LEVELS.weekDone : LEVELS.ends;
  ui.levelsEnds.dataset.state = weekDone(boards) ? "done" : "open";
  ui.levelsLeft.textContent = left === 1 ? LEVELS.lastDay : fill(LEVELS.daysLeft, { n: left });
  ui.levelsLeft.dataset.left = String(left);
  ui.levelsConfirm.hidden = !pendingBoard;
  if (pendingBoard && levelGame) {
    ui.levelsConfirmText.textContent = fill(LEVELS.switchBoard, { b: pendingBoard.board, name: levelName(pendingBoard.level), old: levelGame.record.board });
  }
  const playing = levelGame && levelGame.record.result === null && levelGame.record.week === week ? levelGame.record : null;
  // the next board to win: in the lowest open level that is not finished
  let next = null;
  for (let level = 1; level <= LEVEL_COUNT && !next; level += 1) if (isOpen(boards, level) && !levelDone(boards, level)) next = { level, board: nextUnwon(level) };
  const items = [];
  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    const open = isOpen(boards, level);
    const done = levelDone(boards, level);
    const li = document.createElement("li");
    li.className = "level-row";
    li.dataset.level = String(level);
    li.dataset.state = done ? "finished" : open ? "open" : "locked";
    const back = `${theme}-${level}`;
    const picture = document.createElement("span");
    picture.className = "level-picture";
    picture.dataset.unlocked = String(levelStore.backs >= level);
    picture.setAttribute("aria-hidden", "true");
    picture.append(drawBack(back));
    if (levelStore.backs < level) picture.append(icon("lock"));
    const words = document.createElement("div");
    words.className = "level-words";
    const name = document.createElement("p");
    name.className = "level-name";
    name.textContent = fill(LEVELS.level, { n: level, name: levelName(level) });
    const status = document.createElement("p");
    status.className = "level-status";
    status.textContent = done ? LEVELS.finished : open ? LEVELS.open : fill(LEVELS.opensAfter, { name: levelName(level - 1) });
    words.append(name, status);
    const buttons = document.createElement("div");
    buttons.className = "level-boards";
    for (let b = 1; b <= LEVEL_BOARD; b += 1) {
      const won = boards[place(level, b)];
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.board = String(b);
      button.dataset.won = String(won);
      const inGame = Boolean(playing && playing.level === level && playing.board === b);
      button.dataset.playing = String(inGame);
      if (next && next.level === level && next.board === b) button.classList.add("primary");
      button.disabled = !boardOpen(boards, level, b);
      if (b === LEVEL_BOARD) {
        // (Phase 6) the level board: the level's back in small, and its name
        button.classList.add("board-button", "level-board-button");
        button.setAttribute("aria-label", fill(won ? LEVELS.levelBoardWon : inGame ? LEVELS.levelBoardPlaying : LEVELS.levelBoard, { name: levelName(level) }));
        const mini = document.createElement("span");
        mini.className = "level-board-mini";
        mini.setAttribute("aria-hidden", "true");
        mini.append(drawBack(back));
        const label = document.createElement("span");
        label.className = "level-board-words";
        label.textContent = fill(LEVELS.levelBoard, { name: levelName(level) });
        button.append(mini, label);
      } else {
        button.classList.add("board-button");
        button.setAttribute("aria-label", fill(won ? LEVELS.boardWon : inGame ? LEVELS.boardPlaying : LEVELS.board, { n: b }));
        const digit = document.createElement("span");
        digit.textContent = String(b);
        button.append(digit);
      }
      if (won) button.append(icon("tick"));
      button.addEventListener("click", () => playBoard(level, b));
      buttons.append(button);
    }
    li.append(picture, words, buttons);
    if (open && !done && !threeDone(boards, level)) {
      const note = document.createElement("p");
      note.className = "level-board-note";
      note.textContent = fill(LEVELS.levelBoardLocked, { name: levelName(level) });
      li.append(note);
    }
    items.push(li);
  }
  ui.levelsList.replaceChildren(...items);
}

function openLevels() {
  motion.finishAll();
  if (screen !== "start") return;
  cancelWaitingDeal();
  newWeekNote = catchUpWeek();
  pendingBoard = null;
  screen = "levels";
  render();
}

// Plays a board of this week: continues its game, asks first if another board has a game going, or
// starts it (again).
function playBoard(level, board) {
  motion.finishAll();
  const week = thisWeek();
  // (after the Phase 6 fresh review) the week's store is looked at, not kept, until the board is open:
  // kept, a new week's empty store would hide that a week with ticks has just closed
  const store = forWeek(latestLevels(), week);
  if (!boardOpen(store.boards, level, board)) {
    // a Levels screen left open over Sunday midnight: drawn again at once for the new week, with its words
    if (screen === "levels") toLevels();
    return;
  }
  levelStore = store;
  const r = levelGame?.record;
  if (r && r.result === null && r.week === week && r.level === level && r.board === board) {
    openLevelGame();
    return;
  }
  if (r && r.result === null && r.week === week && levelGame.game.moves.length > 0 && screen === "levels") {
    pendingBoard = { level, board };
    render();
    return;
  }
  startBoard(level, board);
}

function startBoard(level, board) {
  motion.finishAll();
  stopCelebrations();
  cancelWaitingDeal();
  // (after the Phase 5 fresh review) only a board of a level open this week; (Phase 6) and a level
  // board only once its three boards are won
  // (after the Phase 6 fresh review: looked at before it is kept, as in playBoard)
  const store = forWeek(latestLevels(), thisWeek());
  if (!boardOpen(store.boards, level, board)) {
    toLevels();
    return;
  }
  levelStore = store;
  const record = newLevelRecord(thisWeek(), level, board, newGameId());
  levelGame = { record, game: Game.fromDeal(record.deal) };
  saveLevelGame(storage, record);
  openLevelGame();
}

function openLevelGame() {
  clearPeak(); // (after the Phase 6 fresh review)
  pendingBoard = null;
  current = levelGame;
  hint = null;
  hintAsk += 1;
  notTouching = false;
  screen = current.record.result === null ? "game" : "finished";
  row = current.record.result === null ? "normal" : levelRow();
  markLevelScreen(true);
  render();
}

// A one-time mark while a level board is open, so a reload opens it again (a fresh start of the app
// opens as before).
function markLevelScreen(on) {
  try {
    if (on) sessionStorage.setItem(LEVEL_MARK, "1");
    else sessionStorage.removeItem(LEVEL_MARK);
  } catch {
    // without sessionStorage a reload opens the start screen
  }
}

function levelMarked() {
  try {
    return sessionStorage.getItem(LEVEL_MARK) === "1";
  } catch {
    return false;
  }
}

// The finished row of a level game: lost: Try again; won with another board of its level to win: Next
// board; otherwise (its level finished, or its week ended) Levels only.
function levelRow() {
  const r = levelGame.record;
  const week = thisWeek();
  if (r.week !== week) return "level-closed";
  if (r.result === "lost") return "level-lost";
  const store = forWeek(latestLevels(), week);
  const next = nextUnwon(r.level, store.boards);
  if (next === LEVEL_BOARD) return "level-board-open"; // (Phase 6)
  return next ? "level-won" : "level-closed";
}

// ---- The level-complete screen and the fireworks (Phase 5) ----

function renderLevelDone() {
  const c = celebration;
  if (!c) return;
  ui.levelDone.dataset.level = String(c.level);
  ui.levelDone.dataset.week = String(c.weekDone);
  ui.doneTitle.textContent = fill(LEVEL_DONE.title, { n: c.level, name: levelName(c.level) });
  const back = `${shownStyle().theme}-${c.level}`;
  ui.doneBack.dataset.back = back;
  ui.doneBack.replaceChildren(drawBack(back));
  const lines = [
    ["back", c.firstBack ? fill(LEVEL_DONE.newBack, { name: levelName(c.level) }) : LEVEL_DONE.hadBack],
  ];
  if (c.firstBack) {
    lines.push(["back-settings", LEVEL_DONE.inSettings]);
    lines.push(["every-theme", fill(LEVEL_DONE.everyTheme, { n: c.level })]);
  }
  lines.push(["xp", fill(LEVEL_DONE.xp, { n: number(XP_LEVEL) })]);
  // (Phase 6) the level board's score on its own line; the level total is boards 1 to 3 only
  lines.push(["level-board-score", fill(LEVEL_DONE.levelBoardScore, { name: levelName(c.level), n: number(c.score) })]);
  lines.push(["level-total", fill(LEVEL_DONE.levelTotal, { n: number(c.total) })]);
  if (c.weekDone) {
    lines.push(["week", LEVEL_DONE.weekDone]);
    lines.push(["week-xp", fill(LEVEL_DONE.weekXp, { n: number(XP_WEEK) })]);
    lines.push(["table", c.table ? fill(LEVEL_DONE.newTable, { name: TABLE_NAMES[c.table] }) : LEVEL_DONE.allTables]);
    if (c.table) lines.push(["table-settings", LEVEL_DONE.inSettings]);
  }
  ui.doneLines.replaceChildren(...lines.map(([key, text]) => {
    const p = document.createElement("p");
    p.dataset.line = key;
    p.textContent = text;
    return p;
  }));
  ui.nextLevel.hidden = c.level === LEVEL_COUNT;
  // (Phase 6) one tap to use the back, and the table, just unlocked
  const shown = shownStyle();
  ui.useBack.hidden = !backUnlocked(levelStore, back);
  ui.useBack.textContent = shown.back === back ? LEVEL_DONE.usingBack : LEVEL_DONE.useBack;
  ui.useBack.disabled = shown.back === back;
  ui.useBack.dataset.back = back;
  ui.useTable.hidden = !c.table || !tableUnlocked(levelStore, c.table);
  ui.useTable.textContent = c.table && shown.table === c.table ? LEVEL_DONE.usingTable : LEVEL_DONE.useTable;
  ui.useTable.disabled = Boolean(c.table && shown.table === c.table);
  ui.useTable.dataset.table = c.table ?? "";
}

const fireworks = createFireworks({ canvas: ui.fireworks, glow: ui.glow, reduced: () => reduceMotion() });

// After a winning move has been drawn: the board's small show once the last card has landed, or the
// level-complete screen (with its show) at that moment.
function celebrateAfter(length) {
  if (!pendingShow) return;
  clearTimeout(celebrateTimer);
  celebrateTimer = setTimeout(celebrateNow, length);
}

function celebrateNow() {
  clearTimeout(celebrateTimer);
  celebrateTimer = 0;
  const kind = pendingShow;
  pendingShow = "";
  if (!kind) return false;
  if (kind === "board") {
    if (screen === "finished" && isLevel()) fireworks.play("board");
    return false;
  }
  screen = "level-done";
  markLevelScreen(false);
  render();
  fireworks.play(kind);
  return true;
}

// A tap that comes before the level-complete screen opens opens it at once (it is shown once).
function flushCelebration() {
  return pendingShow === "level" || pendingShow === "week" ? celebrateNow() : false;
}

function stopCelebrations() {
  clearTimeout(celebrateTimer);
  celebrateTimer = 0;
  pendingShow = "";
  fireworks.stop();
}

// The offer of a new version: its state is kept up to date on every screen, but it is shown only on the
// start screen, never during a game.
function renderOffer() {
  const ready = updates.ready();
  ui.updateOffer.dataset.state = ready ? "ready" : "";
  ui.updateOffer.hidden = !ready || screen !== "start";
  const n = ready ? updates.waitingNumber?.() ?? null : null;
  ui.updateOfferText.textContent = n === null ? UPDATE.ready : fill(UPDATE.readyNumber, { n });
}

// (Phase 6) The level total shown in a level game on boards 1 to 3: the other two boards' best winning
// scores this week plus this board's score as it goes (never the level board's). (After the Phase 6
// fresh review) once the board is won, the level's total as kept: each board's best winning score, so a
// replay with a lower score shows the same total as Statistics.
function shownLevelTotal() {
  const r = current.record;
  const store = forWeek(levelStore.week === r.week ? levelStore : latestLevels(), r.week);
  if (r.result === "won") return levelTotal(store.scores, r.level);
  return runningTotal(store.scores, r.level, r.board, scoreOf(current.game));
}

// The header: the XP on every screen, the back button off the start screen, the score in a game.
// (Phase 6) On a level's boards 1 to 3: "Level: n" over "Board: n"; on the level board and in free play
// "Score: n".
function renderHeader() {
  scores = screen === "stats" ? scores : latestScores();
  ui.xp.dataset.xp = String(scores.xp);
  ui.xpText.textContent = fill(HEADER.xp, { n: number(scores.xp) });
  const board = screen === "game" || screen === "finished";
  const score = board ? scoreOf(current.game) : null;
  const carried = board && isLevel() && current.record.board !== LEVEL_BOARD;
  const total = carried ? shownLevelTotal() : null;
  ui.levelScore.dataset.score = total === null ? "" : String(total);
  ui.levelScore.textContent = total === null ? "" : fill(HEADER.level, { n: number(total) });
  ui.score.dataset.score = score === null ? "" : String(score);
  ui.score.textContent = score === null ? "" : fill(carried ? HEADER.board : HEADER.score, { n: number(score) });
  ui.cardsLeft.textContent = board ? fill(HEADER.cardsLeft, { n: current.game.peaksLeft }) : "";
}

function render() {
  ui.body.dataset.screen = screen;
  ui.body.dataset.kind = current && isLevel() ? "level" : "free"; // (Phase 5) a level game or free play
  applyBack(); // (Phase 6) a level board's own back, while it is open
  // the hint's worker is made when a game opens, so its code is the same version as this page's
  if (screen === "game" && inProgress()) solverWorker();
  renderOffer();
  const board = screen === "game" || screen === "finished";
  ui.start.hidden = screen !== "start";
  ui.playArea.hidden = !board;
  ui.stats.hidden = screen !== "stats";
  ui.settings.hidden = screen !== "settings";
  ui.levels.hidden = screen !== "levels";
  ui.levelDone.hidden = screen !== "level-done";
  ui.back.hidden = screen === "start";
  if (screen === "stats") renderStats();
  if (screen === "settings") renderSettings();
  if (screen === "levels") renderLevels();
  if (screen === "level-done") renderLevelDone();
  renderHeader();
  ui.sub.textContent = "";
  if (screen === "start") {
    ui.title.textContent = APP.name;
    ui.sub.textContent = APP.game;
    ui.play.textContent = freeInProgress() ? START.continue : START.play;
    ui.play.disabled = dealing;
    // while the list loads Play is simply off (no words); only a failure is said
    ui.dealError.dataset.state = dealState;
    ui.dealError.hidden = dealState !== "failed";
    ui.dealErrorText.textContent = DEALS.failed;
    ui.dealRetry.hidden = dealState !== "failed" || freeInProgress();
    ui.dealRetry.disabled = dealing;
  } else if (board) {
    const r = current.record;
    ui.title.textContent = !isLevel()
      ? fill(GAME.title, { n: r.deal })
      : r.board === LEVEL_BOARD
        ? fill(LEVELS.levelBoardTitle, { n: r.level, name: levelName(r.level) }) // (Phase 6)
        : fill(LEVELS.gameTitle, { n: r.level, name: levelName(r.level), b: r.board });
    renderGame();
  } else if (screen === "levels" || screen === "level-done") {
    ui.title.textContent = LEVELS.title;
  } else {
    ui.title.textContent = screen === "settings" ? SETTINGS.title : STATS.title;
  }
}

// ---- The animations (motion.js): pictures only, made after the state has changed ----

const clone = (game) => new Game(game.layout, game.moves);
const elementOf = (key) => (key === "waste" ? ui.waste : key === "stock" ? ui.stock : slots[Number(key.slice(5))]);

const motion = createMotion({
  layer: ui.flying,
  body: ui.body,
  element: elementOf,
  rect: (key) => {
    if (key === "stock-top") {
      // where the stock's top card lies (also when the stock is empty): its left part, a card's size
      const stock = ui.stock.getBoundingClientRect();
      const waste = ui.waste.getBoundingClientRect();
      return new DOMRect(stock.left, stock.top, waste.width, waste.height);
    }
    return elementOf(key).getBoundingClientRect();
  },
  drawFace,
  drawBack: () => drawBack(),
  drawStock,
  reduced: () => reduceMotion(),
});

// After a move or an undo has changed the state and been drawn: its pictures, and on the finished
// screen the result's line fading in once the last card has landed. Returns how long they take.
function animateSteps(steps) {
  const length = motion.play(steps);
  if (screen === "finished" && length > 0) motion.fadeIn(ui.status, MOTION.finishFade, length);
  return length;
}

// A card that does not fit gives a short, calm shake (its drawing moves, never its place).
// With reduced motion nothing moves: the card gets a dark outline for NO_FIT_MS instead. Neither is
// announced.
function shake(button) {
  if (reduceMotion()) {
    clearTimeout(button.noFitTimer);
    button.classList.add("no-fit");
    button.noFitTimer = setTimeout(() => button.classList.remove("no-fit"), MOTION.noFit);
    return;
  }
  if (typeof Element.prototype.animate !== "function") return;
  const drawing = button.querySelector("svg");
  drawing?.animate(
    [{ transform: "translateX(0)" }, { transform: "translateX(-3px)" }, { transform: "translateX(3px)" }, { transform: "translateX(-2px)" }, { transform: "translateX(0)" }],
    { duration: MOTION.shake, easing: "ease-in-out" },
  );
}

// ---- Playing ----

function save() {
  if (isLevel()) saveLevelGame(storage, current.record);
  else saveGame(storage, current.record);
}

// The newest statistics are taken first (latestStats), so a count from another tab or the installed
// app is never overwritten by this page's older copy, and with storage blocked or full the session's own
// count still goes on.
// The statistics and the score stores are counted under the same rules, each with its own guard.
// (Phase 5) A free play game counts in free play's statistics; a level game in the levels' own group;
// both add their score to the XP and to the new scale's store. A level board won in its own week is
// ticked, and a level or a week finished by that tick adds its XP reward (once: see levels.js).
// Returns the tick (or null).
// (After the Phase 5 fresh review) Each stream's own guard decides whether a game is new: free play's
// statistics (lastCounted) and the levels' store (counted, level games only), never the score store's
// list of 20 ids shared by both streams (a finished game stays saved in its own key until the next game
// of its kind, so it could fall off that list and be added again). The XP is added only when the
// stream's guard counts the game now (and the score store's own list agrees). A level game of a closed
// week is counted in the store as it stands, without moving it to this week, so the Levels screen can
// still say a new week has begun; only a game of this week ticks a board.
function countIfFinished(entry) {
  const { record, game } = entry;
  if (record.result === null) return null;
  const score = scoreOf(game);
  let tick = null;
  let counted;
  if (entry === levelGame) {
    const week = thisWeek();
    const latest = latestLevels();
    const fresh = record.week === week ? forWeek(latest, week) : latest;
    let store = addLevelGame(fresh, record);
    counted = store !== fresh;
    if (record.result === "won" && record.week === week) {
      tick = tickBoard(store, record.week, record.level, record.board, score);
      store = tick.store;
    }
    if (store !== latest) {
      levelStore = store;
      saveLevels(storage, levelStore);
    }
  } else {
    const fresh = latestStats();
    stats = addGame(fresh, record);
    counted = stats !== fresh;
    if (counted) saveStats(storage, stats);
  }
  const freshScores = latestScores();
  scores = addXp(counted ? addGameXp(freshScores, record, score) : freshScores, tick ? rewardXp(tick) : 0);
  if (scores !== freshScores) saveScores(storage, scores);
  const freshScoring = latestScoring();
  scoring = addScoring(freshScoring, record, score, longestStreak(game), entry === levelGame ? "level" : "free");
  if (scoring !== freshScoring) saveScoring(storage, scoring);
  return tick;
}

// The statistics only ever grow, so the copy with more games played is the newest: storage's when
// another tab or the installed app has counted a game, this page's own when storage is blocked or full
// (then counting still works for the session).
function latestStats() {
  const fresh = loadStats(storage);
  return fresh.free.played >= stats.free.played ? fresh : stats;
}

// The same for the score store: the copy with more XP is the newest (Phase 5: since Version 5 only the
// XP grows there).
function latestScores() {
  const fresh = loadScores(storage);
  return fresh.xp >= scores.xp ? fresh : scores;
}

// (Phase 5) The scores on the new scale: the copy with more games scored.
function latestScoring() {
  const fresh = loadScoring(storage);
  return fresh.scored >= scoring.scored ? fresh : scoring;
}

// (Phase 5) The levels' store: the newer copy (levels.js, newer).
function latestLevels() {
  return newer(loadLevels(storage), levelStore);
}

// (Phase 6) After a play of a peak's top card: "Peak cleared: n." for MOTION.peak (n is that peak's bonus,
// by the order the peaks were cleared), fading over its last MOTION.peakFade; any later move, a hint or a
// question replaces it at once.
function showPeak(move) {
  clearPeak();
  if (!PEAK_TOPS.includes(move)) return;
  const cleared = PEAK_TOPS.filter((s) => current.game.isCleared(s)).length;
  // (after the Phase 6 fresh review) the line belongs to this game: it is never shown for another, and
  // its end draws the screen again only while this game is still on it
  const of = current;
  peak = { n: SCORE.peaks[cleared - 1], of, timer: setTimeout(() => {
    clearPeak();
    if (current === of && (screen === "game" || screen === "finished")) render();
  }, MOTION.peak) };
  if (!reduceMotion() && typeof ui.status.animate === "function") {
    peak.fade = ui.status.animate([{ opacity: 1 }, { opacity: 1, offset: (MOTION.peak - MOTION.peakFade) / MOTION.peak }, { opacity: 0 }], { duration: MOTION.peak });
  }
}

function clearPeak() {
  if (!peak) return;
  clearTimeout(peak.timer);
  peak.fade?.cancel();
  peak = null;
}

function afterMove() {
  cancelWaitingDeal();
  clearPeak();
  const { game, record } = current;
  record.moves = [...game.moves];
  hint = null;
  hintAsk += 1;
  notTouching = false;
  dealState = "";
  row = "normal";
  const status = game.status;
  if (status !== "playing") {
    record.result = status;
    save();
    const tick = countIfFinished(current);
    screen = "finished";
    if (isLevel()) {
      row = levelRow();
      if (record.result === "won") {
        if (tick?.level) {
          // (Phase 6) the level board's own score, and the level's total of boards 1 to 3
          celebration = { level: tick.level, firstBack: levelStore.backWeeks[tick.level - 1] === record.week, weekDone: tick.weekDone, table: tick.table, score: scoreOf(game), total: levelTotal(levelStore.scores, tick.level) };
          pendingShow = tick.weekDone ? "week" : "level";
        } else pendingShow = "board";
      }
    } else row = "finished";
  } else {
    save();
  }
  render();
}

function canTap() {
  return screen === "game" && inProgress() && row === "normal";
}

// Every tap first ends the pictures still running (motion.finishAll), so a tap never waits.
function tapSlot(slot) {
  motion.finishAll();
  if (!canTap()) return;
  const { game } = current;
  if (!game.isFaceUp(slot)) return;
  if (!game.canPlay(slot)) {
    hint = null;
    hintAsk += 1;
    row = "normal";
    notTouching = true;
    shake(slots[slot]);
    render();
    return;
  }
  const before = clone(game);
  game.apply(slot);
  afterMove();
  const length = animateSteps([{ before, after: clone(game), move: slot, undo: false }]);
  // (Phase 6) after the pictures are made (a tap's first step ends every running animation)
  showPeak(slot);
  if (peak) render();
  celebrateAfter(length);
}

function tapStock() {
  motion.finishAll();
  if (!canTap()) return;
  const { game } = current;
  if (game.stockLeft === 0) return;
  const before = clone(game);
  game.apply(TURN);
  afterMove();
  celebrateAfter(animateSteps([{ before, after: clone(game), move: TURN, undo: false }]));
}

// Takes back up to n moves (Undo: 1; Undo 5: UNDO_MANY, or as many as there are). The undo count goes
// up by the number taken back; the pictures play the steps back one after another.
function undoMoves(n) {
  motion.finishAll();
  if (!inProgress() || current.game.moves.length === 0 || row !== "normal") return;
  const { game, record } = current;
  const steps = [];
  for (let i = 0; i < n && game.moves.length > 0; i += 1) {
    const before = clone(game);
    const move = game.undo();
    steps.push({ before, after: clone(game), move, undo: true });
  }
  record.undos += steps.length;
  afterMove();
  animateSteps(steps);
}

// ---- Hints: the solver in its own worker, from the current position ----

let worker = null;
const waiting = new Map();
let asks = 0;

function solverWorker() {
  if (worker) return worker;
  try {
    worker = new Worker("js/solver-worker.js", { type: "module" });
    worker.addEventListener("message", (event) => {
      const done = waiting.get(event.data?.id);
      if (done) done(event.data);
    });
    worker.addEventListener("error", () => {
      for (const done of waiting.values()) done(null);
      worker = null;
    });
  } catch {
    worker = null;
  }
  return worker;
}

function askSolver(position) {
  return new Promise((resolve) => {
    const w = solverWorker();
    if (!w) {
      resolve(null);
      return;
    }
    asks += 1;
    const id = asks;
    const timer = setTimeout(() => finish(null), HINT_TIMEOUT_MS);
    function finish(answer) {
      clearTimeout(timer);
      waiting.delete(id);
      resolve(answer);
    }
    waiting.set(id, finish);
    w.postMessage({ id, position });
  });
}

async function askHint() {
  motion.finishAll();
  if (!inProgress() || hint?.kind === "looking" || hint?.kind === "lost" || row !== "normal") return;
  cancelWaitingDeal(); // a deal still waiting for the list is dropped
  current.record.hints += 1;
  save();
  notTouching = false;
  dealState = ""; // a failed list's line goes once the player does something else
  row = "normal";
  clearPeak(); // (Phase 6)
  hint = { kind: "looking" };
  hintAsk += 1;
  const mine = hintAsk;
  const asked = current;
  render();
  const answer = await askSolver(current.game.position());
  if (mine !== hintAsk || current !== asked || !inProgress()) return; // the player moved meanwhile
  if (answer?.status === "won" && answer.first !== null && answer.first !== undefined) {
    hint = answer.first === TURN ? { kind: "stock" } : { kind: "slot", slot: answer.first };
    // the solver's first move is always legal; checked again here so nothing else is ever shown
    if (hint.kind === "slot" ? !current.game.canPlay(hint.slot) : current.game.stockLeft === 0) hint = { kind: "none" };
  } else if (answer?.status === "lost") {
    hint = { kind: "lost" };
  } else {
    hint = { kind: "none" };
  }
  render();
}

// ---- Starting, ending and leaving deals ----

function startDeal(n, fromList) {
  motion.finishAll();
  clearPeak(); // (after the Phase 6 fresh review)
  freeGame = { record: newGameRecord(n, newGameId(), fromList), game: Game.fromDeal(n) };
  current = freeGame;
  hint = null;
  hintAsk += 1;
  notTouching = false;
  row = "normal";
  screen = "game";
  save();
  render();
}

// A deal waiting for the list is cancelled by Keep playing, Continue, any move, Undo, Back and
// Statistics: its ticket is no longer the current one, so it never gives up the game or deals.
function cancelWaitingDeal() {
  if (!dealing) return;
  dealTicket += 1;
  dealing = false;
  dealState = "";
}

async function newDeal() {
  if (dealing) return; // a second tap while the list is on its way is ignored
  dealing = true;
  dealTicket += 1;
  const ticket = dealTicket;
  if (!deals) {
    dealState = "loading";
    render();
  }
  const ready = await loadDeals();
  if (ticket !== dealTicket) return; // cancelled meanwhile: nothing changes
  dealing = false;
  if (!ready) {
    // nothing is dealt and the game is kept. On the game screen the message line says why; from the
    // finished screen (as in Version 1) and from the start screen, the start screen says why and
    // offers Try again; the finished game stays saved (a reload opens it again, as in Version 1).
    dealState = "failed";
    if (screen === "finished") screen = "start";
    row = screen === "game" ? "normal" : row;
    render();
    return;
  }
  dealState = "";
  if (freeInProgress() && freeGame.game.moves.length > 0) {
    freeGame.record.result = "gave-up";
    saveGame(storage, freeGame.record);
    countIfFinished(freeGame);
  }
  startDeal(nextListedDeal(), true);
}

function openStats(from) {
  motion.finishAll();
  cancelWaitingDeal(); // leaving for Statistics drops a deal still waiting for the list
  statsFrom = from;
  screen = "stats";
  render();
}

// Settings opens from the start screen only (never during a game); a deal still waiting for the list is
// dropped, as for Statistics.
// (Phase 6) also from the Levels screen ("Card backs"), where it opens at the card backs.
function openSettings(group = null) {
  motion.finishAll();
  if (screen !== "start" && screen !== "levels") return;
  cancelWaitingDeal();
  settingsFrom = screen;
  screen = "settings";
  render();
  if (group) {
    const el = $(group);
    ui.settings.scrollTop = 0;
    ui.settings.scrollTop = el.offsetTop - ui.settings.offsetTop;
  } else ui.settings.scrollTop = 0;
}

function goBack() {
  motion.finishAll();
  if (flushCelebration()) return;
  clearPeak(); // (after the Phase 6 fresh review)
  stopCelebrations();
  cancelWaitingDeal();
  pendingBoard = null;
  const board = screen === "game" || screen === "finished";
  if (screen === "stats") screen = statsFrom;
  else if (screen === "settings" && settingsFrom === "levels") screen = "levels"; // (Phase 6)
  else if ((board && isLevel()) || screen === "level-done") {
    markLevelScreen(false);
    current = null; // (a level game of a closed week, left unfinished, is then removed by catchUpWeek)
    newWeekNote = catchUpWeek() || newWeekNote;
    screen = "levels";
  } else {
    if (screen === "levels") newWeekNote = false;
    screen = "start";
  }
  if (screen === "game" && !inProgress()) screen = current ? "finished" : "start";
  render();
}

function toLevels() {
  motion.finishAll();
  if (flushCelebration()) return;
  clearPeak(); // (after the Phase 6 fresh review)
  stopCelebrations();
  markLevelScreen(false);
  current = null;
  newWeekNote = catchUpWeek() || newWeekNote;
  screen = "levels";
  render();
}

// ---- Wiring ----

ui.back.addEventListener("click", goBack);
ui.play.addEventListener("click", () => {
  if (dealing) return;
  if (freeInProgress()) {
    dealState = ""; // a failed list's words go; Try again is only for a start with no game in progress
    if (current !== freeGame) {
      hint = null; // (Phase 5) a hint of the level game stays with it
      hintAsk += 1;
    }
    current = freeGame;
    screen = "game";
    row = "normal"; // a question closes on leaving; a "cannot be won" hint comes back with its line
    render();
  } else {
    current = freeGame;
    newDeal();
  }
});
ui.dealRetry.addEventListener("click", () => {
  if (!freeInProgress()) newDeal(); // Try again never gives up a game in progress
});
ui.openLevels.addEventListener("click", openLevels);
ui.openStats.addEventListener("click", () => openStats("start"));
ui.openSettings.addEventListener("click", () => openSettings());
for (const input of ui.layoutInputs) input.addEventListener("change", () => { if (input.checked && LAYOUTS.includes(input.value)) choose({ layout: input.value }); });
for (const input of ui.deckInputs) input.addEventListener("change", () => { if (input.checked && DECKS.includes(input.value)) choose({ deck: input.value }); });
ui.updateUse.addEventListener("click", () => {
  if (screen === "start" && updates.useNow()) render();
});
ui.stock.addEventListener("click", tapStock);
// A change of the screen's size moves every box: the pictures still running are ended first.
window.matchMedia?.(SIDEWAYS).addEventListener?.("change", () => {
  motion.finishAll();
  if (screen === "game" || screen === "finished") render();
});
window.addEventListener("resize", () => motion.finishAll());
const b = ui.buttons;
b.undo.addEventListener("click", () => undoMoves(1));
b.undoFive.addEventListener("click", () => undoMoves(UNDO_MANY));
b.hint.addEventListener("click", askHint);
// New game: with a move made it asks first (the deal then counts as lost); with none it deals at once.
// (Phase 5) In a level game it is Restart: with a move made it asks first; nothing is counted.
b.newGame.addEventListener("click", () => {
  motion.finishAll();
  if (isLevel()) {
    // (after the Phase 5 fresh review) a board of a week that has ended cannot be started again: back
    // to the Levels screen, which says a new week has begun
    if (current.record.week !== thisWeek()) {
      toLevels();
      return;
    }
    if (!inProgress() || current.game.moves.length === 0) return;
    row = "confirm-restart";
    clearPeak();
    hint = null;
    hintAsk += 1;
    render();
    return;
  }
  if (dealing) return;
  if (inProgress() && current.game.moves.length > 0) {
    row = "confirm-new-game";
    clearPeak();
    hint = null;
    hintAsk += 1;
    dealState = "";
    render();
  } else newDeal();
});
b.confirmNo.addEventListener("click", () => {
  cancelWaitingDeal();
  row = "normal";
  render();
});
b.confirmYes.addEventListener("click", () => {
  if (row === "confirm-new-game") newDeal();
  else if (row === "confirm-restart" && isLevel()) {
    if (current.record.week === thisWeek()) startBoard(current.record.level, current.record.board);
    else toLevels();
  }
});
b.finishedNewGame.addEventListener("click", () => newDeal());
b.finishedStats.addEventListener("click", () => openStats("finished"));
b.toLevels.addEventListener("click", toLevels);
// (Phase 6) the level board, once the third board is won
b.playLevelBoard.addEventListener("click", () => {
  if (flushCelebration()) return;
  const r = current.record;
  if (!isLevel()) return;
  if (r.week !== thisWeek()) {
    toLevels();
    return;
  }
  startBoard(r.level, LEVEL_BOARD);
});
ui.openBacks.addEventListener("click", () => openSettings("back-choice"));
// (Phase 6) one tap to use the back or the table just unlocked
ui.useBack.addEventListener("click", () => {
  const back = ui.useBack.dataset.back;
  if (!backUnlocked(levelStore, back)) return;
  chooseStyle({ back });
});
ui.useTable.addEventListener("click", () => {
  const table = ui.useTable.dataset.table;
  if (!tableUnlocked(levelStore, table)) return;
  chooseStyle({ table });
});
b.tryAgain.addEventListener("click", () => {
  if (flushCelebration()) return;
  const r = current.record;
  if (!isLevel()) return;
  if (r.week === thisWeek()) startBoard(r.level, r.board);
  else toLevels(); // (after the Phase 5 fresh review) its week has ended
});
b.nextBoard.addEventListener("click", () => {
  if (flushCelebration()) return;
  const r = current.record;
  if (!isLevel()) return;
  if (r.week !== thisWeek()) {
    toLevels();
    return;
  }
  levelStore = forWeek(latestLevels(), r.week);
  const next = nextUnwon(r.level);
  if (next) startBoard(r.level, next);
});
ui.levelsConfirmYes.addEventListener("click", () => {
  if (pendingBoard) startBoard(pendingBoard.level, pendingBoard.board);
});
ui.levelsConfirmNo.addEventListener("click", () => {
  pendingBoard = null;
  render();
});
ui.nextLevel.addEventListener("click", () => {
  if (!celebration || celebration.level >= LEVEL_COUNT) return;
  stopCelebrations();
  const level = celebration.level + 1;
  levelStore = forWeek(latestLevels(), thisWeek());
  if (isOpen(levelStore.boards, level)) startBoard(level, nextUnwon(level) || 1);
  else toLevels();
});
ui.backToLevels.addEventListener("click", toLevels);
// The Levels screen's words change once a day: checked when the page comes back into view and once a
// minute, and drawn again only when the UK date has changed.
const refreshLevels = () => {
  if (screen === "levels" && ukDayNumber() !== levelsDay) {
    newWeekNote = catchUpWeek() || newWeekNote;
    render();
  }
};
document.addEventListener("visibilitychange", refreshLevels);
setInterval(refreshLevels, WEEK_CHECK_MS);

// ---- Start ----

buildTable();
setWords();
const dealsReady = loadDeals();
freeGame = loadGame(storage);
if (freeGame) countIfFinished(freeGame); // a game that ended just before the page closed is counted now (never twice)
levelGame = loadLevelGame(storage, thisWeek());
if (levelGame) {
  if (levelGame.record.result === null && levelGame.record.week !== thisWeek()) {
    // a level game of a closed week, left unfinished: removed quietly, counted nowhere
    levelGame = null;
    clearLevelGame(storage);
  } else countIfFinished(levelGame);
}
levelStore = latestLevels();
applyLook();
const afterUpdate = takeAfterUpdate();
if (!afterUpdate) {
  if (levelMarked() && levelGame) {
    current = levelGame;
    screen = levelGame.record.result === null ? "game" : "finished";
    row = levelGame.record.result === null ? "normal" : levelRow();
  } else if (freeGame) {
    current = freeGame;
    screen = freeGame.record.result === null ? "game" : "finished";
    row = freeGame.record.result === null ? "normal" : "finished";
  }
}
if (!(screen === "game" || screen === "finished") || !isLevel()) markLevelScreen(false);
render();

updates = watchForUpdates({
  onChange: renderOffer,
  canSwitchAtStart: () => screen === "start" && !freeInProgress(),
  canReload: () => screen === "start",
  release: RELEASE.number,
  startAfter: Promise.all([dealsReady, document.fonts?.ready ?? Promise.resolve()]),
});
