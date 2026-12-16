// Phase 6: measures the card animations the owner found "not smooth enough" (a peak card turning face
// up, a card played onto the waste), before (Version 5, main at f9665b8, from git) and after (this
// branch's public/), the same way both times:
// (a) real frame times on a 412x915 touch screen (the Pixel's 2.625 pixels per CSS pixel) with the CPU
//     slowed 1x, 4x and 6x (Chrome's CPU throttling): requestAnimationFrame stamps from the tap until
//     every animation has ended; a frame is dropped when it takes more than 1.5 frames (25 ms);
// (b) the playing card's box, read every frame with the animations paused and stepped 4 ms at a time
//     (no machine speed involved): the largest step against the one before ("jumps"), and the flip's
//     look (each face's turn, read from its transform);
// (c) a strip of frames 16 ms apart, small JPEGs at one pixel per CSS pixel, in docs/phases/phase-6-screens/.
//   node docs/phases/phase-6-motion.mjs before
//   node docs/phases/phase-6-motion.mjs after
// The numbers are written to docs/phases/phase-6-motion-<label>.log.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startServer, PUBLIC_DIR } from "../../scripts/serve.mjs";
import { dealPosition, solve } from "../../public/js/solver.js";

const label = process.argv[2];
if (!["before", "after"].includes(label)) throw new Error("say before or after");
const repo = new URL("../../", import.meta.url).pathname;
const out = join(repo, "docs/phases/phase-6-screens");
mkdirSync(out, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "family-solitaire-motion-"));
let dir = PUBLIC_DIR;
if (label === "before") {
  const tar = join(work, "v5.tar");
  execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, "f9665b8", "public"], { cwd: repo });
  execFileSync("tar", ["-xf", tar, "-C", work]);
  dir = join(work, "public");
}
const { server, url } = await startServer({ dir, port: 4199 }); // (the port agreed for the builder's own server)
const LINE = solve(dealPosition(6)).line;
const record = (moves) => ({ version: 2, id: "0000abcd", deal: 6, moves, undos: 0, hints: 0, result: null, fromList: true });
// a play that turns two cards face up (the line's 11th move), and a play that turns one (the 3rd)
const SCENARIOS = [
  ["play-reveals-two", LINE.slice(0, 10), LINE[10]],
  ["play-reveals-one", LINE.slice(0, 2), LINE[2]],
];
const lines = [`Phase 6 motion measurement, ${label} (${label === "before" ? "Version 5, f9665b8" : "this branch"}), ${new Date().toISOString()}`, ""];
const log = (s) => {
  lines.push(s);
  console.log(s);
};
const browser = await chromium.launch();

async function open(dpr) {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  const page = await context.newPage();
  return { context, page };
}

async function prepare(page, moves) {
  await page.goto(`${url}licences.html`);
  await page.evaluate((r) => {
    localStorage.clear();
    localStorage.setItem("family-solitaire:game", JSON.stringify(r));
  }, record(moves));
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500); // the court pictures drawn
}

