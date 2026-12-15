// Every word the game shows, in one place (UK English, plain words, no em dashes).
// The code sets them with textContent only. test/unit/words.test.mjs checks that no other shipped
// file holds words of its own.

export const APP = {
  name: "Family solitaire",
  shortName: "Family solitaire",
  description: "A calm TriPeaks solitaire game.",
  game: "TriPeaks",
};

export const RANKS = ["ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "jack", "queen", "king"];
export const RANK_MARKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SUITS = ["clubs", "diamonds", "hearts", "spades"];

// The header strip and the line under it (Phase 2).
export const HEADER = {
  xp: "{n} XP",
  score: "Score: {n}",
  cardsLeft: "Cards left: {n}",
};

export const START = {
  play: "Play",
  continue: "Continue",
  stats: "Statistics",
  winnableOnly: "Winnable deals only",
  winnableOnNote: "Every new deal can be won.",
  winnableOffNote: "New deals may not be winnable.",
  licences: "Licences",
};

export const GAME = {
  title: "Deal {n}",
  canWin: "This deal can be won.",
  prompt: "Tap a card one higher or one lower than the open card. King and ace go round.",
  notTouching: "The {card} is not one higher or one lower than the {open}.",
  stockLeft: "{n} left",
  stockEmpty: "None left",
  info: "Moves {moves}, undos {undos}, hints {hints}",
  scrollMore: "Scroll down for more.",
  finalScore: "Score for this deal: {n}.",
  undo: "Undo",
  hint: "Hint",
  more: "More",
  giveUp: "Give up",
  newDeal: "New deal",
  close: "Close",
  stats: "Statistics",
  keepPlaying: "Keep playing",
  confirmGiveUp: "Give up this deal? It counts as lost.",
  confirmNewDeal: "Start a new deal? This deal counts as lost.",
  confirmNewDealFresh: "Start a new deal?",
};

// The list of winnable deals (public/data/deals.json), when it is slow or cannot be loaded.
export const DEALS = {
  loading: "Getting the list of winnable deals...",
  failed: "The list of winnable deals could not be loaded.",
  tryAgain: "Try again",
};

export const HINT = {
  looking: "Looking for a hint...",
  play: "Play the {card}.",
  turn: "Turn the next card.",
  lost: "This deal cannot be won from here.",
  none: "No hint found.",
};

export const RESULT = {
  won: "You won. All 28 cards cleared in {moves} moves.",
  lost: "No more moves. {left} cards left.",
  lostOne: "No more moves. 1 card left.",
  gaveUp: "You gave up. {left} cards left.",
  gaveUpOne: "You gave up. 1 card left.",
};

export const STATS = {
  title: "Statistics",
  none: "No games yet.",
  played: "Games played",
  won: "Won",
  lost: "Lost",
  lostNote: "A game given up counts as lost.",
  percent: "Win percentage",
  percentValue: "{n}%",
  fewest: "Fewest moves to win",
  noneYet: "None yet",
  clean: "Won without hints or undo",
  xp: "Total XP",
  best: "Best score",
  average: "Average score",
  freePlay: "Free play",
};

export const UPDATE = {
  ready: "A new version is ready.",
  readyNumber: "Version {n} is ready.",
  useNow: "Use it now",
};

export const VERSION = {
  line: "Version {n}, {date}",
  date: "{day} {month} {year}",
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

export const A11Y = {
  back: "Back",
  openTools: "Open the tools",
  closeTools: "Close the tools",
  card: "{card}",
  faceDown: "Face-down card",
  stock: "Turn the next card, {n} left",
  stockEmpty: "No cards left to turn",
  waste: "Open card: {card}",
  table: "The three peaks",
};

// "the 7 of hearts", "the queen of spades"
export function cardName(card) {
  return `${RANKS[card % 13]} of ${SUITS[Math.floor(card / 13)]}`;
}

// Fills {name} places in a template.
export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));
}
