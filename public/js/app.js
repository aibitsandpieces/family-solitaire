// The game's screens: the start screen, the game, the finished game and the statistics.
// Every word comes from words.js and is set with textContent.
import { DEAL_MAX, PEAK_COUNT, isDealNumber } from "./deal.js";
import { Game, TURN } from "./rules.js";
import { drawBack, drawFace } from "./cards.js";
import { loadGame, loadPrefs, loadStats, newGameId, newGameRecord, safeStorage, saveGame, savePrefs, saveStats } from "./storage.js";
import { addGame, winPercent } from "./stats.js";
import { A11Y, APP, DEALS, GAME, HINT, RESULT, START, STATS, UPDATE, cardName, fill } from "./words.js";
import { RELEASE } from "./version.js";
import { versionLine } from "./version-line.js";
import { takeAfterUpdate, watchForUpdates } from "./updates.js";

export const HINT_TIMEOUT_MS = 20_000;
export const DEALS_WAIT_MS = 10_000; // visible time allowed for the list of winnable deals
export const FLY_MS = 150;

const $ = (id) => document.getElementById(id);
const ui = {
  body: document.body,
  back: $("back"),
  title: $("head-title"),
  sub: $("head-sub"),
  start: $("start"),
  play: $("play"),
  openStats: $("open-stats"),
  winnableOnly: $("winnable-only"),
  winnableLabel: $("winnable-label"),
  winnableNote: $("winnable-note"),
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
  stockLeft: $("stock-left"),
  waste: $("waste"),
  status: $("status"),
  info: $("game-info"),
  panelScroll: $("panel-scroll"),
  panelMore: $("panel-more"),
  hint: $("hint"),
  flying: $("flying"),
  stats: $("stats"),
  statsGroup: $("stats-group"),
  statsNone: $("stats-none"),
  statsRows: $("stats-rows"),
  statsNote: $("stats-note"),
  statsVersionLine: $("stats-version-line"),
  statsLicencesLink: $("stats-licences-link"),
  buttons: {
    undo: $("undo"),
    hint: $("hint-button"),
    more: $("more"),
    giveUp: $("give-up"),
    newDeal: $("new-deal"),
    closeMore: $("close-more"),
    confirmYes: $("confirm-yes"),
    confirmNo: $("confirm-no"),
    finishedNew: $("finished-new"),
    finishedStats: $("finished-stats"),
  },
};

// Which buttons each action row shows.
const ROWS = {
  normal: ["undo", "hint", "more"],
  more: ["giveUp", "newDeal", "closeMore"],
  "confirm-give-up": ["confirmYes", "confirmNo"],
  "confirm-new-deal": ["confirmYes", "confirmNo"],
  "hint-lost": ["undo", "newDeal", "closeMore"],
  finished: ["finishedNew", "finishedStats"],
};

const storage = safeStorage(() => window.localStorage);
let prefs = loadPrefs(storage);
let stats = loadStats(storage);
let deals = null; // the list of winnable deals, once loaded
let dealsLoading = null; // the fetch on its way, if any
let dealing = false; // a new deal is waiting for the list: Play and New deal do nothing meanwhile
let dealTicket = 0; // each waiting deal's ticket; it goes on only if its ticket is still the current one
let dealState = ""; // the start screen's line about the list: "", "loading" or "failed"
let current = null; // { record, game }
let screen = "start"; // start | game | finished | stats
let statsFrom = "start";
let row = "normal";
let message = null; // { key, text } shown in the card until the next action
let hint = null; // { kind: "looking" | "slot" | "stock" | "lost" | "none", slot? }
let hintAsk = 0;
let updates = { ready: () => false, useNow: () => false, waitingNumber: () => null };
const slots = [];
const drawn = new Map(); // element -> what it shows, so a card is drawn again only when it changes

const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const inProgress = () => Boolean(current && current.record.result === null);

// ---- The deal list (public/data/deals.json, made by scripts/find-deals.mjs) ----
// With "Winnable deals only" on, a deal never comes from outside the list: if the list cannot be had
// within DEALS_WAIT_MS of visible time, nothing is dealt and the start screen says so plainly.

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

