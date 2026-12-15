// Takes the twelve court pictures (Jack, Queen and King of each suit) of the two decks the player can
// choose in Settings, and writes them as plain static SVG files into public/vendor/<deck>@<commit>/,
// with each deck's licence and source (Phase 4).
//
// Modern: CardMeister, github.com/cardmeister/cardmeister.github.io at commit 0ce99ba7. Only its own
// files are read: elements.cardmeister.full.js (the drawings), README.md (the Unlicense text) and
// package.json. Never its revk/ folder, and nothing from Adrian Kennard's own repositories (the
// owner's rule): CardMeister's art started from Adrian Kennard's 2018 CC0 cards, used here only
// through CardMeister's copy on those terms. CardMeister builds its cards at run time, so its script
// is run once here, in the Playwright Chromium, and each court's SVG is taken out of the data: URL it
// writes. Its script is never shipped.
// Traditional: github.com/notpeter/vector-playing-cards at commit 861b338 (Byron Knoll's public domain
// cards). Only the twelve court files, the README and CONTRIBUTORS.md. Never its Ace of Spades: our
// own aces stay for every ace.
//
// Every file read is checked against its SHA-256 below before it is used. The pictures are cut down
// to what the game shows: the top half of the picture inside the deck's frame (head and shoulders),
// centred and cropped at the sides to the shape of the picture's place on our card (PICTURE in
// public/js/cards.js). Everything else is removed: the deck's own corner indexes, suit signs and
// frame, the lower half, metadata and editor attributes. Style attributes become presentation
// attributes (the site's style-src allows no inline styles), and numbers are rounded. Running the
// script again gives identical files.
// Run with: npm run courts
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { PICTURE } from "../public/js/cards.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export const COURTS = ["jc", "jd", "jh", "js", "qc", "qd", "qh", "qs", "kc", "kd", "kh", "ks"];

export const DECKS = {
  modern: {
    folder: "cardmeister@0ce99ba",
    repo: "cardmeister/cardmeister.github.io",
    commit: "0ce99ba7d497ffdcd25d6c0c4133f1193ab4fb6b",
    files: {
      "elements.cardmeister.full.js": "750e7c110b947d37037a6e72aa1f302e74378451617b8c76dc3ba05f8779dd14",
      "README.md": "abc78af98f222894a3ab692e731ca79d3715b6799ea732ea68886a5b2dc0655c",
      "package.json": "0c4e75489da917f92f078d787fdc4647c434891432c0182dae4ea51510c0f52c",
    },
  },
  traditional: {
    folder: "vector-playing-cards@861b338",
    repo: "notpeter/vector-playing-cards",
    commit: "861b338eb931d635c442b568071e3829e552f383",
    files: {
      "README.md": "a232ae2f7e70ac0f52a69b8cce31cf152a3c8f4eb0bd2e6be477621ad0f0cbe9",
      "CONTRIBUTORS.md": "bff69c1ea28aab18c5689f0909807d92c14b07b35006d05f064d27f6c46400cf",
      "cards-svg/JC.svg": "bcc2997dce357462ed367d7ffca91ba6d73441b6e49614d17b112658ee9f1434",
      "cards-svg/JD.svg": "06da71ee248264bac1f98a370cbe495e0674dbd71aceff933b97ddfa1d5de659",
      "cards-svg/JH.svg": "31d34eb3200d21a3ef6f81066a1aec877a91e4da7520e57cfa2cc0d33a4836e3",
      "cards-svg/JS.svg": "90588d5da12a36b89988ce5f46cc45cf0f16e39dee18a26a39b9b04f879c81cb",
      "cards-svg/QC.svg": "6d51fe2e418a7b16c97dc9130de55658ebaac2400fe71bb3e9024e5752500d93",
      "cards-svg/QD.svg": "1057fab72f1e62ae4fdbbc5976fd894742053648300f37278db778983f22fdbb",
      "cards-svg/QH.svg": "c2731e8410e4e2b11f547c8736011291ef70dad599e1334940735f1dbb9fea20",
      "cards-svg/QS.svg": "20fb4a145eb6b834b048c2feeb1589bb0959dd1f5b2b887110c65cebefe5a984",
      "cards-svg/KC.svg": "f1d0c8c22a629db51f440e5605f8bd351213a3d35ace516bdba5b395b02064e9",
      "cards-svg/KD.svg": "f778c231173f45924941133969c02d0bcd75c777396df351e6d823e7a0a36c08",
      "cards-svg/KH.svg": "416b0907601ecd1e692cd32fbe0b4c3d0b035991ca236f5f113b150368d80e45",
      "cards-svg/KS.svg": "5902f595c43d78096b9a053bf8f7f7ca24646c1c887b3b6b5b685416907d81e5",
    },
  },
};

