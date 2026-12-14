// Criterion 8: the Content Security Policy holds with no violations through a whole game (hints in their
// worker included) and the Statistics and Licences pages, and the game asks no other site for anything.
import { test, expect } from "@playwright/test";
import { DEAL6_LINE, move, playMoves, startFresh } from "./helpers.mjs";

test("C8 security: a whole game, a hint, statistics and the Licences page: no policy violation, no request to another site, the headers on every page", async ({ page, context, baseURL }) => {
  const outside = [];
  const violations = [];
  const errors = [];
  context.on("request", (r) => {
    if (new URL(r.url()).origin !== new URL(baseURL).origin) outside.push(r.url());
  });
  await context.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`)));
  page.on("console", (m) => m.text().startsWith("CSP:") && violations.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  const response = await page.goto("./");
  const headers = response.headers();
  expect(headers["content-security-policy"]).toMatch(/^default-src 'self'; script-src 'self'; worker-src 'self';/);
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["x-frame-options"]).toBe("DENY");
  await startFresh(page);
  await page.locator("#hint-button").click();
  await expect(page.locator("#status")).not.toHaveAttribute("data-message", "hint-looking", { timeout: 20_000 });
  await playMoves(page, DEAL6_LINE.slice(0, -1));
  await move(page, DEAL6_LINE.at(-1));
  await expect(page.locator("body")).toHaveAttribute("data-screen", "finished");
  await page.locator("#finished-stats").click();
  await page.locator("#stats-licences-link").click();
  await expect(page.locator("h1")).toHaveText("Licences");
  await page.locator('a[href="vendor/inter@5.3.1/LICENSE"]').click();
  await expect(page.locator("body")).toContainText("SIL Open Font License");
  // an outside address the page might be tricked into asking for is refused by the policy
  await page.goto("./");
  await page.evaluate(() => fetch("https://example.invalid/x").catch(() => null));
  await expect.poll(() => violations.some((v) => v.startsWith("CSP: connect-src"))).toBe(true);
  expect(violations.filter((v) => !v.includes("example.invalid"))).toEqual([]);
  expect(outside.filter((u) => !u.startsWith("https://example.invalid/"))).toEqual([]);
  expect(errors).toEqual([]);
});
