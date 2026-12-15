// Helpers for the unit tests: hand-built layouts from ranks (suits do not matter for play).
// Card ids: suit * 13 + rank, so rank r of clubs is r, of hearts is 26 + r.
export const R = { A: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, 10: 9, J: 10, Q: 11, K: 12 };

// peak: 28 ranks by slot; waste: a rank; stock: 23 ranks, top first. Suits cycle so cards differ.
export function layout(peak, waste, stock) {
  if (peak.length !== 28 || stock.length !== 23) throw new Error("28 peak cards and 23 stock cards");
  return { peak: peak.map((r, i) => (i % 4) * 13 + r), waste: 39 + waste, stock: stock.map((r, i) => ((i + 1) % 4) * 13 + r) };
}

export const fill = (n, r) => Array.from({ length: n }, () => r);
