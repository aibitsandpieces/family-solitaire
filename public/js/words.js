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
  // (Phase 6) a level game's boards 1 to 3: the level total so far over this board's score
  level: "Level: {n}",
  board: "Board: {n}",
};

export const START = {
  play: "Play",
  levels: "Levels", // (Phase 5)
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
  // (Phase 5) the theme, the card back and the table
  theme: "Theme",
  back: "Card back",
  blue: "Blue",
  backRow: "Level {n}",
  backLocked: "Finish level {n} in any week to unlock these four.",
  table: "Table",
  tableLocked: "Finish all four levels in a week to unlock the next table.",
  allTables: "Every table is unlocked.",
};

// (Phase 5) The four themes: each one's name and its four levels' names (the card backs are named after
// them too), in the order of THEMES in levels.js.
export const THEMES = {
  mountain: { name: "A walk up a mountain", levels: ["Foothills", "Valley", "Ridge", "Summit"] },
  seasons: { name: "The seasons", levels: ["Spring", "Summer", "Autumn", "Winter"] },
  day: { name: "Through the day", levels: ["Dawn", "Morning", "Afternoon", "Evening"] },
  garden: { name: "A garden growing", levels: ["Seed", "Sprout", "Bloom", "Orchard"] },
};

// (Phase 5) The tables, in the order of TABLES in levels.js.
export const TABLE_NAMES = {
  green: "Classic green",
  blue: "Deep blue",
  burgundy: "Burgundy",
  teal: "Teal",
  charcoal: "Charcoal",
  walnut: "Walnut wood",
};

// (Phase 5) The Levels screen and the level games.
export const LEVELS = {
  title: "Levels",
  level: "Level {n}: {name}",
  open: "Open",
  finished: "Finished",
  opensAfter: "Opens when {name} is finished.",
  board: "Board {n}",
  boardWon: "Board {n}, won",
  boardPlaying: "Board {n}, in progress",
  ends: "Open until the end of Sunday, UK time.",
  daysLeft: "{n} days left, counting today.",
  lastDay: "Today is the last day of this week's levels.",
  weekDone: "All four levels finished this week.",
  newWeek: "A new week has begun, with new boards for every level.",
  gameTitle: "Level {n}: {name}, board {b} of 3",
  switchBoard: "Start board {b} of {name}? Your game on board {old} will end.",
  start: "Start",
  keepIt: "Keep it",
  restart: "Restart",
  confirmRestart: "Start this board again?",
  nextBoard: "Next board",
  tryAgain: "Try again",
  levels: "Levels",
  // (Phase 6) the level board, each level's fourth
  levelBoard: "{name} board",
  levelBoardWon: "{name} board, won",
  levelBoardPlaying: "{name} board, in progress",
  levelBoardTitle: "Level {n}: {name} board",
  levelBoardLocked: "Win boards 1, 2 and 3 to open the {name} board.",
  levelBoardOpen: "The {name} board is open.",
  playLevelBoard: "Play the {name} board",
  cardBacks: "Card backs",
};

// (Phase 5) The screen after a level is finished.
export const LEVEL_DONE = {
  title: "Level {n} finished: {name}",
  newBack: "New card back: {name}.",
  inSettings: "You can choose it in Settings.", // (after the Phase 5 fresh review)
  everyTheme: "Card back {n} is now unlocked in every theme.",
  hadBack: "You unlocked this card back in an earlier week.",
  xp: "{n} XP added.",
  weekDone: "All four levels finished this week.",
  weekXp: "{n} more XP added.",
  newTable: "New table: {name}.",
  allTables: "Every table is already unlocked.",
  boardScore: "Score for this board: {n}.",
  levelTotal: "Level total: {n}.",
  levelBoardScore: "Score for the {name} board: {n}.", // (Phase 6)
  useBack: "Use this card back",
  usingBack: "Using this card back",
  useTable: "Use this table",
  usingTable: "Using this table",
  nextLevel: "Next level",
  backToLevels: "Back to levels",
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
  peak: "Peak cleared: {n}.", // (Phase 6) a peak's top card played: its bonus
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
  // (Phase 5) the level games, a group of their own
  levels: "Levels",
  boardsPlayed: "Boards played",
  boardsWon: "Boards won",
  boardsLost: "Boards lost",
  levelsFinished: "Levels finished",
  weeksDone: "Weeks with all four levels finished",
  bestTotal: "Best level total",
  reached: "Levels reaching 60,000",
  levelThisWeek: "{name} this week",
  milestones: "Milestones: 20,000 after board 1, 40,000 after boards 1 and 2, 60,000 after all three.",
  // (Phase 5 addendum) the scores on the new scale, free play and levels together
  scores: "Scores",
  gamesScored: "Games scored",
  // (after the Phase 5 fresh review, the owner's word for a run of cards played without turning the
  // stock; the words test allows exactly this row: its ban is against streaks of days or wins)
  streak: "Longest streak",
  band: "Games scoring {n} or more",
  newScoring: "Scores from Version 5 use the new scoring.",
  thisBoard: "This board",
  level: "Level",
  board: "Board",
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
  locked: "Locked",
};

// "the 7 of hearts", "the queen of spades"
export function cardName(card) {
  return `${RANKS[card % 13]} of ${SUITS[Math.floor(card / 13)]}`;
}

// Fills {name} places in a template.
export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));
}
