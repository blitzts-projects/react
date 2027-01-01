/**
 * Regression tests for Web-standard HTML title / favicon handling in the
 * native TS builder. Run with `node tools/vite-native-codemod/config.test.mjs`.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { prepareHtmlTemplate } from "./config.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blitzts-html-"));
const publicDir = path.join(tmp, "public");
fs.mkdirSync(publicDir);
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);
fs.writeFileSync(path.join(publicDir, "favicon.png"), png);
const dataUri = `data:image/png;base64,${png.toString("base64")}`;

const vite = prepareHtmlTemplate(
  `<!doctype html><html><head><title>%VITE_APP_TITLE%</title>` +
    `<meta name="theme-color" content="#2563eb" />` +
    `<meta name="color-scheme" content="dark" />` +
    `<link rel="icon" type="image/png" href="/favicon.png" /></head>` +
    `<body><script type="module" src="/src/browser.tsx"></script></body></html>`,
  { VITE_APP_TITLE: "My Native App" },
  { bundler: "vite", root: tmp, publicDir },
);
assert.match(vite.html, /<title>My Native App<\/title>/);
assert.match(vite.html, /<meta name="theme-color" content="#2563eb" \/>/);
assert.match(vite.html, /<meta name="color-scheme" content="dark" \/>/);
assert.ok(vite.html.includes(dataUri), "local favicon should be inlined as a data URI");
assert.ok(!vite.html.includes("<script"), "scripts should be stripped");
assert.equal(vite.warnings.length, 0);

const rsbuild = prepareHtmlTemplate(
  `<!doctype html><html><head></head><body><div id="<%= mountId %>"></div></body></html>`,
  {},
  {
    bundler: "rsbuild",
    root: tmp,
    publicDir,
    htmlMeta: { title: "Rsbuild App", favicon: "/favicon.png", mountId: "root" },
  },
);
assert.match(rsbuild.html, /<title>Rsbuild App<\/title>/);
assert.ok(rsbuild.html.includes(dataUri), "rsbuild html.favicon should be injected and inlined");
assert.match(rsbuild.html, /<div id="root"><\/div>/);

const missing = prepareHtmlTemplate(
  `<html><head><link rel="icon" href="/missing.png" /></head></html>`,
  {},
  { bundler: "vite", root: tmp, publicDir },
);
assert.ok(missing.warnings.some((w) => w.includes("not found")));

fs.writeFileSync(path.join(publicDir, "icon.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>");
const svg = prepareHtmlTemplate(
  `<html><head><link rel="icon" type="image/svg+xml" href="/icon.svg" /></head></html>`,
  {},
  { bundler: "vite", root: tmp, publicDir },
);
assert.ok(svg.warnings.some((w) => w.includes("PNG or ICO")));

console.log("HTML title / favicon / window chrome tests passed");
