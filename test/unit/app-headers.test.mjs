// Copied from family-chess (test/unit/app-headers.test.mjs at origin/main f094c9e, GPL-3.0-or-later) and adapted.
// Criteria 7 and 8: the service worker file is served with no caching, so the phone always finds a
// new version; vendored files keep their long immutable caching and the rest keep the default; the
// Content Security Policy covers the worker and the manifest. vercel.json and scripts/serve.mjs agree
// (the local server applies vercel.json's own rules), checked on real responses too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { headerRules, headersFor, startServer } from "../../scripts/serve.mjs";

const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
const NO_CACHE = "no-cache, no-store, must-revalidate";
const IMMUTABLE = "public, max-age=31536000, immutable";

test("C8 headers: vercel.json serves /sw.js with no caching and keeps the vendored files immutable", () => {
  const rule = vercel.headers.find((r) => r.source === "/sw.js");
  assert.deepEqual(rule?.headers, [{ key: "Cache-Control", value: NO_CACHE }]);
  assert.deepEqual(vercel.headers.find((r) => r.source === "/vendor/(.*)")?.headers, [{ key: "Cache-Control", value: IMMUTABLE }]);
  // the vendored licence files (named LICENSE, with no extension) are shown as text, not downloaded
  assert.deepEqual(vercel.headers.find((r) => r.source === "/vendor/(.*)/LICENSE")?.headers, [{ key: "Content-Type", value: "text/plain; charset=utf-8" }]);
  assert.equal(vercel.headers.length, 4);
});

test("C8 headers: the local server's rules (read from vercel.json) give the same answer for every kind of file", () => {
  const rules = headerRules();
  const sw = headersFor("/sw.js", rules);
  assert.equal(sw["Cache-Control"], NO_CACHE);
  assert.match(sw["Content-Security-Policy"], /worker-src 'self'/);
  assert.equal(headersFor("/vendor/inter@5.3.1/inter-latin-400-normal.woff2", rules)["Cache-Control"], IMMUTABLE);
  for (const path of ["/index.html", "/manifest.webmanifest", "/icons/icon-512.png", "/js/app.js", "/js/sw.js", "/sw.json", "/vendor/sw.js"]) {
    const h = headersFor(path, rules);
    assert.match(h["Content-Security-Policy"], /default-src 'self'/, path);
    if (path === "/vendor/sw.js") assert.equal(h["Cache-Control"], IMMUTABLE);
    else assert.equal(h["Cache-Control"], undefined, path);
  }
});

test("C8 headers: real responses from the local server", async () => {
  const { server, url } = await startServer();
  try {
    const get = (path) => fetch(new URL(path, url));
    const sw = await get("sw.js");
    assert.equal(sw.status, 200);
    assert.equal(sw.headers.get("cache-control"), NO_CACHE);
    assert.equal(sw.headers.get("content-type"), "text/javascript; charset=utf-8");
    assert.match(sw.headers.get("content-security-policy"), /script-src 'self';/);
    const manifest = await get("manifest.webmanifest");
    assert.equal(manifest.headers.get("content-type"), "application/manifest+json");
    assert.equal(manifest.headers.get("cache-control"), "public, max-age=0, must-revalidate");
    assert.equal((await get("icons/icon-192.png")).headers.get("content-type"), "image/png");
    assert.equal((await get("vendor/inter@5.3.1/inter-latin-400-normal.woff2")).headers.get("cache-control"), IMMUTABLE);
    assert.equal((await get("vendor/inter@5.3.1/LICENSE")).headers.get("content-type"), "text/plain; charset=utf-8");
    assert.equal((await get("")).headers.get("cache-control"), "public, max-age=0, must-revalidate");
  } finally {
    server.close();
  }
});

test("C8 serve: startServer({ dir }) serves another folder, switchable per request, and still nothing outside it", async () => {
  const a = mkdtempSync(join(tmpdir(), "family-solitaire-a-"));
  const b = mkdtempSync(join(tmpdir(), "family-solitaire-b-"));
  writeFileSync(join(a, "index.html"), "A");
  mkdirSync(join(b, "js"));
  writeFileSync(join(b, "index.html"), "B");
  writeFileSync(join(b, "sw.js"), "b");
  let dir = a;
  const { server, url } = await startServer({ dir: () => dir });
  try {
    assert.equal(await (await fetch(url)).text(), "A");
    dir = b;
    assert.equal(await (await fetch(url)).text(), "B");
    const sw = await fetch(new URL("sw.js", url));
    assert.equal(sw.headers.get("cache-control"), NO_CACHE);
    assert.equal((await fetch(url.replace(/\/$/, "") + "/../index.html")).status, 200); // normalised to /index.html by the URL parser
    assert.equal((await fetch(url.replace(/\/$/, "") + "/%2e%2e/" + a.split("/").pop() + "/index.html")).status, 404);
  } finally {
    server.close();
    rmSync(a, { recursive: true, force: true });
    rmSync(b, { recursive: true, force: true });
  }
});

test("C8 headers: the Content Security Policy allows scripts, workers, styles, fonts and images from this site only, with no inline code, no wasm and no framing; nosniff, no referrer", () => {
  const all = vercel.headers.find((r) => r.source === "/(.*)").headers;
  const get = (key) => all.find((h) => h.key === key)?.value;
  const csp = get("Content-Security-Policy");
  assert.equal(csp, "default-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self'; img-src 'self'; style-src 'self'; font-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  assert.ok(!/unsafe|wasm|data:|https?:/.test(csp), "nothing inline, no wasm, no other site");
  assert.equal(get("X-Content-Type-Options"), "nosniff");
  assert.equal(get("Referrer-Policy"), "no-referrer");
  assert.equal(get("X-Frame-Options"), "DENY");
  assert.equal(vercel.outputDirectory, "public");
  assert.equal(vercel.framework, null);
});
