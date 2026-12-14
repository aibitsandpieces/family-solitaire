// Our own cards, drawn as SVG (no images, no fonts' suit symbols, so they look the same everywhere).
// Every card is drawn in a 100 by 140 box and scaled to the card's size on screen.
// The face is a "big index": a face-up peak card is never covered, so the rank is drawn large in the
// upper part and the suit large below it. Rank: 0.56 of the card's width; suit: drawn in a box 0.52 of
// it (0.44 was agreed at the clarify gate; raised so the narrowest suit, the diamond, is 13 px wide at
// 360 wide).
// The words (the rank marks) come from words.js.
import { RANK_MARKS } from "./words.js";

const NS = "http://www.w3.org/2000/svg";
export const RED = "#b3261e";
export const BLACK = "#2b2a26";
export const BACK_GREEN = "#2f6b4f";
export const CREAM = "#f4efe6";
export const EDGE = "#d8cfbf";
export const RANK_SIZE = 56; // in the 100-wide box
export const SUIT_SIZE = 52;

// The suit shapes, each drawn by us in a 100 by 100 box.
export const SUIT_PATHS = [
  // clubs: three leaves and a stem
  "M50 4a21 21 0 0 1 17.5 32.6A21 21 0 1 1 57 70c1 12 5 21 13 28H30c8-7 12-16 13-28A21 21 0 1 1 32.5 36.6 21 21 0 0 1 50 4Z",
  // diamonds
  "M50 2 90 50 50 98 10 50Z",
  // hearts
  "M50 94C22 70 3 52 3 31 3 15 15 4 29 4c9 0 17 5 21 13 4-8 12-13 21-13 14 0 26 11 26 27 0 21-19 39-47 63Z",
  // spades
  "M50 3C78 27 97 43 97 62c0 14-11 24-24 24-8 0-15-4-19-10 1 10 5 17 13 24H33c8-7 12-14 13-24-4 6-11 10-19 10C14 86 3 76 3 62 3 43 22 27 50 3Z",
];

export const suitColour = (suit) => (suit === 1 || suit === 2 ? RED : BLACK);

function el(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function frame() {
  return el("svg", { viewBox: "0 0 100 140", class: "card-svg", "aria-hidden": "true", focusable: "false" });
}

// The face of card (0 to 51).
export function drawFace(card) {
  const rank = card % 13;
  const suit = Math.floor(card / 13);
  const colour = suitColour(suit);
  const svg = frame();
  svg.append(el("rect", { x: 1, y: 1, width: 98, height: 138, rx: 9, fill: "#ffffff", stroke: EDGE, "stroke-width": 1, "vector-effect": "non-scaling-stroke" }));
  const text = el("text", {
    x: 50, y: 62, "text-anchor": "middle", "font-family": "Inter, system-ui, sans-serif", "font-weight": 700,
    "font-size": RANK_SIZE, fill: colour, class: "rank", "letter-spacing": rank === 9 ? -3 : 0,
  });
  text.textContent = RANK_MARKS[rank];
  svg.append(text);
  const scale = SUIT_SIZE / 100;
  const g = el("g", { transform: `translate(${50 - SUIT_SIZE / 2} ${76}) scale(${scale})`, class: "suit" });
  g.append(el("path", { d: SUIT_PATHS[suit], fill: colour }));
  svg.append(g);
  return svg;
}

// Our own plain back: warm club green with a cream border (plain, so a half-covered back looks calm).
export function drawBack() {
  const svg = frame();
  svg.append(el("rect", { x: 1, y: 1, width: 98, height: 138, rx: 9, fill: BACK_GREEN }));
  svg.append(el("rect", { x: 9, y: 9, width: 82, height: 122, rx: 5, fill: "none", stroke: CREAM, "stroke-width": 3 }));
  return svg;
}