// (a) frame times
for (const [name, moves, slot] of SCENARIOS) {
  for (const rate of [1, 4, 6]) {
    const runs = [];
    for (let run = 0; run < 5; run += 1) {
      const { context, page } = await open(2.625);
      await prepare(page, moves);
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      await page.evaluate(() => {
        window.__stamps = [];
        const loop = (t) => {
          window.__stamps.push(t);
          if (window.__stamps.length < 400) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      });
      await page.waitForTimeout(200);
      const tapAt = await page.evaluate(() => performance.now());
      await page.locator(`#table .slot[data-slot="${slot}"]`).tap();
      const end = await page.evaluate(async () => {
        const anims = document.getAnimations();
        const ends = await Promise.all(anims.map((a) => a.finished.then(() => performance.now()).catch(() => performance.now())));
        return Math.max(performance.now(), ...ends);
      });
      const stamps = await page.evaluate(() => window.__stamps);
      const within = stamps.filter((t) => t >= tapAt && t <= end + 20);
      const gaps = within.slice(1).map((t, i) => t - within[i]);
      const late = gaps.map((g, i) => [g, within[i] - tapAt]).filter(([g]) => g > 25).map(([g, at]) => `${g.toFixed(0)}@${at.toFixed(0)}`);
      runs.push({ frames: gaps.length, dropped: gaps.filter((g) => g > 25).length, longest: Math.max(0, ...gaps), length: end - tapAt, late });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      await context.close();
    }
    const sum = (k) => runs.reduce((a, r) => a + r[k], 0);
    log(`${name}, CPU ${rate}x, 5 runs: frames ${sum("frames")}, dropped (over 25 ms) ${sum("dropped")}, longest frame ${Math.max(...runs.map((r) => r.longest)).toFixed(1)} ms, median length ${runs.map((r) => r.length).sort((a, b) => a - b)[2].toFixed(0)} ms; per run dropped ${runs.map((r) => r.dropped).join(", ")}; the long frames (ms long @ ms after the tap): ${runs.map((r) => r.late.join(" ") || "none").join(" | ")}`);
  }
}
log("");

// (b) the card's path and the flip, stepped 4 ms at a time; (c) the strip
for (const [name, moves, slot] of SCENARIOS) {
  const { context, page } = await open(1);
  await prepare(page, moves);
  const end = await page.evaluate((s) => {
    document.querySelector(`#table .slot[data-slot="${s}"]`).click();
    window.__anims = document.getAnimations();
    for (const a of window.__anims) a.pause();
    return Math.max(0, ...window.__anims.map((a) => a.effect.getComputedTiming().endTime));
  }, slot);
  const path = [];
  const turns = [];
  for (let t = 0; t <= end; t += 4) {
    const sample = await page.evaluate((time) => {
      for (const a of window.__anims) a.currentTime = Math.min(time, a.effect.getComputedTiming().endTime);
      const glide = document.querySelector('#flying .copy-glide[data-motion="play"]');
      const box = glide?.getBoundingClientRect();
      const sides = [...document.querySelectorAll('#flying [data-motion="reveal"] .copy-side')].map((el) => getComputedStyle(el).transform);
      return { box: box ? [box.left, box.top, box.width] : null, sides };
    }, t);
    if (sample.box) path.push(sample.box);
    turns.push(sample.sides);
  }
  const steps = path.slice(1).map((b, i) => Math.hypot(b[0] - path[i][0], b[1] - path[i][1]));
  let worst = 0;
  for (let i = 1; i < steps.length; i += 1) if (steps[i - 1] > 0.5) worst = Math.max(worst, steps[i] / steps[i - 1]);
  const kinds = new Set(turns.flat().map((m) => (m.startsWith("matrix3d") ? "3D turn (matrix3d)" : m === "none" ? "none" : "flat squash (matrix)")));
  log(`${name}: the played card's path, ${path.length} samples 4 ms apart: largest step ${Math.max(0, ...steps).toFixed(1)} px, largest step over the one before ${worst.toFixed(2)}x; the turning faces drawn as ${[...kinds].join(" and ") || "nothing"}; the animations end at ${end.toFixed(0)} ms`);
  // the strip
  const shots = [];
  for (let t = 0; t <= end + 16; t += 16) {
    await page.evaluate((time) => {
      for (const a of window.__anims) a.currentTime = Math.min(time, a.effect.getComputedTiming().endTime);
    }, t);
    const png = await page.screenshot({ clip: { x: 0, y: 420, width: 412, height: 280 }, type: "jpeg", quality: 70 });
    shots.push([t, png.toString("base64")]);
  }
  await page.goto("about:blank");
  await page.setContent(`<body style="margin:0;background:#111;color:#fff;font:11px sans-serif;display:grid;grid-template-columns:repeat(4,206px);gap:2px">${shots.map(([t, d]) => `<figure style="margin:0"><img style="width:206px;display:block" src="data:image/jpeg;base64,${d}"><figcaption>${t} ms</figcaption></figure>`).join("")}</body>`);
  await page.setViewportSize({ width: 4 * 206 + 6, height: 600 });
  await page.screenshot({ path: join(out, `${label}-${name}-strip.jpg`), type: "jpeg", quality: 75, fullPage: true });
  await context.close();
}
await browser.close();
server.close();
rmSync(work, { recursive: true, force: true });
writeFileSync(join(repo, `docs/phases/phase-6-motion-${label}.log`), `${lines.join("\n")}\n`);
void readFileSync;
