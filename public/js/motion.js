// Phase 3: the card animations. Pictures only: the game's state and every real box change at the tap,
// and whatever moves on screen is a copy in the fixed #flying layer (outside the page's layout), so no
// box ever moves. The real elements under the copies are hidden with an opacity animation for just as
// long as the copies stand in for them. Only transform and opacity are animated.
//
// A sequence is one or more steps (a play, a stock turn, or the undo of either), each step from one
// game state to the next. For every element it touches (a peak slot, the waste, the stock) the sequence
// works out what that element shows at each moment, puts a still copy on screen for each stretch, and
// adds the moving copies (a card gliding, a card flipping). Every animation of a sequence is created at
// the tap, with delays, so nothing waits on a timer; a new tap finishes them all at once (finishAll).

// Every timing, in one place (milliseconds).
export const MOTION = {
  play: 250, // a peak card glides to the waste
  turn: 250, // the top stock card slides to the waste, turning face up on the way
  reveal: 200, // a freed card turns face up, starting as the played card leaves
  revealGap: 60, // a second freed card starts this much later
  undo: 250, // a card glides back (and turns face down where needed)
  undoStep: 90, // each step of Undo 5, one after another
  hintFade: 150, // the hint's ring fades in
  finishFade: 300, // the finished message fades in after the last card lands
  shake: 150, // a card that does not fit
  noFit: 300, // with reduced motion: the dark outline on a card that does not fit
  ease: "cubic-bezier(.2, .7, .2, 1)",
};

// What an element shows: a face, a back, nothing, or (the stock) a fan of n cards.
const FACE = (card) => ({ kind: "face", card });
const BACK = { kind: "back" };
const EMPTY = { kind: "empty" };
const TURNING = { kind: "turning" }; // the place's card is turning over: its turning copy stands for it

// What every element shows in a game state.
export function snapshot(game) {
  const slots = [];
  for (let s = 0; s < game.layout.peak.length; s += 1) {
    slots.push(game.isCleared(s) ? EMPTY : game.isFaceUp(s) ? FACE(game.layout.peak[s]) : BACK);
  }
  return { slots, waste: FACE(game.wasteCard), stock: { kind: "stock", n: game.stockLeft } };
}

const same = (a, b) => a.kind === b.kind && a.card === b.card && a.n === b.n;

