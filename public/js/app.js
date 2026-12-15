// The game's screens: the start screen, the game, the finished game and the statistics.
// Every word comes from words.js and is set with textContent.
// Phase 2: the felt table (a header strip with the XP and the score, a line with the deal and the
// cards left, the peaks, the band with the waste and the fanned stock, and the tools bar that slides
// up from a tab at the bottom and holds every message), the score and the XP.
// Phase 3: the panel at the bottom (the message line and a fixed row: Undo, Undo 5, Hint, New game)
// replaces the tab and the bar; no words about winnable deals; the animations in motion.js.
// Phase 4: a Settings screen (the table layout, Classic or Compact, and the deck of court pictures,
// Modern or Traditional), no info line (its numbers are on Statistics), our own line icons on the
// buttons, and the row's new order: New game, Hint, Undo 5, Undo.
import { PEAK_COUNT, isDealNumber } from "./deal.js";
import { Game, TURN } from "./rules.js";
import { drawBack, drawFace, setDeck } from "./cards.js";
import { MOTION, createMotion } from "./motion.js";
import { scoreOf } from "./score.js";
import { DECKS, LAYOUTS, loadGame, loadLook, loadPrefs, loadScores, loadStats, newGameId, newGameRecord, safeStorage, saveGame, saveLook, savePrefs, saveScores, saveStats } from "./storage.js";
import { addGame, addScore, averageScore, winPercent } from "./stats.js";
import { A11Y, APP, DEALS, GAME, HEADER, HINT, RESULT, SETTINGS, START, STATS, UPDATE, cardName, fill } from "./words.js";
import { RELEASE } from "./version.js";
import { versionLine } from "./version-line.js";
import { takeAfterUpdate, watchForUpdates } from "./updates.js";

export const HINT_TIMEOUT_MS = 20_000;
export const DEALS_WAIT_MS = 10_000; // visible time allowed for the list of deals
export const UNDO_MANY = 5; // Undo 5
export const SIDEWAYS = "(max-height: 539px) and (min-width: 560px)"; // the same rule as app.css

const $ = (id) => document.getElementById(id);
const ui = {
  body: document.body,
  back: $("back"),
  xp: $("xp"),
  xpText: $("xp-text"),
  score: $("score"),
  title: $("head-title"),
  sub: $("head-sub"),
  cardsLeft: $("cards-left"),
  start: $("start"),
  play: $("play"),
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
  settings: $("settings"),
  layoutInputs: [...document.getElementsByName("layout")],
  deckInputs: [...document.getElementsByName("deck")],
  previews: [...document.querySelectorAll("#settings .deck-preview")],
  statsGroup: $("stats-group"),
  statsNone: $("stats-none"),
  statsRows: $("stats-rows"),
  statsNote: $("stats-note"),
  statsScoreNote: $("stats-score-note"),
  statsVersionLine: $("stats-version-line"),
  statsLicencesLink: $("stats-licences-link"),
  buttons: {
    undo: $("undo"),
    undoFive: $("undo-five"),
    hint: $("hint-button"),
    newGame: $("new-game"),
    confirmYes: $("confirm-yes"),
    confirmNo: $("confirm-no"),
    finishedNewGame: $("finished-new-game"),
    finishedStats: $("finished-stats"),
  },
};

// Which buttons each row of the panel shows (their order on screen is the page's: New game, Hint,
// Undo 5, Undo since Phase 4).
const ROWS = {
  normal: ["undo", "undoFive", "hint", "newGame"],
  "confirm-new-game": ["confirmYes", "confirmNo"],
  finished: ["finishedNewGame", "finishedStats"],
};

const storage = safeStorage(() => window.localStorage);
let prefs = loadPrefs(storage);
let stats = loadStats(storage);
let scores = loadScores(storage);
let look = loadLook(storage); // (Phase 4) the table layout and the deck, as chosen in Settings
let deals = null; // the list of deals (all proved winnable and easy), once loaded
let dealsLoading = null; // the fetch on its way, if any
let dealing = false; // a new deal is waiting for the list: Play and New deal do nothing meanwhile
let dealTicket = 0; // each waiting deal's ticket; it goes on only if its ticket is still the current one
let dealState = ""; // the line about the list: "", "loading" or "failed"
let current = null; // { record, game }
let screen = "start"; // start | game | finished | stats | settings
let statsFrom = "start";
let row = "normal";
let notTouching = false; // the last tap was on a card that does not fit (a hook only; no words)
let hint = null; // { kind: "looking" | "slot" | "stock" | "lost" | "none", slot? }
let hintAsk = 0;
let updates = { ready: () => false, useNow: () => false, waitingNumber: () => null };
const slots = [];
const drawn = new Map(); // element -> what it shows, so a card is drawn again only when it changes

