// The version line ("Version 1, 14 December 2026"), from js/version.js and the templates.
// Copied from family-chess (public/js/version-line.js at phase-2g commit b54ada9, GPL-3.0-or-later).
import { VERSION, fill } from "./words.js";

export function versionLine(release) {
  const [year, month, day] = release.date.split("-").map(Number);
  const date = fill(VERSION.date, { day, month: VERSION.months[month - 1], year });
  return fill(VERSION.line, { n: release.number, date });
}
