// A small seeded random number generator (mulberry32). The deal generator and the easy rule's
// playouts use it, so the same deal number gives the same deal on every device.
// Copied from family-chess (public/js/random.js at origin/main f094c9e, GPL-3.0-or-later).
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