const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const inProgress = () => Boolean(current && current.record.result === null);
const number = (n) => n.toLocaleString("en-GB");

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
  labelButton(b.newGame, "newGame", GAME.newGame);
  labelButton(b.confirmYes, "newGame", GAME.newGame);
  labelButton(b.confirmNo, "play", GAME.keepPlaying);
  labelButton(b.finishedNewGame, "newGame", GAME.newGame);
  labelButton(b.finishedStats, "stats", GAME.stats);
  ui.statsGroup.textContent = STATS.freePlay;
  ui.statsNone.textContent = STATS.none;
  ui.statsNote.textContent = STATS.lostNote;
  ui.statsScoreNote.textContent = STATS.scoreNote;
  ui.statsDealGroup.textContent = STATS.thisDeal;
  $("layout-legend").textContent = SETTINGS.layout;
  $("layout-classic").textContent = SETTINGS.classic;
  $("layout-classic-note").textContent = SETTINGS.classicNote;
  $("layout-compact").textContent = SETTINGS.compact;
  $("layout-compact-note").textContent = SETTINGS.compactNote;
  $("deck-legend").textContent = SETTINGS.cards;
  $("deck-modern").textContent = SETTINGS.modern;
  $("deck-traditional").textContent = SETTINGS.traditional;
}

// ---- The look (Phase 4) ----
// The layout is a mark on the page (body data-layout, read by app.css) and the deck is cards.js's; both
// change only on the Settings screen, which opens from the start screen only, so never while a game
// screen is open. A game left in progress shows the new look when it is continued.
function applyLook() {
  ui.body.dataset.layout = look.layout;
  ui.body.dataset.deck = look.deck;
  setDeck(look.deck);
  drawn.clear(); // every card is drawn again, from the deck now chosen
}