// view: { layer, body, element(key), rect(key), drawFace(card), drawBack(), drawStock(n), reduced() }
// Keys: "slot:<n>", "waste", "stock" (the whole stock box) and "stock-top" (where its top card lies).
export function createMotion(view) {
  let generation = 0;
  let running = [];

  function clear() {
    generation += 1;
    running = [];
    view.layer.replaceChildren();
    delete view.body.dataset.moving;
  }

  // Ends every running animation at once (their end state is the real state) and removes the copies.
  function finishAll() {
    for (const a of document.getAnimations()) {
      try {
        a.finish();
      } catch {
        a.cancel(); // an animation with no end (none here) is stopped instead
      }
    }
    clear();
  }

  // A copy at the place of key, showing state, invisible outside the windows its animations give it.
  function copy(key, state, motion) {
    const r = view.rect(key);
    const box = document.createElement("div");
    box.className = `copy${state.kind === "stock" ? " copy-stock" : ""}`;
    box.dataset.motion = motion;
    box.style.setProperty("left", `${r.left}px`);
    box.style.setProperty("top", `${r.top}px`);
    box.style.setProperty("width", `${r.width}px`);
    box.style.setProperty("height", `${r.height}px`);
    box.dataset.show = state.kind === "face" ? String(state.card) : state.kind === "stock" ? `stock${state.n}` : state.kind;
    if (state.kind === "face") box.append(view.drawFace(state.card));
    else if (state.kind === "back") box.append(view.drawBack());
    else if (state.kind === "stock") box.append(view.drawStock(state.n));
    else box.classList.add("copy-empty");
    view.layer.append(box);
    return box;
  }

  function animate(el, keyframes, delay, duration, easing = "linear", fill = "none") {
    const a = el.animate(keyframes, { delay, duration: Math.max(1, duration), easing, fill });
    running.push(a);
    return a;
  }

  const shown = [{ opacity: 1 }, { opacity: 1 }];

  // A still copy of state at key, from `from` to `to` (an empty place too: a clear box, so that at every
  // moment exactly one thing stands for each place, the real element or one copy).
  function still(key, state, from, to) {
    if (to <= from || state.kind === "turning") return;
    animate(copy(key, state, "still"), shown, from, to - from);
  }

  // A card moving from one place to another (translate and scale only), visible for its own window.
  function glide(fromKey, toKey, inner, start, duration, motion) {
    const a = view.rect(fromKey);
    const b = view.rect(toKey);
    const box = document.createElement("div");
    box.classList.add("copy", "copy-glide");
    box.dataset.motion = motion;
    for (const [p, v] of [["left", b.left], ["top", b.top], ["width", b.width], ["height", b.height]]) box.style.setProperty(p, `${v}px`);
    view.layer.append(box);
    const t0 = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    animate(box, [{ transformOrigin: "0 0", transform: t0, opacity: 1 }, { transformOrigin: "0 0", transform: "translate(0px, 0px) scale(1, 1)", opacity: 1 }], start, duration, MOTION.ease);
    inner(box);
  }

  // Two faces of a card turning over in place inside parent (the first shrinks to an edge, the second
  // grows from it), from start for duration.
  function turnOver(parent, first, second, start, duration) {
    const half = duration / 2;
    for (const [state, from, to, delay, easing] of [[first, 1, 0, start, "ease-in"], [second, 0, 1, start + half, "ease-out"]]) {
      const face = document.createElement("div");
      face.className = "copy-side";
      face.dataset.show = state.kind === "face" ? String(state.card) : state.kind;
      face.append(state.kind === "face" ? view.drawFace(state.card) : view.drawBack());
      parent.append(face);
      animate(face, [{ transform: `scaleX(${from})`, opacity: 1 }, { transform: `scaleX(${to})`, opacity: 1 }], delay, half, easing);
    }
  }

  // Plays a sequence of steps: [{ before, after, move, undo }], one after another. steps.length > 1
  // means Undo 5: each step is MOTION.undoStep long. Returns the sequence's length in milliseconds;
  // finishAll() ends it at once.
  function play(steps) {
    finishAll();
    if (view.reduced() || typeof Element.prototype.animate !== "function" || steps.length === 0) return 0;
    const quick = steps.length > 1;
    const changes = new Map(); // key -> [{ t, state }], in time order
    const first = snapshot(steps[0].before);
    const initial = (key) => (key === "waste" ? first.waste : key === "stock" ? first.stock : first.slots[Number(key.slice(5))]);
    const change = (key, t, state) => {
      if (!changes.has(key)) changes.set(key, []);
      changes.get(key).push({ t, state });
    };
    // functions that make the moving copies, once the still copies are in: the cards turning over
    // first, then the gliding cards, so a gliding card is always drawn above a card turning over
    const turns = [];
    const glides = [];
    let t0 = 0;
    for (const step of steps) {
      const B = snapshot(step.before);
      const A = snapshot(step.after);
      const D = quick ? MOTION.undoStep : step.undo ? MOTION.undo : step.move === "s" ? MOTION.turn : MOTION.play;
      const R = quick ? MOTION.undoStep : MOTION.reveal;
      const gap = quick ? 0 : MOTION.revealGap;
      const start = t0;
      if (step.move === "s") {
        const from = step.undo ? "waste" : "stock-top";
        const to = step.undo ? "stock-top" : "waste";
        const faceUp = step.undo ? B.waste : A.waste;
        const sides = step.undo ? [faceUp, BACK] : [BACK, faceUp];
        glides.push(() => glide(from, to, (box) => turnOver(box, sides[0], sides[1], start, D), start, D, step.undo ? "undo" : "turn"));
        if (step.undo) {
          change("waste", start, A.waste);
          change("stock", start + D, A.stock);
        } else {
          change("waste", start + D, A.waste);
          change("stock", start, A.stock);
        }
      } else {
        const key = `slot:${step.move}`;
        const card = step.after.layout.peak[step.move];
        glides.push(() => glide(step.undo ? "waste" : key, step.undo ? key : "waste", (box) => {
          box.dataset.show = String(card);
          box.append(view.drawFace(card));
        }, start, D, step.undo ? "undo" : "play"));
        if (step.undo) {
          change("waste", start, A.waste);
          change(key, start, EMPTY);
          change(key, start + D, A.slots[step.move]);
        } else {
          change(key, start, EMPTY);
          change("waste", start + D, A.waste);
        }
      }
      // cards that turn over: freed by a play, or covered again by an undo
      let i = 0;
      for (let s = 0; s < A.slots.length; s += 1) {
        if (s === step.move) continue;
        const before = B.slots[s];
        const after = A.slots[s];
        if (same(before, after) || before.kind === "empty" || after.kind === "empty") continue;
        const key = `slot:${s}`;
        const at = start + i * gap;
        i += 1;
        change(key, at, TURNING);
        change(key, at + R, after);
        turns.push(() => {
          const box = copy(key, EMPTY, step.undo ? "undo" : "reveal");
          animate(box, shown, at, R);
          turnOver(box, before, after, at, R);
        });
      }
      t0 += D;
    }
    // the still copies, then the real element hidden until its last change
    for (const [key, list] of changes) {
      let state = initial(key);
      let from = 0;
      for (const { t, state: next } of list) {
        still(key, state, from, t);
        state = next;
        from = t;
      }
      const end = from;
      if (end > 0) animate(view.element(key), [{ opacity: 0 }, { opacity: 0 }], 0, end);
    }
    for (const make of [...turns, ...glides]) make();
    view.body.dataset.moving = "true";
    const mine = generation;
    Promise.all(running.map((a) => a.finished.catch(() => null))).then(() => {
      if (mine === generation) clear();
    });
    return t0;
  }

  // A short fade (the hint's ring, the finished message): opacity only, held at 0 until it starts.
  function fadeIn(el, duration, delay = 0) {
    if (view.reduced() || typeof Element.prototype.animate !== "function") return;
    animate(el, [{ opacity: 0 }, { opacity: 1 }], delay, duration, "ease-out", "backwards");
  }

  return { play, finishAll, fadeIn };
}
