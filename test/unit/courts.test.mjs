// Phase 4, item 1: the court pictures of the two decks. The vendored files are exactly the ones
// scripts/extract-courts.mjs made (their SHA-256 below; run npm run courts and update this list only
// when the script changes), each deck has its twelve courts, its licence and its source, nothing in them
// can run or fetch anything, and the script takes nothing from a Kennard folder or repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { COURTS, DECKS } from "../../scripts/extract-courts.mjs";
import { DECK_FOLDERS, PICTURE, courtPicture } from "../../public/js/cards.js";
import { DECKS as LOOK_DECKS } from "../../public/js/storage.js";

const root = new URL("../../", import.meta.url).pathname;
const vendor = join(root, "public", "vendor");

const MADE = {
  "cardmeister@0ce99ba/LICENSE": "28d4bf8429720a5661f1016abf284ffacdfb4fba18af84bd9799d4bfa751c827",
  "cardmeister@0ce99ba/SOURCE.txt": "83f7ea8347b17f76567fac966b174f4451d6bd67889802f1768cd02e6d1d0d2a",
  "cardmeister@0ce99ba/jc.svg": "0be07c183a6b62fabdd8da17204a8791fccb4eb78ed9653a704c4fe655eb4fa7",
  "cardmeister@0ce99ba/jd.svg": "8bc4f680067091d427f1c90a09498c657b8d65033cc347ac4d3046e0e4e106fa",
  "cardmeister@0ce99ba/jh.svg": "56368d6f03c6e2b126acfbbb8fc3b57498fd5f1cf19d119a70a69d7561a34540",
  "cardmeister@0ce99ba/js.svg": "ff0e3ab867dd3c73ecf711a80c4a19e3234c49f2af2fced257b35379f5919c92",
  "cardmeister@0ce99ba/kc.svg": "58436f43d21e328a87ffe2a3cd7ccb6512ac3102fdceb2b4bf3b9c6c2a275bd6",
  "cardmeister@0ce99ba/kd.svg": "dd641f35a851397ee710b28938511070e1e8182e09a081d8e847f80fb5767777",
  "cardmeister@0ce99ba/kh.svg": "d53dc786543375e974b66b561cb8cfebc5d46bec5fa2826fc2e83731fa71ea5e",
  "cardmeister@0ce99ba/ks.svg": "24a663ec801a068e031a127ed33f1651a02ec10cb9819dbbd0ababa75f443572",
  "cardmeister@0ce99ba/qc.svg": "957fce977e307115496fb8f29527db7561421a0a1a0e33fa814724a7317247eb",
  "cardmeister@0ce99ba/qd.svg": "0c277ef4ce1fa236325d6d61cc6c3eecb539f1703984f13cec6f1df182f50bcf",
  "cardmeister@0ce99ba/qh.svg": "c166a2572dc297d9d375e0cd56f578b680ab583c0065d91b0dfb0b6c355b5183",
  "cardmeister@0ce99ba/qs.svg": "fc0a4334bb916139967c0f86eae91724c6606e5b15b773e7e14b26de8a5a6d9e",
  "vector-playing-cards@861b338/LICENSE": "95328d69d6c4996eac380e43bfcd7357c0b3aae205f633a2013eb9832d3c0662",
  "vector-playing-cards@861b338/SOURCE.txt": "18f0708425d23ee29182f2f2392ffc693bf9c9ef0e64daf996262af0ee6924f7",
  "vector-playing-cards@861b338/jc.svg": "5464cffe632b376d6707b2883705d4b277b98e1c20912f7fc34815bdf91aae2b",
  "vector-playing-cards@861b338/jd.svg": "6faac53b79a5cb21fa6876da8e00d0c4a9c712d08eb2860ad89902e72a14c1ea",
  "vector-playing-cards@861b338/jh.svg": "a0d6eb05cc78d615195c3820f371e171d31208702db3daa69ba93993af3cceac",
  "vector-playing-cards@861b338/js.svg": "f237d197377a3b8bf3dee6d1b667b5dcb5618a58af934e6d3acfb017cdae55d9",
  "vector-playing-cards@861b338/kc.svg": "7a6e568c81da9ce29510e2566e6fdeb135d1abc74ef96db83e83e6bc7bb51f5c",
  "vector-playing-cards@861b338/kd.svg": "42c5ddba6561095669256db2f6af32970343bbffa179f720b289cf93cce35db5",
  "vector-playing-cards@861b338/kh.svg": "822bda95cd66d17621ff9e55266379f3dcd0387097b0059dd1b688555d14226f",
  "vector-playing-cards@861b338/ks.svg": "2696bcbd0356480e3493b56418244f3893a445c0636e5f3f05d9a307b28c739a",
  "vector-playing-cards@861b338/qc.svg": "0236919694ab9da82a84d7111984827f4505b0d3d1cbc6b833f50ff9e91ef34c",
  "vector-playing-cards@861b338/qd.svg": "56e824278969212bc2d3eaec68abdee972ffbbc8b2bb96f5e09e9d631262326f",
  "vector-playing-cards@861b338/qh.svg": "a82b6ae6bcbe5dca54764e6fef02cffef5b95e18599a06a3ba74994c70cf4242",
  "vector-playing-cards@861b338/qs.svg": "8f1850ff91781481b4f04bb7e2a126cb9c84459c5dd46ddfc829ddb90bd3b54c",
};

test("C1 courts (Phase 4): the vendored court files are exactly the ones the script made (SHA-256), and nothing else is in their folders", () => {
  const found = {};
  for (const deck of Object.values(DECKS)) {
    for (const file of readdirSync(join(vendor, deck.folder))) {
      found[`${deck.folder}/${file}`] = createHash("sha256").update(readFileSync(join(vendor, deck.folder, file))).digest("hex");
    }
  }
  assert.deepEqual(found, MADE);
  assert.equal(Object.keys(MADE).length, 2 * (12 + 2));
});