function choose(change) {
  const next = { ...look, ...change };
  if (next.layout === look.layout && next.deck === look.deck) return;
  look = next;
  saveLook(storage, look);
  applyLook();
  render();
}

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
      show(button, "down", drawBack);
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
  if (dealing) return { key: "deal-loading", text: "" };
  if (record.result !== null) {
    const result = resultText(record, game);
    return { key: result.key, text: `${result.text} ${fill(GAME.finalScore, { n: number(scoreOf(game)) })}` };
  }
  // a question or a hint the player has just asked for comes before an older line about the list
  if (row === "confirm-new-game") return { key: "confirm-new-game", text: GAME.confirmNewGame };
  if (hint) {
    if (hint.kind === "looking") return { key: "hint-looking", text: HINT.looking };
    if (hint.kind === "slot") return { key: "hint-play", text: "" };
    if (hint.kind === "stock") return { key: "hint-turn", text: "" };
    if (hint.kind === "lost") return { key: "hint-lost", text: HINT.lost };
    return { key: "hint-none", text: HINT.none };
  }
  if (dealState === "failed") return { key: "deal-failed", text: DEALS.failed };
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
  const shown = new Set(ROWS[row]);
  for (const [name, button] of Object.entries(ui.buttons)) button.hidden = !shown.has(name);
  const playing = record.result === null;
  const back = !playing || game.moves.length === 0;
  ui.buttons.undo.disabled = back;
  ui.buttons.undoFive.disabled = back;
  // off while a hint is worked out, and after "This deal cannot be won from here." until something changes
  ui.buttons.hint.disabled = !playing || hint?.kind === "looking" || hint?.kind === "lost" || dealing;
  // while a new deal waits for the list, New game and Statistics are off; in the confirm row only
  // Keep playing can be pressed
  ui.buttons.newGame.disabled = dealing;
  ui.buttons.confirmYes.disabled = dealing;
  ui.buttons.finishedNewGame.disabled = dealing;
  ui.buttons.finishedStats.disabled = dealing; // (re-check R1) off while a deal waits, as New game is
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
  const g = stats.free;
  const s = scores.free;
  ui.statsNone.hidden = g.played > 0;
  ui.statsRows.hidden = g.played === 0;
  ui.statsNote.hidden = g.played === 0;
  ui.statsScoreNote.hidden = g.played === 0;
  ui.statsRows.replaceChildren();
  ui.statsRows.dataset.played = String(g.played);
  const none = (v, f) => (v === null ? STATS.noneYet : f(v));
  const rows = [
    ["played", STATS.played, String(g.played)],
    ["won", STATS.won, String(g.won)],
    ["lost", STATS.lost, String(g.lost)],
    ["percent", STATS.percent, none(winPercent(g), (n) => fill(STATS.percentValue, { n }))],
    ["fewest", STATS.fewest, none(g.fewestMoves, String)],
    ["clean", STATS.clean, String(g.wonClean)],
    ["xp", STATS.xp, number(scores.xp)],
    ["best", STATS.best, none(s.bestScore, number)],
    ["average", STATS.average, none(averageScore(s), number)],
  ];
  fillRows(ui.statsRows, rows);
  // (Phase 4) the deal saved now, in progress or finished: the numbers the info line showed
  const deal = current;
  ui.statsDealGroup.hidden = !deal;
  ui.statsDealRows.hidden = !deal;
  ui.statsDealRows.dataset.deal = deal ? String(deal.record.deal) : "";
  fillRows(ui.statsDealRows, deal ? [
    ["deal", STATS.deal, String(deal.record.deal)],
    ["moves", STATS.moves, String(deal.game.moves.length)],
    ["undos", STATS.undos, String(deal.record.undos)],
    ["hints", STATS.hints, String(deal.record.hints)],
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

// The Settings screen: the choices as they are, and each deck's King, Queen and Jack of hearts.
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

// The header: the XP on every screen, the back button off the start screen, the score in a game.
function renderHeader() {
  scores = screen === "stats" ? scores : latestScores();
  ui.xp.dataset.xp = String(scores.xp);
  ui.xpText.textContent = fill(HEADER.xp, { n: number(scores.xp) });
  const board = screen === "game" || screen === "finished";
  const score = board ? scoreOf(current.game) : null;
  ui.score.dataset.score = score === null ? "" : String(score);
  ui.score.textContent = score === null ? "" : fill(HEADER.score, { n: number(score) });
  ui.cardsLeft.textContent = board ? fill(HEADER.cardsLeft, { n: current.game.peaksLeft }) : "";
}

function render() {
  ui.body.dataset.screen = screen;
  // the hint's worker is made when a game opens, so its code is the same version as this page's
  if (screen === "game" && inProgress()) solverWorker();
  renderOffer();
  const board = screen === "game" || screen === "finished";
  ui.start.hidden = screen !== "start";
  ui.playArea.hidden = !board;
  ui.stats.hidden = screen !== "stats";
  ui.settings.hidden = screen !== "settings";
  ui.back.hidden = screen === "start";
  if (screen === "stats") renderStats();
  if (screen === "settings") renderSettings();
  renderHeader();
  if (screen === "start") {
    ui.title.textContent = APP.name;
    ui.sub.textContent = APP.game;
    ui.play.textContent = inProgress() ? START.continue : START.play;
    ui.play.disabled = dealing;
    // while the list loads Play is simply off (no words); only a failure is said
    ui.dealError.dataset.state = dealState;
    ui.dealError.hidden = dealState !== "failed";
    ui.dealErrorText.textContent = DEALS.failed;
    ui.dealRetry.hidden = dealState !== "failed" || inProgress();
    ui.dealRetry.disabled = dealing;
  } else if (board) {
    ui.title.textContent = fill(GAME.title, { n: current.record.deal });
    ui.sub.textContent = "";
    renderGame();
  } else {
    ui.title.textContent = screen === "settings" ? SETTINGS.title : STATS.title;
    ui.sub.textContent = "";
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
  drawBack,
  drawStock,
  reduced: () => reduceMotion(),
});

// After a move or an undo has changed the state and been drawn: its pictures, and on the finished
// screen the result's line fading in once the last card has landed.
function animateSteps(steps) {
  const length = motion.play(steps);
  if (screen === "finished" && length > 0) motion.fadeIn(ui.status, MOTION.finishFade, length);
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
  saveGame(storage, current.record);
}

// The newest statistics are taken first (latestStats), so a count from another tab or the installed
// app is never overwritten by this page's older copy, and with storage blocked or full the session's own
// count still goes on.
// The statistics and the score store are counted under the same rules, each with its own guard.
function countIfFinished() {
  const fresh = latestStats();
  stats = addGame(fresh, current.record);
  if (stats !== fresh) saveStats(storage, stats);
  const freshScores = latestScores();
  scores = addScore(freshScores, current.record, scoreOf(current.game));
  if (scores !== freshScores) saveScores(storage, scores);
}

// The statistics only ever grow, so the copy with more games played is the newest: storage's when
// another tab or the installed app has counted a game, this page's own when storage is blocked or full
// (then counting still works for the session).
function latestStats() {
  const fresh = loadStats(storage);
  return fresh.free.played >= stats.free.played ? fresh : stats;
}

// The same for the score store: the copy with more games scored is the newest.
function latestScores() {
  const fresh = loadScores(storage);
  return fresh.free.scored >= scores.free.scored ? fresh : scores;
}

function afterMove() {
  cancelWaitingDeal();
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
    countIfFinished();
    screen = "finished";
    row = "finished";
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
  animateSteps([{ before, after: clone(game), move: slot, undo: false }]);
}

function tapStock() {
  motion.finishAll();
  if (!canTap()) return;
  const { game } = current;
  if (game.stockLeft === 0) return;
  const before = clone(game);
  game.apply(TURN);
  afterMove();
  animateSteps([{ before, after: clone(game), move: TURN, undo: false }]);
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
  hint = { kind: "looking" };
  hintAsk += 1;
  const mine = hintAsk;
  render();
  const answer = await askSolver(current.game.position());
  if (mine !== hintAsk || !inProgress()) return; // the player moved meanwhile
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
  current = { record: newGameRecord(n, newGameId(), fromList), game: Game.fromDeal(n) };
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
  if (inProgress() && current.game.moves.length > 0) {
    current.record.result = "gave-up";
    save();
    countIfFinished();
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
function openSettings() {
  motion.finishAll();
  if (screen !== "start") return;
  cancelWaitingDeal();
  screen = "settings";
  render();
}

function goBack() {
  motion.finishAll();
  cancelWaitingDeal();
  if (screen === "stats") screen = statsFrom;
  else screen = "start";
  if (screen === "game" && !inProgress()) screen = current ? "finished" : "start";
  render();
}

// ---- Wiring ----

ui.back.addEventListener("click", goBack);
ui.play.addEventListener("click", () => {
  if (dealing) return;
  if (inProgress()) {
    dealState = ""; // a failed list's words go; Try again is only for a start with no game in progress
    screen = "game";
    row = "normal"; // a question closes on leaving; a "cannot be won" hint comes back with its line
    render();
  } else newDeal();
});
ui.dealRetry.addEventListener("click", () => {
  if (!inProgress()) newDeal(); // Try again never gives up a game in progress
});
ui.openStats.addEventListener("click", () => openStats("start"));
ui.openSettings.addEventListener("click", openSettings);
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
// New game: with a move made it asks first (the deal then counts as lost); with none it deals at once
b.newGame.addEventListener("click", () => {
  motion.finishAll();
  if (dealing) return;
  if (inProgress() && current.game.moves.length > 0) {
    row = "confirm-new-game";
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
});
b.finishedNewGame.addEventListener("click", () => newDeal());
b.finishedStats.addEventListener("click", () => openStats("finished"));

// ---- Start ----

buildTable();
setWords();
applyLook();
const dealsReady = loadDeals();
const saved = loadGame(storage);
const afterUpdate = takeAfterUpdate();
if (saved) {
  current = saved;
  countIfFinished(); // a game that ended just before the page closed is counted now (never twice)
  if (!afterUpdate) {
    screen = saved.record.result === null ? "game" : "finished";
    row = saved.record.result === null ? "normal" : "finished";
  }
}
render();

updates = watchForUpdates({
  onChange: renderOffer,
  canSwitchAtStart: () => screen === "start" && !inProgress(),
  canReload: () => screen === "start",
  release: RELEASE.number,
  startAfter: Promise.all([dealsReady, document.fonts?.ready ?? Promise.resolve()]),
});