function setWords() {
  document.title = APP.name;
  ui.back.setAttribute("aria-label", A11Y.back);
  ui.table.setAttribute("aria-label", A11Y.table);
  ui.openStats.textContent = START.stats;
  ui.winnableLabel.textContent = START.winnableOnly;
  ui.updateUse.textContent = UPDATE.useNow;
  ui.dealRetry.textContent = DEALS.tryAgain;
  ui.panelMore.textContent = GAME.scrollMore;
  ui.licencesLink.textContent = START.licences;
  ui.statsLicencesLink.textContent = START.licences;
  ui.versionLine.textContent = versionLine(RELEASE);
  ui.statsVersionLine.textContent = versionLine(RELEASE);
  const b = ui.buttons;
  b.undo.textContent = GAME.undo;
  b.hint.textContent = GAME.hint;
  b.more.textContent = GAME.more;
  b.giveUp.textContent = GAME.giveUp;
  b.newDeal.textContent = GAME.newDeal;
  b.closeMore.textContent = GAME.close;
  b.confirmNo.textContent = GAME.keepPlaying;
  b.finishedNew.textContent = GAME.newDeal;
  b.finishedStats.textContent = GAME.stats;
  ui.statsGroup.textContent = STATS.freePlay;
  ui.statsNone.textContent = STATS.none;
  ui.statsNote.textContent = STATS.lostNote;
}

// ---- Drawing ----

function show(element, what, make) {
  if (drawn.get(element) === what) return;
  drawn.set(element, what);
  for (const child of [...element.children]) if (child !== ui.hint) child.remove();
  if (make) element.prepend(make());
}