test("C1 courts (Phase 4): each deck has the twelve courts (no ace, so never the Traditional Ace of Spades), with its licence and its source and commit", () => {
  assert.deepEqual(COURTS, ["jc", "jd", "jh", "js", "qc", "qd", "qh", "qs", "kc", "kd", "kh", "ks"]);
  for (const [name, deck] of Object.entries(DECKS)) {
    const files = readdirSync(join(vendor, deck.folder)).sort();
    assert.deepEqual(files, [...COURTS.map((c) => `${c}.svg`), "LICENSE", "SOURCE.txt"].sort(), name);
    assert.equal(deck.folder, `${deck.folder.split("@")[0]}@${deck.commit.slice(0, 7)}`, "the folder is named by its commit");
    const source = readFileSync(join(vendor, deck.folder, "SOURCE.txt"), "utf8");
    assert.ok(source.includes(`https://github.com/${deck.repo}`) && source.includes(deck.commit), `${name} source and commit`);
    assert.ok(!Object.keys(deck.files).some((f) => /(^|\/)A[CDHS]\.svg$/i.test(f)), "no ace is read");
  }
  const modern = readFileSync(join(vendor, DECKS.modern.folder, "LICENSE"), "utf8");
  assert.match(modern, /This is free and unencumbered software released into the public domain\./);
  assert.match(modern, /Adrian Kennard/);
  const traditional = readFileSync(join(vendor, DECKS.traditional.folder, "LICENSE"), "utf8");
  assert.match(traditional, /released into the public domain/);
  assert.match(traditional, /Byron Knoll/);
  assert.match(traditional, /WTFPL/);
});

test("C1 courts (Phase 4): the owner's rule: the script reads only listed files of the two pinned repositories, never a revk folder or a Kennard repository", () => {
  assert.equal(DECKS.modern.repo, "cardmeister/cardmeister.github.io");
  assert.equal(DECKS.modern.commit, "0ce99ba7d497ffdcd25d6c0c4133f1193ab4fb6b");
  assert.equal(DECKS.traditional.repo, "notpeter/vector-playing-cards");
  assert.equal(DECKS.traditional.commit, "861b338eb931d635c442b568071e3829e552f383");
  for (const deck of Object.values(DECKS)) {
    for (const path of Object.keys(deck.files)) assert.ok(!/revk|svg-playing-cards/i.test(path), path);
    for (const hash of Object.values(deck.files)) assert.match(hash, /^[0-9a-f]{64}$/);
  }
  assert.deepEqual(Object.keys(DECKS.modern.files).sort(), ["README.md", "elements.cardmeister.full.js", "package.json"]);
  const script = readFileSync(join(root, "scripts", "extract-courts.mjs"), "utf8");
  // the only address the script builds is a raw file of a listed repository at its pinned commit
  assert.deepEqual([...script.matchAll(/https:\/\/[a-z.]+/g)].map((m) => m[0]).filter((u) => u !== "https://github.com").sort(), ["https://raw.githubusercontent.com"]);
  assert.match(script, /throw new Error\(`refused: /);
});

test("C1 courts (Phase 4): the pictures are plain drawings: no script, style, text, data: URL, link out or fetched resource; their shape is the card's picture place", () => {
  for (const deck of Object.values(DECKS)) {
    for (const code of COURTS) {
      const svg = readFileSync(join(vendor, deck.folder, `${code}.svg`), "utf8");
      assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="'), code);
      assert.ok(!/<script|<style|\sstyle=|<text|<foreignObject|<image|data:|javascript:|xlink|@import|<a[\s>]/i.test(svg), `${deck.folder}/${code}`);
      for (const m of svg.matchAll(/url\(([^)]*)\)/g)) assert.match(m[1], /^#[\w-]+$/, `${code}: ${m[0]}`);
      for (const m of svg.matchAll(/\shref="([^"]*)"/g)) assert.match(m[1], /^#[\w-]+$/, `${code}: ${m[1]}`);
      const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
      assert.ok(Math.abs(w / h - PICTURE.w / PICTURE.h) < 0.002, `${code}: ${w}x${h}`);
    }
  }
});

test("C1 courts (Phase 4): the game asks for the right file for each of the twelve courts in each deck", () => {
  assert.deepEqual(Object.keys(DECK_FOLDERS), LOOK_DECKS);
  for (const [name, deck] of Object.entries(DECKS)) assert.equal(DECK_FOLDERS[name], `vendor/${deck.folder}`);
  const marks = { 10: "j", 11: "q", 12: "k" };
  for (const deck of LOOK_DECKS) {
    for (let suit = 0; suit < 4; suit += 1) {
      for (const rank of [10, 11, 12]) {
        const card = suit * 13 + rank;
        assert.equal(courtPicture(card, deck), `${DECK_FOLDERS[deck]}/${marks[rank]}${"cdhs"[suit]}.svg`);
      }
    }
  }
});

test("C1 courts (Phase 4): the bytes added are kept sensible (Modern under 200 KB, Traditional under 1.5 MB)", () => {
  const size = (deck) => readdirSync(join(vendor, deck.folder)).reduce((n, f) => n + readFileSync(join(vendor, deck.folder, f)).length, 0);
  assert.ok(size(DECKS.modern) < 200_000, String(size(DECKS.modern)));
  assert.ok(size(DECKS.traditional) < 1_500_000, String(size(DECKS.traditional)));
});
