// Criterion 9: the version line, "Version {n}, {date}" (Version 3 since Phase 3), on the start screen and the Statistics screen,
// from one source (public/js/version.js).
import { test, expect } from "@playwright/test";
import { RELEASE } from "../../public/js/version.js";
import { versionLine } from "../../public/js/version-line.js";
import { openWith } from "./helpers.mjs";

test("C9 version: the start screen and the Statistics screen show the same version line from version.js", async ({ page }) => {
  const line = versionLine(RELEASE);
  expect(line).toBe("Version 6, 16 December 2026"); // (Phase 4: Version 4; Phase 5, agreed edit (e): Version 5; Phase 6, agreed edit Q24: Version 6)
  await openWith(page, {});
  await expect(page.locator("#version-line")).toHaveText(line);
  await expect(page.locator("#version-line")).toBeVisible();
  await page.locator("#open-stats").click();
  await expect(page.locator("#stats-version-line")).toHaveText(line);
  await expect(page.locator("#stats-version-line")).toBeVisible();
  await expect(page.locator("#stats-licences-link")).toHaveText("Licences");
});
