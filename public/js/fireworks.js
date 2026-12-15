// Fireworks (Phase 5): our own, drawn on a canvas, pictures only. No words, no sound.
// Three sizes: "board" (a board won in a level: 1.2 s, two bursts), "level" (a level finished: 2.5 s,
// five bursts) and "week" (all four levels of the week: 5 s, ten bursts). Every spark fades in over
// FADE_IN ms and out over at least 300 ms, bursts start at least 400 ms apart, and the colours are
// warm and never white, so nothing flashes (WCAG 2.3.1: at most three flashes in any second, measured
// by a test frame by frame). The canvas never takes a tap (pointer-events: none) and a tap anywhere
// ends the show at once; the tap still goes where it was aimed.
// With reduced motion there are no fireworks: a soft gold glow fades in and out once (1.5 s) instead.
// What is drawn is a pure function of the time and a fixed seed (sparksAt), so it is the same every
// time and a test can draw any frame.
import { seededRandom } from "./random.js";

export const SHOWS = {
  board: { length: 1200, bursts: 2, gap: 400, life: 800, sparks: 22 },
  level: { length: 2500, bursts: 5, gap: 450, life: 700, sparks: 28 },
  week: { length: 5000, bursts: 10, gap: 440, life: 1000, sparks: 34 },
};
export const GLOW = { length: 1500, in: 400, hold: 400, out: 700 };
export const FADE_IN = 150;
export const COLOURS = ["#f2c14e", "#ffe7a8", "#f08a6c", "#8fc6ff", "#9be3b8"];
const SEED = 20261214;

// The bursts of a show: when each starts (ms), where (shares of the width and height), its colour.
export function burstsOf(kind) {
  const show = SHOWS[kind];
  const random = seededRandom(SEED + show.bursts);
  const out = [];
  for (let i = 0; i < show.bursts; i += 1) {
    out.push({
      start: i * show.gap,
      x: 0.2 + 0.6 * random(),
      y: 0.18 + 0.32 * random(),
      colour: COLOURS[i % COLOURS.length],
      turn: random() * Math.PI * 2,
    });
  }
  return out;
}

// Every spark at time t (ms) in a box w by h: { x, y, r, alpha, colour }.
export function sparksAt(kind, t, w, h) {
  const show = SHOWS[kind];
  const size = Math.min(w, h);
  const out = [];
  for (const burst of burstsOf(kind)) {
    const age = t - burst.start;
    if (age < 0 || age > show.life) continue;
    const p = age / show.life;
    const alpha = Math.min(1, age / FADE_IN) * (1 - p) ** 1.5;
    const reach = size * 0.17 * (1 - (1 - p) ** 3); // fast at first, then slowing
    const fall = size * 0.04 * p * p; // a little gravity
    for (let i = 0; i < show.sparks; i += 1) {
      const a = burst.turn + (i / show.sparks) * Math.PI * 2;
      const far = i % 2 ? 1 : 0.72;
      out.push({
        x: burst.x * w + Math.cos(a) * reach * far,
        y: burst.y * h + Math.sin(a) * reach * far + fall,
        r: Math.max(1.5, size * 0.006) * (1 - 0.4 * p),
        alpha,
        colour: burst.colour,
      });
    }
  }
  return out;
}

// Draws the frame at time t on a 2D context of size w by h (CSS pixels, already scaled).
export function drawFrame(ctx, kind, t, w, h) {
  ctx.clearRect(0, 0, w, h);
  for (const s of sparksAt(kind, t, w, h)) {
    if (s.alpha <= 0) continue;
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.colour;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The show on the page: canvas and glow are fixed, full-window elements that never take a tap.
export function createFireworks({ canvas, glow, reduced }) {
  let frame = 0;
  let glowAnimation = null;
  let kindNow = "";

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (glowAnimation) glowAnimation.cancel();
    glowAnimation = null;
    kindNow = "";
    canvas.hidden = true;
    canvas.dataset.kind = "";
    glow.hidden = true;
    glow.dataset.kind = "";
  }

  function play(kind) {
    stop();
    if (!SHOWS[kind]) return;
    kindNow = kind;
    if (reduced()) {
      glow.hidden = false;
      glow.dataset.kind = kind;
      if (typeof glow.animate !== "function") return;
      glowAnimation = glow.animate(
        [{ opacity: 0 }, { opacity: 1, offset: GLOW.in / GLOW.length }, { opacity: 1, offset: (GLOW.in + GLOW.hold) / GLOW.length }, { opacity: 0 }],
        { duration: GLOW.length, easing: "ease-in-out", fill: "forwards" },
      );
      glowAnimation.onfinish = () => stop();
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    canvas.hidden = false;
    canvas.dataset.kind = kind;
    const started = performance.now();
    const step = (now) => {
      const t = now - started;
      if (t >= SHOWS[kind].length) {
        stop();
        return;
      }
      drawFrame(ctx, kind, t, w, h);
      frame = requestAnimationFrame(step);
    };
    drawFrame(ctx, kind, 0, w, h);
    frame = requestAnimationFrame(step);
  }

  // A tap anywhere ends the show; the tap itself goes on to what it was aimed at.
  window.addEventListener("pointerdown", () => { if (kindNow) stop(); }, { capture: true, passive: true });
  window.addEventListener("resize", () => { if (kindNow) stop(); });
  stop();
  return { play, stop, playing: () => kindNow };
}
