// The week of the weekly levels (Phase 5), in plain code with no words.
// A week runs from Monday 00:00 to the next Monday 00:00 in UK time (Europe/London, so it follows
// British Summer Time), worked out with Intl from the device's clock. Week 0 starts on Monday
// 14 December 2026; a week's number is the whole weeks since then (negative before it).
// Only the UK calendar date matters: the clock changes happen on a Sunday at 01:00 or 02:00, never at
// a week's edge, so the edges are always UK midnight between Sunday and Monday.

export const WEEK_ZONE = "Europe/London";
export const WEEK_ZERO = Date.UTC(2026, 11, 14); // Monday 14 December 2026, as a UTC day
const DAY = 86_400_000;

let format = null;

// The UK calendar date at the moment `when` (a Date or a time in ms): { year, month (1 to 12), day }.
export function ukDate(when = Date.now()) {
  if (!format) format = new Intl.DateTimeFormat("en-GB", { timeZone: WEEK_ZONE, year: "numeric", month: "numeric", day: "numeric" });
  const parts = Object.fromEntries(format.formatToParts(new Date(when)).map((p) => [p.type, p.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

// Days from Monday 14 December 2026 to the UK date at `when`.
export function ukDayNumber(when = Date.now()) {
  const { year, month, day } = ukDate(when);
  return Math.round((Date.UTC(year, month - 1, day) - WEEK_ZERO) / DAY);
}

// The week's number at `when`.
export function weekNumber(when = Date.now()) {
  return Math.floor(ukDayNumber(when) / 7);
}

// The day of the week in UK time: 0 Monday ... 6 Sunday.
export function ukWeekday(when = Date.now()) {
  const d = ukDayNumber(when);
  return ((d % 7) + 7) % 7;
}

// The days left in the week, counting today: 7 on Monday ... 1 on Sunday.
export function daysLeft(when = Date.now()) {
  return 7 - ukWeekday(when);
}
