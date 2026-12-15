// Our own cards, drawn as SVG (no images, no fonts' suit symbols, so they look the same everywhere).
// Phase 2: every card is drawn in a 100 by 150 box (1.5 times as tall as wide) and scaled to the
// card's size on screen. The face has a classic corner index: the rank at the top left (Inter 700)
// and a small suit at the top right; number cards have one large suit in the middle, the ace a larger
// one, and Jack, Queen and King a big letter (Fraunces 600) above a medium suit inside a thin frame in
// the suit's colour (the owner's choice: no drawn figures). The back is our own: deep blue with a
// fine diamond lattice and a white border.
// Minimum sizes at a 32 px card (tested): the rank's capital 12 px (52 units), the corner suit 8 px
// (its box 31 units, the narrowest suit, the diamond, 25 units wide), the centre suit 16 px or more.
// The words (the rank marks) come from words.js.
import { RANK_MARKS } from "./words.js";

const NS = "http://www.w3.org/2000/svg";
export const RED = "#c0281f";
export const BLACK = "#2b2a26";
export const BACK_BLUE = "#1f4e9c";
export const LATTICE = "#5a86cf";
export const EDGE = "#c9c2b5";
export const RANK_SIZE = 52; // in the 100-wide box
export const CORNER_SUIT = 31;
export const CENTRE_SUIT = 60;
export const ACE_SUIT = 74;
export const COURT_LETTER = 50;
export const COURT_SUIT = 28;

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
  return el("svg", { viewBox: "0 0 100 150", class: "card-svg", "aria-hidden": "true", focusable: "false" });
}

function suit(index, x, y, size, cls) {
  const g = el("g", { transform: `translate(${x} ${y}) scale(${size / 100})`, class: cls });
  g.append(el("path", { d: SUIT_PATHS[index], fill: suitColour(index) }));
  return g;
}

// The face of card (0 to 51).
export function drawFace(card) {
  const rank = card % 13;
  const s = Math.floor(card / 13);
  const colour = suitColour(s);
  const svg = frame();
  svg.append(el("rect", { x: 0.5, y: 0.5, width: 99, height: 149, rx: 8, fill: "#ffffff", stroke: EDGE, "stroke-width": 1, "vector-effect": "non-scaling-stroke" }));
  const text = el("text", {
    x: 4, y: 43, "font-family": "Inter, system-ui, sans-serif", "font-weight": 700,
    "font-size": RANK_SIZE, fill: colour, class: "rank", "letter-spacing": rank === 9 ? -3 : 0,
  });
  text.textContent = RANK_MARKS[rank];
  svg.append(text);
  svg.append(suit(s, 66, 6, CORNER_SUIT, "corner-suit"));
  if (rank >= 10) {
    // Jack, Queen, King: a big letter and a medium suit in a thin frame
    svg.append(el("rect", { x: 12, y: 54, width: 76, height: 88, rx: 6, fill: "none", stroke: colour, "stroke-width": 2.5 }));
    const letter = el("text", { x: 50, y: 108, "text-anchor": "middle", "font-family": "Fraunces, Georgia, serif", "font-weight": 600, "font-size": COURT_LETTER, fill: colour, class: "court" });
    letter.textContent = RANK_MARKS[rank];
    svg.append(letter);
    svg.append(suit(s, 50 - COURT_SUIT / 2, 112, COURT_SUIT, "suit"));
  } else if (rank === 0) {
    svg.append(suit(s, 50 - ACE_SUIT / 2, 66, ACE_SUIT, "suit"));
  } else {
    svg.append(suit(s, 50 - CENTRE_SUIT / 2, 72, CENTRE_SUIT, "suit"));
  }
  return svg;
}

let backTemplate = null;

// Our own back: deep blue with a fine diamond lattice and a white border. Drawn once and copied.
export function drawBack() {
  if (!backTemplate) {
    const svg = frame();
    svg.append(el("rect", { x: 0, y: 0, width: 100, height: 150, rx: 8, fill: "#ffffff" }));
    svg.append(el("rect", { x: 5, y: 5, width: 90, height: 140, rx: 5, fill: BACK_BLUE }));
    const d = [];
    const step = 13;
    for (let row = 0, y = 12; y + step / 2 <= 139; row += 1, y += step / 2) {
      for (let x = 12 + (row % 2 ? step / 2 : 0); x + step / 2 <= 89; x += step) {
        const cx = x + step / 2;
        const cy = y + step / 4;
        d.push(`M${cx} ${cy - 5}L${cx + 5} ${cy}L${cx} ${cy + 5}L${cx - 5} ${cy}Z`);
      }
    }
    svg.append(el("path", { d: d.join(""), fill: LATTICE }));
    backTemplate = svg;
  }
  return backTemplate.cloneNode(true);
}
