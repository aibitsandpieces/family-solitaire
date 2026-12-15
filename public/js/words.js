// Every word the game shows, in one place (UK English, plain words, no em dashes).
// The code sets them with textContent only. test/unit/words.test.mjs checks that no other shipped
// file holds words of its own.

export const APP = {
  // (Phase 4, the owner's choice on 15 December 2026: the home-screen app is called just "Solitaire")
  name: "Solitaire",
  shortName: "Solitaire",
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
  settings: "Settings",
  licences: "Licences",
};

// The Settings screen (Phase 4): the table layout and the deck of court pictures.
export const SETTINGS = {
  title: "Settings",
  layout: "Table layout",
  classic: "Classic",
  classicNote: "The peaks lower down, with a band across the table.",
  compact: "Compact",
  compactNote: "The peaks higher up, with the waste card and the cards to turn in a small box under them.",
  cards: "Cards",
  modern: "Modern",
  traditional: "Traditional",
};

export const GAME = {
  title: "Deal {n}",
  finalScore: "Score for this deal: {n}.",
  undo: "Undo",
  undoFive: "Undo 5",
  hint: "Hint",
  newGame: "New game",
  stats: "Statistics",
  keepPlaying: "Keep playing",
  confirmNewGame: "Start a new game? This deal counts as lost.",
};

// The list of deals (public/data/deals.json), when it cannot be loaded.
export const DEALS = {
  failed: "The deals could not be loaded.",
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
  lostNote: "A game left with New game counts as lost.",
  percent: "Win percentage",
  percentValue: "{n}%",
  fewest: "Fewest moves to win",
  noneYet: "None yet",
  clean: "Won without hints or undo",
  xp: "Total XP",
  best: "Best score",
  average: "Average score",
  scoreNote: "XP and scores are counted from Version 2 on.",
  freePlay: "Free play",
  // (Phase 4) the deal saved now, in progress or finished: the numbers the game screen's info line showed
  thisDeal: "This deal",
  deal: "Deal",
  moves: "Moves",
  undos: "Undos",
  hints: "Hints",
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
  undoFive: "Undo 5, the last 5 moves",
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
