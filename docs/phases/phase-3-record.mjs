// Phase 3: records the game's animations frame by frame, so we see what really happens on screen.
// Every running animation is paused at the tap and then moved on 16 ms at a time (each animation's
// own time is set, so nothing depends on the machine's speed), with a JPEG of the 412x915 screen at
// each step. Each scenario gives a tiled strip (PNG) and an H.264 MP4 in docs/phases/phase-3-screens/.
//   node docs/phases/phase-3-record.mjs before   (Version 2: main at 8de7475, from git)
//   node docs/phases/phase-3-record.mjs after    (this branch's public/)
// Needs ffmpeg. The scenarios use deal 6's winning line (the solver's), from fixed saved positions.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startServer, PUBLIC_DIR } from "../../scripts/serve.mjs";
import { dealPosition, solve } from "../../public/js/solver.js";

const label = process.argv[2];
if (!["before", "after"].includes(label)) throw new Error("say before or after");
const repo = new URL("../../", import.meta.url).pathname;
const out = join(repo, "docs/phases/phase-3-screens");
mkdirSync(out, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "family-solitaire-record-"));

let dir = PUBLIC_DIR;
if (label === "before") {
  const tar = join(work, "v2.tar");
  execFileSync("git", ["archive", "--format=tar", `--output=${tar}`, "8de7475", "public"], { cwd: repo });
  execFileSync("tar", ["-xf", tar, "-C", work]);
  dir = join(work, "public");
}
const { server, url } = await startServer({ dir });

const LINE = solve(dealPosition(6)).line;
const record = (moves) => ({ version: 2, id: "0000abcd", deal: 6, moves, undos: 0, hints: 0, result: null, fromList: true });
const slot = (n) => `#table .slot[data-slot="${n}"]`;
// what each scenario taps, in Version 2 and in Version 3
const undoTaps = label === "before" ? ["#undo"] : ["#undo"];
const undo5Taps = label === "before" ? ["#undo", "#undo", "#undo", "#undo", "#undo"] : ["#undo-five"];
const SCENARIOS = [
  ["stock-turn", LINE.slice(0, 4), ["#stock"]], // the fifth move is a turn of the stock
  ["play-reveals-one", LINE.slice(0, 2), [slot(LINE[2])]],
  ["play-reveals-two", LINE.slice(0, 10), [slot(LINE[10])]],
  ["undo", LINE.slice(0, 3), undoTaps], // takes back the play that revealed one card
  ["undo-5", LINE.slice(0, 11), undo5Taps], // the last five moves, the reveal of two among them
  ["win", LINE.slice(0, -1), [slot(LINE.at(-1))]],
];

const browser = await chromium.launch();
for (const [name, moves, taps] of SCENARIOS) {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  await page.goto(`${url}licences.html`);
  await page.evaluate((r) => {
    localStorage.clear();
    localStorage.setItem("family-solitaire:game", JSON.stringify(r));
  }, record(moves));
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  // Version 2's buttons are in the sliding bar: open it first (not recorded)
  if (label === "before" && taps.some((t) => t.startsWith("#undo"))) {
    await page.locator("#tools-tab").click();
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
  }
  const frames = join(work, name);
  mkdirSync(frames, { recursive: true });
  await page.screenshot({ path: join(frames, "f000.jpg"), type: "jpeg", quality: 70 });
  // tap, and stop every animation at its start in the same task
  const end = await page.evaluate((list) => {
    for (const sel of list) document.querySelector(sel).click();
    window.__anims = document.getAnimations();
    for (const a of window.__anims) a.pause();
    return Math.max(0, ...window.__anims.map((a) => {
      const t = a.effect.getComputedTiming();
      return t.endTime;
    }));
  }, taps);
  const steps = Math.min(60, Math.ceil(end / 16) + 2);
  for (let i = 0; i <= steps; i += 1) {
    await page.evaluate((t) => {
      for (const a of window.__anims) a.currentTime = Math.min(t, a.effect.getComputedTiming().endTime);
    }, i * 16);
    await page.screenshot({ path: join(frames, `f${String(i + 1).padStart(3, "0")}.jpg`), type: "jpeg", quality: 70 });
  }
  await page.close();
  const count = readdirSync(frames).length;
  const cols = 8;
  const rows = Math.ceil(count / cols);
  // the strip: the lower part of the screen (the peaks, the band and the bottom), each frame numbered
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "1", "-i", join(frames, "f%03d.jpg"), "-vf",
    `crop=412:520:0:395,scale=206:-2,drawtext=text='%{frame_num}':start_number=0:x=4:y=4:fontsize=14:fontcolor=white:box=1:boxcolor=black@0.6,tile=${cols}x${rows}:padding=2:color=black`,
    "-frames:v", "1", join(out, `${label}-${name}-strip.png`)]);
  // the video: 16 ms frames played at 62.5 frames a second (real time)
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "62.5", "-i", join(frames, "f%03d.jpg"), "-c:v", "libx264", "-preset", "veryfast",
    "-pix_fmt", "yuv420p", "-vf", "scale=412:-2", join(out, `${label}-${name}.mp4`)]);
  console.log(`${label} ${name}: ${count} frames (${Math.round(end)} ms of animation)`);
}
await browser.close();
server.close();
rmSync(work, { recursive: true, force: true });
