// Copies the font files the game uses from node_modules into public/vendor/<font>@<version>/, with
// their licences. Only the latin woff2 files of the weights used.
// Adapted from family-chess (scripts/vendor.mjs at origin/main f094c9e, GPL-3.0-or-later); this game
// has no other third-party files.
// Run with: npm run vendor
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export const FONTS = [
  { name: "@fontsource/inter", folder: "inter", files: ["LICENSE", "files/inter-latin-400-normal.woff2", "files/inter-latin-600-normal.woff2", "files/inter-latin-700-normal.woff2"] },
  { name: "@fontsource/fraunces", folder: "fraunces", files: ["LICENSE", "files/fraunces-latin-600-normal.woff2"] },
];

export function versionOf(name) {
  return JSON.parse(readFileSync(join(root, "node_modules", name, "package.json"), "utf8")).version;
}

export function fontDir({ name, folder }) {
  return join(root, "public", "vendor", `${folder}@${versionOf(name)}`);
}

function main() {
  for (const font of FONTS) {
    const target = fontDir(font);
    rmSync(target, { recursive: true, force: true });
    mkdirSync(target, { recursive: true });
    for (const file of font.files) {
      const from = join(root, "node_modules", font.name, file);
      if (!existsSync(from)) throw new Error(`missing ${from}`);
      cpSync(from, join(target, basename(file)));
    }
    console.log(`vendored ${font.name} into ${target}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