function renderTable() {
  const { game, record } = current;
  ui.table.dataset.deal = String(record.deal);
  ui.table.dataset.state = record.result === null ? "playing" : record.result;
  ui.table.dataset.moves = String(game.moves.length);
  ui.table.dataset.undos = String(record.undos);
  ui.table.dataset.hints = String(record.hints);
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
  show(ui.stock, left > 0 ? "back" : "empty", left > 0 ? drawBack : null);
  ui.stockLeft.textContent = left > 0 ? fill(GAME.stockLeft, { n: left }) : GAME.stockEmpty;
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

function statusText() {
  const { record, game } = current;
  if (dealing) return { key: "deal-loading", text: DEALS.loading };
  if (record.result !== null) return resultText(record, game);
  if (row === "confirm-give-up") return { key: "confirm-give-up", text: GAME.confirmGiveUp };
  if (row === "confirm-new-deal") return game.moves.length > 0 ? { key: "confirm-new-deal", text: GAME.confirmNewDeal } : { key: "confirm-new-deal", text: GAME.confirmNewDealFresh };
  if (hint) {
    if (hint.kind === "looking") return { key: "hint-looking", text: HINT.looking };
    if (hint.kind === "slot") return { key: "hint-play", text: fill(HINT.play, { card: cardName(game.layout.peak[hint.slot]) }) };
    if (hint.kind === "stock") return { key: "hint-turn", text: HINT.turn };
    if (hint.kind === "lost") return { key: "hint-lost", text: HINT.lost };
    return { key: "hint-none", text: HINT.none };
  }
  if (message) return message;
  // only for a deal picked from the list (a version 1 save has no fromList: not from the list)
  if (game.moves.length === 0 && record.fromList === true) return { key: "can-win", text: `${GAME.canWin} ${GAME.prompt}` };
  return { key: "prompt", text: GAME.prompt };
}

function renderHintRing() {
  const target = hint?.kind === "slot" ? slots[hint.slot] : hint?.kind === "stock" ? ui.stock : null;
  ui.hint.dataset.hint = !hint || hint.kind === "looking" ? "" : hint.kind === "slot" ? String(hint.slot) : hint.kind;
  if (target) {
    if (ui.hint.parentElement !== target) target.append(ui.hint);
    ui.hint.hidden = false;
  } else {
    ui.hint.hidden = true;
    if (ui.hint.parentElement !== ui.playArea) ui.playArea.append(ui.hint);
  }
}

function renderActions() {
  const { record, game } = current;
  const shown = new Set(ROWS[row]);
  for (const [name, button] of Object.entries(ui.buttons)) button.hidden = !shown.has(name);
  ui.buttons.confirmYes.textContent = row === "confirm-give-up" ? GAME.giveUp : GAME.newDeal;
  const playing = record.result === null;
  ui.buttons.undo.disabled = !playing || game.moves.length === 0;
  ui.buttons.hint.disabled = !playing || hint?.kind === "looking";
  ui.buttons.giveUp.disabled = !playing || game.moves.length === 0;
  // while a new deal waits for the list, only Keep playing can be pressed in the confirm row
  ui.buttons.confirmYes.disabled = dealing;
  ui.buttons.finishedNew.disabled = dealing;
  $("actions").dataset.row = row;
}

function renderGame() {
  renderTable();
  const { key, text } = statusText();
  ui.status.dataset.message = key;
  ui.status.textContent = text;
  const { record, game } = current;
  ui.info.textContent = fill(GAME.info, { moves: game.moves.length, undos: record.undos, hints: record.hints });
  renderHintRing();
  renderActions();
  updateMore();
}

// "Scroll down for more." while the card's words go on below what it shows.
function updateMore() {
  const box = ui.panelScroll;
  const more = box.scrollHeight > box.clientHeight + 1 && box.scrollTop + box.clientHeight < box.scrollHeight - 1;
  ui.panelMore.hidden = !more;
}

function renderStats() {
  stats = latestStats(); // another tab or the installed app may have counted a game since
  const g = stats.free;
  ui.statsNone.hidden = g.played > 0;
  ui.statsRows.hidden = g.played === 0;
  ui.statsNote.hidden = g.played === 0;
  ui.statsRows.replaceChildren();
  ui.statsRows.dataset.played = String(g.played);
  const rows = [
    ["played", STATS.played, String(g.played)],
    ["won", STATS.won, String(g.won)],
    ["lost", STATS.lost, String(g.lost)],
    ["percent", STATS.percent, winPercent(g) === null ? STATS.noneYet : fill(STATS.percentValue, { n: winPercent(g) })],
    ["fewest", STATS.fewest, g.fewestMoves === null ? STATS.noneYet : String(g.fewestMoves)],
    ["clean", STATS.clean, String(g.wonClean)],
  ];
  for (const [id, label, value] of rows) {
    const div = document.createElement("div");
    div.className = "stats-row";
    div.dataset.row = id;
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    div.append(dt, dd);
    ui.statsRows.append(div);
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

function render() {
  ui.body.dataset.screen = screen;
  // the hint's worker is made when a game opens, so its code is the same version as this page's
  if (screen === "game" && inProgress()) solverWorker();
  renderOffer();
  const board = screen === "game" || screen === "finished";
  ui.start.hidden = screen !== "start";
  ui.playArea.hidden = !board;
  ui.stats.hidden = screen !== "stats";
  ui.back.hidden = screen === "start";
  if (screen === "start") {
    ui.title.textContent = APP.name;
    ui.sub.textContent = APP.game;
    ui.play.textContent = inProgress() ? START.continue : START.play;
    ui.play.disabled = dealing;
    ui.dealError.dataset.state = dealState;
    ui.dealError.hidden = dealState === "";
    ui.dealErrorText.textContent = dealState === "failed" ? DEALS.failed : DEALS.loading;
    ui.dealRetry.hidden = dealState !== "failed" || inProgress();
    ui.dealRetry.disabled = dealing;
    ui.winnableOnly.checked = prefs.winnableOnly;
    ui.winnableNote.textContent = prefs.winnableOnly ? START.winnableOnNote : START.winnableOffNote;
  } else if (board) {
    ui.title.textContent = fill(GAME.title, { n: current.record.deal });
    ui.sub.textContent = "";
    renderGame();
  } else {
    ui.title.textContent = STATS.title;
    ui.sub.textContent = "";
    renderStats();
  }
}

// ---- Moving a card to the waste: a short, calm move by a copy of the card (the table never moves) ----

function fly(fromElement, card) {
  if (reduceMotion() || typeof Element.prototype.animate !== "function") return;
  const from = fromElement.getBoundingClientRect();
  const to = ui.waste.getBoundingClientRect();
  const flyer = drawFace(card);
  flyer.classList.add("flyer");
  flyer.style.left = `${to.left}px`;
  flyer.style.top = `${to.top}px`;
  flyer.style.width = `${to.width}px`;
  flyer.style.height = `${to.height}px`;
  ui.flying.replaceChildren(flyer);
  const sx = from.width / to.width;
  const sy = from.height / to.height;
  const animation = flyer.animate(
    [
      { transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${sx}, ${sy})` },
      { transformOrigin: "0 0", transform: "translate(0, 0) scale(1, 1)" },
    ],
    { duration: FLY_MS, easing: "ease-out" },
  );
  animation.onfinish = () => flyer.remove();
  animation.oncancel = () => flyer.remove();
}

// ---- Playing ----

function save() {
  saveGame(storage, current.record);
}

// The newest statistics are taken first (latestStats), so a count from another tab or the installed
// app is never overwritten by this page's older copy, and with storage blocked or full the session's own
// count still goes on.
function countIfFinished() {
  const fresh = latestStats();
  stats = addGame(fresh, current.record);
  if (stats !== fresh) saveStats(storage, stats);
}

// The statistics only ever grow, so the copy with more games played is the newest: storage's when
// another tab or the installed app has counted a game, this page's own when storage is blocked or full
// (then counting still works for the session).
function latestStats() {
  const fresh = loadStats(storage);
  return fresh.free.played >= stats.free.played ? fresh : stats;
}

function afterMove() {
  cancelWaitingDeal();
  const { game, record } = current;
  record.moves = [...game.moves];
  hint = null;
  hintAsk += 1;
  message = null;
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
  return screen === "game" && inProgress() && (row === "normal" || row === "hint-lost" || row === "more");
}

function tapSlot(slot) {
  if (!canTap()) return;
  const { game } = current;
  if (!game.isFaceUp(slot)) return;
  if (!game.canPlay(slot)) {
    hint = null;
    hintAsk += 1;
    row = "normal";
    message = { key: "not-touching", text: fill(GAME.notTouching, { card: cardName(game.layout.peak[slot]), open: cardName(game.wasteCard) }) };
    render();
    return;
  }
  fly(slots[slot], game.layout.peak[slot]);
  game.apply(slot);
  afterMove();
}

function tapStock() {
  if (!canTap()) return;
  const { game } = current;
  if (game.stockLeft === 0) return;
  fly(ui.stock, game.nextStockCard);
  game.apply(TURN);
  afterMove();
}

function undo() {
  if (!inProgress() || current.game.moves.length === 0) return;
  current.game.undo();
  current.record.undos += 1;
  afterMove();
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
  if (!inProgress() || hint?.kind === "looking") return;
  current.record.hints += 1;
  save();
  message = null;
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
    row = "hint-lost";
  } else {
    hint = { kind: "none" };
  }
  render();
}

// ---- Starting, ending and leaving deals ----

function startDeal(n, fromList) {
  current = { record: newGameRecord(n, newGameId(), fromList), game: Game.fromDeal(n) };
  hint = null;
  hintAsk += 1;
  message = null;
  row = "normal";
  screen = "game";
  save();
  render();
}

// A deal waiting for the list is cancelled by Keep playing, Continue, any move, Undo, Back and the
// switch: its ticket is no longer the current one, so it never gives up the game or deals.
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
  const fromList = prefs.winnableOnly;
  if (fromList && !deals) {
    dealState = "loading";
    render();
  }
  const ready = !fromList || (await loadDeals());
  if (ticket !== dealTicket) return; // cancelled meanwhile: nothing changes
  dealing = false;
  if (!ready) {
    // nothing is dealt: the game in progress (if any) is kept, and the start screen says why
    dealState = "failed";
    row = hint?.kind === "lost" ? "hint-lost" : "normal";
    screen = "start";
    render();
    return;
  }
  dealState = "";
  if (inProgress() && current.game.moves.length > 0) {
    current.record.result = "gave-up";
    save();
    countIfFinished();
  }
  startDeal(fromList ? nextListedDeal() : 1 + Math.floor(Math.random() * DEAL_MAX), fromList);
}

function giveUp() {
  if (!inProgress() || current.game.moves.length === 0) return;
  current.record.result = "gave-up";
  hint = null;
  hintAsk += 1;
  message = null;
  save();
  countIfFinished();
  screen = "finished";
  row = "finished";
  render();
}

function openStats(from) {
  statsFrom = from;
  screen = "stats";
  render();
}

function goBack() {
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
    // the More row and confirms close on leaving; a "cannot be won" hint comes back with its row
    row = hint?.kind === "lost" ? "hint-lost" : "normal";
    render();
  } else newDeal();
});
ui.dealRetry.addEventListener("click", () => {
  if (!inProgress()) newDeal(); // Try again never gives up a game in progress
});
ui.panelScroll.addEventListener("scroll", updateMore);
if (typeof ResizeObserver === "function") {
  const watch = new ResizeObserver(updateMore);
  watch.observe(ui.status);
  watch.observe(ui.info);
  watch.observe(ui.panelScroll);
}
ui.openStats.addEventListener("click", () => openStats("start"));
ui.winnableOnly.addEventListener("change", () => {
  cancelWaitingDeal();
  prefs = { ...prefs, winnableOnly: ui.winnableOnly.checked };
  savePrefs(storage, prefs);
  render();
});
ui.updateUse.addEventListener("click", () => {
  if (screen === "start" && updates.useNow()) render();
});
ui.stock.addEventListener("click", tapStock);
const b = ui.buttons;
b.undo.addEventListener("click", undo);
b.hint.addEventListener("click", askHint);
b.more.addEventListener("click", () => {
  row = "more";
  render();
});
b.closeMore.addEventListener("click", () => {
  row = "normal";
  if (hint?.kind === "lost") hint = null;
  render();
});
b.giveUp.addEventListener("click", () => {
  row = "confirm-give-up";
  hint = null;
  hintAsk += 1;
  render();
});
b.newDeal.addEventListener("click", () => {
  row = "confirm-new-deal";
  hint = null;
  hintAsk += 1;
  render();
});
b.confirmNo.addEventListener("click", () => {
  cancelWaitingDeal();
  row = "normal";
  render();
});
b.confirmYes.addEventListener("click", () => {
  if (row === "confirm-give-up") giveUp();
  else if (row === "confirm-new-deal") newDeal();
});
b.finishedNew.addEventListener("click", () => newDeal());
b.finishedStats.addEventListener("click", () => openStats("finished"));

// ---- Start ----

buildTable();
setWords();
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
