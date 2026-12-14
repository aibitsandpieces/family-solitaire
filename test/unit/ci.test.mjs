// The workflows: every GitHub Action is pinned to a commit SHA with its version in a comment; the deal
// list is checked in full in its own job; gitleaks is pinned with its checksum; Node comes from .nvmrc.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../../.github/workflows/", import.meta.url);
const workflows = readdirSync(dir).map((f) => [f, readFileSync(new URL(f, dir), "utf8")]);

test("C8 workflows: every action is pinned to a full commit SHA with its version in a comment", () => {
  assert.deepEqual(workflows.map(([f]) => f).sort(), ["ci.yml", "post-deploy-check.yml"]);
  for (const [file, text] of workflows) {
    const uses = [...text.matchAll(/uses:\s*(\S+)(.*)$/gm)];
    assert.ok(uses.length > 0, file);
    for (const [, ref, rest] of uses) {
      assert.match(ref, /@[0-9a-f]{40}$/, `${file}: ${ref}`);
      assert.match(rest, /# v\d/, `${file}: ${ref} has its version in a comment`);
    }
    assert.match(text, /permissions:\n\s+contents: read/);
  }
});

test("C2 workflows: CI runs the unit and browser tests, the full deal list check, and gitleaks (pinned, checksum checked)", () => {
  const ci = Object.fromEntries(workflows)["ci.yml"];
  assert.match(ci, /npm run test:unit/);
  assert.match(ci, /npm run test:browser/);
  assert.match(ci, /npm run deals:check/);
  assert.match(ci, /GITLEAKS_VERSION: 8\.30\.1/);
  assert.match(ci, /sha256sum --check/);
  assert.match(ci, /node-version-file: \.nvmrc/);
  assert.equal(readFileSync(new URL("../../.nvmrc", import.meta.url), "utf8").trim(), "22");
});