export const deckDir = (deck) => join(root, "public", "vendor", DECKS[deck].folder);

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

async function fetchChecked(deck, path) {
  // the owner's rule, kept by the code too: never anything from a Kennard folder or repository
  if (/revk|svg-playing-cards/i.test(path) || /revk/i.test(DECKS[deck].repo)) throw new Error(`refused: ${path}`);
  const want = DECKS[deck].files[path];
  if (!want) throw new Error(`not a listed source file: ${path}`);
  const url = `https://raw.githubusercontent.com/${DECKS[deck].repo}/${DECKS[deck].commit}/${path}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const got = sha256(bytes);
  if (got !== want) throw new Error(`${path}: SHA-256 ${got}, expected ${want}`);
  return bytes.toString("utf8");
}

// ---- Runs in the page: the cutting down, on the browser's own SVG engine ----

function inPage({ deck, text, aspect, tolerance }) {
  const NS = "http://www.w3.org/2000/svg";
  const XLINK = "http://www.w3.org/1999/xlink";
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  if (doc.querySelector("parsererror")) throw new Error("the source SVG does not parse");
  const svg = document.importNode(doc.documentElement, true);
  document.body.replaceChildren(svg);
  svg.setAttribute("width", "400");
  svg.removeAttribute("height");

  // a box in the root's own units
  const boxOf = (node, points) => {
    const m = svg.getCTM().inverse().multiply(node.getCTM());
    const xs = [];
    const ys = [];
    for (const [x, y] of points) {
      const p = new DOMPoint(x, y).matrixTransform(m);
      xs.push(p.x);
      ys.push(p.y);
    }
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  };
  const bbox = (node) => {
    const b = node.getBBox();
    return boxOf(node, [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]);
  };
  // the window: the top half of the frame's inside, cropped at the sides to the picture's shape
  const windowFor = (frame) => {
    const h = (frame.y1 - frame.y0) / 2;
    const w = h * aspect;
    const cx = (frame.x0 + frame.x1) / 2;
    return { x0: cx - w / 2, y0: frame.y0, x1: cx + w / 2, y1: frame.y0 + h };
  };
  const meets = (a, b, margin) => a.x1 >= b.x0 - margin && a.x0 <= b.x1 + margin && a.y1 >= b.y0 - margin && a.y0 <= b.y1 + margin;

  let win;
  if (deck === "modern") {
    const art = [...svg.children].find((c) => c.tagName === "g" && [...c.children].some((r) => r.tagName === "rect" && r.getAttribute("stroke") === "#44f"));
    if (!art) throw new Error("no picture group");
    const frameRect = [...art.children].find((c) => c.tagName === "rect" && c.getAttribute("stroke") === "#44f");
    if (!frameRect) throw new Error("no frame");
    win = windowFor(bbox(frameRect));
    for (const c of [...svg.children]) if (c !== art && c.tagName !== "filter") c.remove();
    frameRect.remove();
    for (const node of [...art.children].filter((c) => c.tagName !== "symbol")) {
      const href = node.getAttribute("href") || "";
      // the lower half (turned round), the deck's own suit signs and anything else outside the window go
      if (/rotate\(180\)/.test(node.getAttribute("transform") || "") || /^#S\d/.test(href) || node.tagName === "text" || !meets(bbox(node), win, 0)) node.remove();
    }
  } else {
    const frameGroup = svg.querySelector("#Layer_x0020_1-8");
    if (!frameGroup) throw new Error("no frame");
    const frame = bbox(frameGroup);
    win = windowFor(frame);
    const width = frame.x1 - frame.x0;
    let kept = 0;
    for (const c of [...svg.children]) {
      if (c.tagName === "defs") continue;
      const isArt = c.tagName === "g" && c !== frameGroup && c.id !== "Layer_x0020_1" && (() => { const b = bbox(c); return b.x1 - b.x0 > width * 0.8; })();
      if (isArt) kept += 1;
      else c.remove();
    }
    if (kept < 1) throw new Error("no picture group");
  }

  // ---- paths: drop the parts wholly outside the window, round what is left ----
  const parsePath = (d) => {
    const tokens = d.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|[a-zA-Z]/g) || [];
    const out = []; // subpaths: { points: [[x,y]...], segs: [{ c: "M"|"L"|"C"|"Z", p: [...] }] }
    let i = 0;
    let cmd = "";
    let x = 0;
    let y = 0;
    let sx = 0;
    let sy = 0;
    let lastCtrl = null;
    let sub = null;
    const num = () => {
      const t = tokens[i++];
      if (t === undefined || /^[a-zA-Z]$/.test(t)) throw new Error(`bad path near ${i}`);
      return Number(t);
    };
    while (i < tokens.length) {
      if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++];
      else if (!cmd) throw new Error("path without a command");
      const rel = cmd === cmd.toLowerCase();
      const C = cmd.toUpperCase();
      if (C === "Z") {
        sub.segs.push({ c: "Z" });
        x = sx;
        y = sy;
        lastCtrl = null;
        cmd = "";
        continue;
      }
      if (C === "M") {
        const nx = num() + (rel ? x : 0);
        const ny = num() + (rel ? y : 0);
        x = sx = nx;
        y = sy = ny;
        sub = { points: [[x, y]], segs: [{ c: "M", p: [x, y] }] };
        out.push(sub);
        cmd = rel ? "l" : "L"; // further pairs are lines
        lastCtrl = null;
        continue;
      }
      if (!sub) throw new Error("drawing before a move");
      if (C === "L" || C === "H" || C === "V") {
        let nx = x;
        let ny = y;
        if (C === "L") { nx = num() + (rel ? x : 0); ny = num() + (rel ? y : 0); }
        if (C === "H") nx = num() + (rel ? x : 0);
        if (C === "V") ny = num() + (rel ? y : 0);
        x = nx;
        y = ny;
        sub.points.push([x, y]);
        sub.segs.push({ c: "L", p: [x, y] });
        lastCtrl = null;
        continue;
      }
      if (C === "C" || C === "S") {
        let x1;
        let y1;
        if (C === "C") { x1 = num() + (rel ? x : 0); y1 = num() + (rel ? y : 0); }
        else if (lastCtrl) { x1 = 2 * x - lastCtrl[0]; y1 = 2 * y - lastCtrl[1]; }
        else { x1 = x; y1 = y; }
        const x2 = num() + (rel ? x : 0);
        const y2 = num() + (rel ? y : 0);
        const ex = num() + (rel ? x : 0);
        const ey = num() + (rel ? y : 0);
        sub.points.push([x1, y1], [x2, y2], [ex, ey]);
        sub.segs.push({ c: "C", p: [x1, y1, x2, y2, ex, ey] });
        lastCtrl = [x2, y2];
        x = ex;
        y = ey;
        continue;
      }
      throw new Error(`path command ${cmd} not handled`);
    }
    return out;
  };
  const fmt = (v, digits) => {
    let s = v.toFixed(digits);
    if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
    if (s === "-0") s = "0";
    return s.replace(/^(-?)0\./, "$1.");
  };
  const joinNumbers = (parts) => {
    let s = "";
    for (const p of parts) {
      if (s && !/[a-zA-Z]$/.test(s) && !/^[a-zA-Z]$/.test(p) && !p.startsWith("-") && !(p.startsWith(".") && /\.\d*$/.test(s.match(/[-\d.]+$/)?.[0] || ""))) s += " ";
      s += p;
    }
    return s;
  };
  // (CardMeister's paths are already short and whole numbers, drawn through symbols: left as they are)
  for (const path of deck === "traditional" ? [...svg.querySelectorAll("path")] : []) {
    const ctm = svg.getCTM().inverse().multiply(path.getCTM());
    const scale = Math.sqrt(Math.abs(ctm.a * ctm.d - ctm.b * ctm.c));
    const digits = Math.max(0, Math.min(3, Math.ceil(Math.log10(scale / (2 * tolerance)))));
    const unit = 10 ** digits;
    const r = (v) => Math.round(v * unit) / unit;
    const subs = parsePath(path.getAttribute("d") || "").filter((s) => meets(boxOf(path, s.points), win, 1));
    if (!subs.length) { path.remove(); continue; }
    let px = 0;
    let py = 0;
    const parts = [];
    let first = true;
    for (const s of subs) {
      let sx = 0;
      let sy = 0;
      for (const seg of s.segs) {
        if (seg.c === "Z") { parts.push("z"); px = sx; py = sy; continue; }
        const p = seg.p.map(r);
        if (seg.c === "M") {
          parts.push(first ? "M" : "m", fmt(first ? p[0] : p[0] - px, digits), fmt(first ? p[1] : p[1] - py, digits));
          first = false;
          sx = px = p[0];
          sy = py = p[1];
        } else if (seg.c === "L") {
          const dx = p[0] - px;
          const dy = p[1] - py;
          if (Math.abs(dy) < 1e-9) parts.push("h", fmt(dx, digits));
          else if (Math.abs(dx) < 1e-9) parts.push("v", fmt(dy, digits));
          else parts.push("l", fmt(dx, digits), fmt(dy, digits));
          px = p[0];
          py = p[1];
        } else {
          parts.push("c", ...[p[0] - px, p[1] - py, p[2] - px, p[3] - py, p[4] - px, p[5] - py].map((v) => fmt(v, digits)));
          px = p[4];
          py = p[5];
        }
      }
    }
    // commands repeat without their letter where SVG allows it (the same command again)
    const compact = [];
    let last = "";
    for (const t of parts) {
      if (/^[a-zA-Z]$/.test(t)) {
        if (t === last && t !== "z" && t !== "m" && t !== "M") continue;
        last = t;
      }
      compact.push(t);
    }
    path.setAttribute("d", joinNumbers(compact));
  }
  // groups left empty
  for (const g of [...svg.querySelectorAll("g")].reverse()) if (!g.querySelector("path, use, rect, circle, ellipse, polygon, polyline, line")) g.remove();

  // ---- attributes: styles become attributes, editors' data goes ----
  const PRESENTATION = new Set(["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "opacity", "stop-color", "stop-opacity", "filter", "clip-rule", "display", "visibility"]);
  for (const node of [svg, ...svg.querySelectorAll("*")]) {
    const style = node.getAttribute("style");
    if (style) {
      for (const decl of style.split(";")) {
        const at = decl.indexOf(":");
        if (at < 0) continue;
        const name = decl.slice(0, at).trim();
        const value = decl.slice(at + 1).trim();
        if (PRESENTATION.has(name) && value) node.setAttribute(name, value);
      }
      node.removeAttribute("style");
    }
    const linked = node.getAttributeNS(XLINK, "href");
    if (linked) {
      node.removeAttributeNS(XLINK, "href");
      node.setAttribute("href", linked);
    }
    for (const a of [...node.attributes]) if (a.name.includes(":")) node.removeAttribute(a.name);
  }
  // ---- definitions nothing refers to go (repeated: a gradient may refer to another) ----
  const referred = () => {
    const ids = new Set();
    for (const node of svg.querySelectorAll("*")) {
      for (const a of node.attributes) {
        for (const m of a.value.matchAll(/url\(#([^)]+)\)/g)) ids.add(m[1]);
        if (a.name === "href" && a.value.startsWith("#")) ids.add(a.value.slice(1));
      }
    }
    return ids;
  };
  for (;;) {
    const ids = referred();
    const unused = [...svg.querySelectorAll("defs > *, symbol, filter, linearGradient, radialGradient")].filter((n) => !ids.has(n.id));
    if (!unused.length) break;
    for (const n of unused) n.remove();
  }
  const ids = referred();
  for (const node of svg.querySelectorAll("[id]")) if (!ids.has(node.id)) node.removeAttribute("id");
  for (const defs of [...svg.querySelectorAll("defs")]) if (!defs.children.length) defs.remove();

  // ---- a new root: the window as its view box, nothing else ----
  const out = document.createElementNS(NS, "svg");
  const round2 = (v) => Math.round(v * 100) / 100;
  out.setAttribute("viewBox", [win.x0, win.y0, win.x1 - win.x0, win.y1 - win.y0].map(round2).join(" "));
  while (svg.firstChild) out.append(svg.firstChild);
  const strip = (node) => {
    for (const c of [...node.childNodes]) {
      if (c.nodeType === 3 && !c.textContent.trim()) c.remove();
      else if (c.nodeType === 8) c.remove();
      else if (c.nodeType === 1) strip(c);
    }
  };
  strip(out);
  const textOut = new XMLSerializer().serializeToString(out);
  return { win, text: textOut };
}

const IN_PAGE = inPage.toString();

// Takes one court's SVG out of CardMeister's page (built by its own script, never shipped).
async function cardMeisterCourts(page, script) {
  const names = { j: "Jack", q: "Queen", k: "King", c: "Clubs", d: "Diamonds", h: "Hearts", s: "Spades" };
  // its script defines the element as a page loads, so it gets a page of its own, in a temporary folder
  const dir = mkdtempSync(join(tmpdir(), "courts-"));
  try {
    writeFileSync(join(dir, "cardmeister.js"), script);
    const cards = COURTS.map((code) => `<playing-card cid="${names[code[0]]}-of-${names[code[1]]}"></playing-card>`).join("");
    writeFileSync(join(dir, "index.html"), `<!doctype html><html><body><script src="cardmeister.js"></script>${cards}</body></html>`);
    await page.goto(pathToFileURL(join(dir, "index.html")).href);
    return await page.evaluate(async (courts) => {
      const cards = [...document.querySelectorAll("playing-card")];
      for (let i = 0; i < 100 && !cards.every((c) => c.querySelector("img")); i += 1) await new Promise((r) => setTimeout(r, 50));
      const out = {};
      courts.forEach((code, i) => {
        const src = cards[i].querySelector("img")?.getAttribute("src") || "";
        if (!src.startsWith("data:image/svg+xml,")) throw new Error(`no drawing for ${code}`);
        out[code] = decodeURIComponent(src.slice("data:image/svg+xml,".length));
      });
      return out;
    }, COURTS);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function build({ outRoot = join(root, "public", "vendor") } = {}) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const report = [];
  try {
    const sources = {};
    for (const deck of Object.keys(DECKS)) {
      sources[deck] = {};
      for (const path of Object.keys(DECKS[deck].files)) sources[deck][path] = await fetchChecked(deck, path);
    }
    const drawings = {
      modern: await cardMeisterCourts(page, sources.modern["elements.cardmeister.full.js"]),
      traditional: Object.fromEntries(COURTS.map((c) => [c, sources.traditional[`cards-svg/${c.toUpperCase()}.svg`]])),
    };
    for (const deck of Object.keys(DECKS)) {
      const dir = join(outRoot, DECKS[deck].folder);
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      for (const code of COURTS) {
        await page.setContent("<!doctype html><body></body>");
        const { text } = await page.evaluate(({ src, args }) => new Function(`return (${src})`)()(args), {
          src: IN_PAGE,
          args: { deck, text: drawings[deck][code], aspect: PICTURE.w / PICTURE.h, tolerance: 0.15 },
        });
        writeFileSync(join(dir, `${code}.svg`), `${text}\n`);
        report.push(`${DECKS[deck].folder}/${code}.svg ${Buffer.byteLength(text) + 1}`);
      }
      writeFileSync(join(dir, "LICENSE"), licenceText(deck, sources[deck]));
      writeFileSync(join(dir, "SOURCE.txt"), sourceText(deck));
    }
  } finally {
    await browser.close();
  }
  return report;
}

// The licence text, as each source gives it.
function licenceText(deck, files) {
  if (deck === "modern") {
    const readme = files["README.md"];
    const at = readme.indexOf("# License: unlicense");
    const block = readme.slice(at).match(/```\n([\s\S]*?)```/);
    if (at < 0 || !block) throw new Error("the Unlicense text was not found in CardMeister's README");
    return [
      "CardMeister (github.com/cardmeister/cardmeister.github.io, commit",
      `${DECKS.modern.commit}), by Danny Engelman.`,
      "Its README gives this licence, the Unlicense; its package.json says \"license\": \"CC0\".",
      "Its README says the art started from the CC0 card generator by Adrian Kennard (2018).",
      "",
      block[1].trimEnd(),
      "",
      "For more information, please refer to <http://unlicense.org>",
      "",
    ].join("\n");
  }
  const readme = files["README.md"];
  const at = readme.indexOf("## License");
  if (at < 0) throw new Error("the licence was not found in the README");
  const section = readme.slice(at).split("\n[1]:")[0].trimEnd();
  const links = readme.slice(readme.indexOf("\n[1]:")).trim();
  return [
    `vector-playing-cards (github.com/notpeter/vector-playing-cards, commit ${DECKS.traditional.commit}).`,
    "From its README:",
    "",
    section,
    "",
    links,
    "",
    "From its CONTRIBUTORS.md:",
    "",
    files["CONTRIBUTORS.md"].trimEnd(),
    "",
  ].join("\n");
}

function sourceText(deck) {
  const d = DECKS[deck];
  const lines = [
    `Source: https://github.com/${d.repo}`,
    `Commit: ${d.commit}`,
    "Files read (SHA-256):",
    ...Object.entries(d.files).map(([path, hash]) => `  ${path} ${hash}`),
    "",
  ];
  if (deck === "modern") {
    lines.push(
      "The court pictures of CardMeister, by Danny Engelman; the original artist of these cards is Adrian",
      "Kennard (his 2018 CC0 cards, through CardMeister's copy only). CardMeister draws its cards with its",
      "script at run time; scripts/extract-courts.mjs ran it once at build time and kept only the top half",
      "of each court picture. The script is not shipped.",
    );
  } else {
    lines.push(
      "The court pictures of Byron Knoll's vector-playing-cards (public domain), as collected by Peter",
      "Tripp. scripts/extract-courts.mjs kept only the top half of each court picture.",
    );
  }
  lines.push("Changes: the deck's own corner indexes, suit signs and frame removed, cropped, numbers rounded,", "styles written as attributes.", "");
  return lines.join("\n");
}

async function main() {
  const report = await build();
  for (const line of report) console.log(line);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
