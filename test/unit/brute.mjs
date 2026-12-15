// An independent search for the tests: breadth first, over copies of the rules module's own Game
// (its canPlay and apply decide every move), with string keys. It shares nothing with the solver's
// depth-first search, bit masks or hash table. Returns "won" or "lost" (it has no limit).
import { Game, TURN } from "../../public/js/rules.js";
import { rankOf } from "../../public/js/deal.js";

function copy(g) {
  const c = Object.create(Game.prototype);
  c.layout = g.layout;
  c.moves = [];
  c.cleared = g.cleared;
  c.turned = g.turned;
  c.waste = [g.wasteCard];
  return c;
}

export function bruteForce(game) {
  const seen = new Set();
  let queue = [copy(game)];
  while (queue.length > 0) {
    const next = [];
    for (const g of queue) {
      const key = `${g.cleared}/${g.turned}/${rankOf(g.wasteCard)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (g.status === "won") return { status: "won", states: seen.size };
      for (const move of [...g.playableSlots(), TURN]) {
        const c = copy(g);
        if (c.apply(move)) next.push(c);
      }
    }
    queue = next;
  }
  return { status: "lost", states: seen.size };
}
