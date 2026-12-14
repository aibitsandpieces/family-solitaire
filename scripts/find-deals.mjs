// Finds the easy deal numbers ahead of time and writes public/data/deals.json.
// From deal 1 upwards, each deal is solved (plain code, a step limit, never a time limit) and kept if
// it is easy: proved winnable, and the seeded "play whenever you can" player wins at least 100 of 200
// games (public/js/solver.js, EASY). It stops at COUNT easy deals. The same on every machine.
// Run with: npm run deals          (writes the file and prints the figures)
//           npm run deals:check    (regenerates it in memory and fails if the committed file differs)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EASY, STEP_LIMIT, isEasy } from "../public/js/solver.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const DEALS_FILE = join(root, "public", "data", "deals.json");
export const COUNT = 5000;
export const RULE = "Proved winnable by the solver, and a seeded player who plays whenever they can wins at least 100 of 200 games.";

export function findDeals(count = COUNT) {
  const deals = [];
  const figures = { scanned: 0, won: 0, lost: 0, unknown: 0, maxSteps: 0, maxStepsWon: 0, maxStepsLost: 0 };
  for (let n = 1; deals.length < count; n += 1) {
    const r = isEasy(n);
    figures.scanned += 1;
    figures[r.status] += 1;
    figures.maxSteps = Math.max(figures.maxSteps, r.steps);
    if (r.status === "won") figures.maxStepsWon = Math.max(figures.maxStepsWon, r.steps);
    if (r.status === "lost") figures.maxStepsLost = Math.max(figures.maxStepsLost, r.steps);
    if (r.easy) deals.push(n);
  }
  return { deals, figures };
}

export function dealsText(deals) {
  const lines = [];
  for (let i = 0; i < deals.length; i += 20) lines.push(`    ${deals.slice(i, i + 20).join(", ")}`);
  const head = {
    version: 1,
    rule: RULE,
    stepLimit: STEP_LIMIT,
    playouts: EASY.playouts,
    wins: EASY.wins,
    seedOffset: EASY.seedOffset,
    count: deals.length,
  };
  const top = JSON.stringify(head, null, 2).replace(/\n}$/, "");
  return `${top},\n  "deals": [\n${lines.join(",\n")}\n  ]\n}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const started = Date.now();
  const { deals, figures } = findDeals();
  const text = dealsText(deals);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`scanned deals 1 to ${figures.scanned}: ${figures.won} winnable, ${figures.lost} not winnable, ${figures.unknown} undecided (step limit ${STEP_LIMIT} reached)`);
  console.log(`most steps: ${figures.maxSteps} (to find a win ${figures.maxStepsWon}, to prove a loss ${figures.maxStepsLost})`);
  console.log(`easy deals kept: ${deals.length} (${((100 * deals.length) / figures.scanned).toFixed(1)} per cent of the deals scanned), last ${deals[deals.length - 1]}; ${seconds} s`);
  if (process.argv.includes("--check")) {
    if (readFileSync(DEALS_FILE, "utf8") !== text) {
      console.error("public/data/deals.json is out of date: run npm run deals");
      process.exit(1);
    }
    console.log("public/data/deals.json is up to date");
  } else {
    writeFileSync(DEALS_FILE, text);
    console.log("wrote public/data/deals.json");
  }
}
