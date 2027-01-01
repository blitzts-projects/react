/**
 * Regression tests for bare Web-global import injection in the native TS codemod.
 * Run with `node tools/vite-native-codemod/transform.test.mjs`.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { transformSource, DEFAULT_GLOBAL_IMPORTS } from "./transform.mjs";

function run(name, source, opts = {}) {
  return transformSource({
    fileName: name,
    sourceText: source,
    globalImports: DEFAULT_GLOBAL_IMPORTS,
    ...opts,
  }).code;
}

const bare = run("bare.ts",
  'const e = new MouseEvent("click");\n'
  + 'console.log(getComputedStyle(document.body), requestAnimationFrame(() => {}), NodeFilter.SHOW_ELEMENT);\n');
assert.match(bare, /import \{ MouseEvent, NodeFilter, getComputedStyle, requestAnimationFrame \} from "@blitzts\/dom";/);

const shadowed = run("shadow.ts",
  'const MouseEvent = class Local {};\n'
  + 'function f(Range: number) { return Range + new MouseEvent(); }\n'
  + 'console.log(f(1), getComputedStyle(document.body));\n');
assert.match(shadowed, /import \{ getComputedStyle \} from "@blitzts\/dom";/);
assert.ok(!shadowed.includes("MouseEvent, ") && !shadowed.includes("Range, "));

const props = run("props.tsx",
  'const obj = { Range: 1, MouseEvent: 2 };\n'
  + 'export const View = () => <Image src="x" />;\n'
  + 'console.log(obj.Range, obj.MouseEvent);\n');
assert.ok(!props.includes('from "@blitzts/dom"'));

const existing = run("existing.ts",
  'import { CSS } from "@blitzts/dom";\n'
  + 'console.log(CSS.escape("a"), new Range());\n');
assert.match(existing, /import \{ CSS, Range \} from "@blitzts\/dom";/);
assert.equal(existing.split('from "@blitzts/dom"').length - 1, 1);

const jsx = run("jsx.tsx",
  'export const V = () => <div onClick={() => new MouseEvent("click")} />;\n',
  { jsxRuntimeImport: "@blitzts/react" });
assert.match(jsx, /import \{ createElement \} from "@blitzts\/react";/);
assert.match(jsx, /import \{ MouseEvent \} from "@blitzts\/dom";/);

const storage = run("storage.ts",
  'localStorage.setItem("k", "v");\n'
  + 'console.log(window.localStorage.getItem("k"), sessionStorage.length);\n');
assert.match(storage, /import \{ localStorage, sessionStorage \} from "@blitzts\/dom";/);

// FormData is a Node global that ScriptC native code cannot construct (SC2020).
// AbortController/AbortSignal are native host globals and must stay global.
const formData = run("form-data.ts",
  'const fd = new window.FormData(document.getElementById("f"));\nfd.append("a", "1");\n'
  + 'const c = new AbortController();\nfetch("/", { method: "POST", body: fd, signal: c.signal });\n');
assert.match(formData, /import \{ FormData, fetch \} from "@blitzts\/dom";/);
assert.doesNotMatch(formData, /window\.FormData/);
assert.match(formData, /new FormData\(/);
assert.match(formData, /new AbortController\(\)/);

const frag = run("frag.tsx",
  'import type { Fragment } from "./ipc";\n'
  + 'export const V = () => <><span>{null as unknown as Fragment}</span></>;\n',
  { jsxRuntimeImport: "@blitzts/react" });
assert.match(frag, /import \{ createElement, Fragment as __blitzJsxFragment \} from "@blitzts\/react";/);

console.log("Web-global codemod tests passed");

// Static expansion of Vite dynamic import / import.meta.glob / CSS module dynamic keys.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blitzts-static-"));
const src = path.join(tmp, "src");
fs.mkdirSync(path.join(src, "locales"), { recursive: true });
fs.writeFileSync(path.join(src, "dep.ts"), "export const value = 42;\n");
fs.writeFileSync(path.join(src, "raw.txt"), 'hello "raw"\n');
fs.writeFileSync(path.join(src, "styles.module.css"), ".button { color: red }\n.small { color: blue }\n");
fs.writeFileSync(path.join(src, "locales", "en.json"), '{"ok":"en"}\n');
fs.writeFileSync(path.join(src, "locales", "zh.json"), '{"ok":"zh"}\n');
fs.writeFileSync(path.join(src, "locales", "text.json"), '{"ok":"text"}\n');

function runStatic(name, source, aliases = []) {
  return transformSource({
    fileName: path.join(src, name),
    emitFile: path.join(src, name.replace(/\.tsx?$/, ".native.ts")),
    sourceText: source,
    aliases,
    globalImports: DEFAULT_GLOBAL_IMPORTS,
  });
}

const dyn = runStatic("dyn.ts",
  'const mod = await import("./dep");\n'
  + 'const raw = await import("./raw.txt?raw");\n'
  + 'console.log(mod.value, raw.default);\n');
assert.equal(dyn.diagnostics.length, 0);
assert.match(dyn.code, /import \* as __blitzStatic\d+ from "\.\/dep\.ts";/);
assert.match(dyn.code, /Promise\.resolve\(__blitzStatic\d+\)/);
assert.ok(dyn.dependencies.includes(path.join(src, "dep.ts")));
assert.ok([...dyn.generatedFiles.values()].some((v) => v.includes('export default "hello \\"raw\\"\\n"')));

const glob = runStatic("glob.ts",
  'const loaders = import.meta.glob<{ ok: string }>(["./locales/*.json", "!./locales/text.json"], { import: "default" });\n'
  + 'export const load = (locale: string) => loaders[`./locales/${locale}.json`]?.();\n'
  + 'export const fixed = () => loaders["./locales/en.json"]?.();\n');
assert.equal(glob.diagnostics.length, 0);
assert.match(glob.code, /import \* as __blitzGlob0 from "\.\/[^"]+\.glob0\.generated\.ts";/);
assert.match(glob.code, /__blitzGlob0\.__blitzLookup\(`\.\/locales\/\$\{locale\}\.json`\)/);
assert.match(glob.code, /loaders\["\.\/locales\/en\.json"\]/);
const globModule = [...glob.generatedFiles.entries()].find(([k]) => k.endsWith(".glob0.generated.ts"));
assert.ok(globModule, "glob module generated");
assert.match(globModule[1], /"\.\/locales\/en\.json": \(\) => Promise\.resolve\(__blitzStatic\d+\.default\)/);
assert.match(globModule[1], /"\.\/locales\/zh\.json": \(\) => Promise\.resolve\(__blitzStatic\d+\.default\)/);
assert.match(globModule[1], /export function __blitzLookup\(key: string\): \(\(\) => Promise<__BlitzGlobModule>\) \| undefined/);
assert.ok(!globModule[1].includes('"./locales/text.json":'));
assert.equal([...glob.generatedFiles.values()].filter((v) => v.includes('"ok":"en"')).length, 1);

const css = runStatic("css.ts",
  'import styles from "./styles.module.css";\n'
  + 'export const cls = (variant: string) => styles[variant] + styles.button;\n');
assert.equal(css.diagnostics.length, 0);
assert.match(css.code, /__blitzCssLookup0\(variant\)/);
assert.match(css.code, /import \{ __blitzCssLookup as __blitzCssLookup0 \} from "\.\/styles\.module\.generated\.ts";/);
assert.ok([...css.generatedFiles.values()].some((v) => v.includes('case "button": return "button";')));

const inline = runStatic("inline.ts",
  'import css from "./styles.module.css?inline";\n'
  + 'import workerUrl from "./dep.ts?worker&url";\n'
  + 'console.log(css, workerUrl);\n');
assert.equal(inline.diagnostics.filter((d) => d.severity === "error").length, 0);
assert.match(inline.code, /const css = "\.button \{ color: red \}/);
assert.match(inline.code, /const workerUrl = "\.\/dep\.ts"/);

const mapped = transformSource({
  fileName: path.join(src, "mapped.ts"),
  emitFile: path.join(tmp, "out", "src", "mapped.ts"),
  sourceText: 'export const load = () => import("./dep");\n',
  outputFor: (abs) => path.join(tmp, "out", path.relative(tmp, abs)),
});
assert.equal(mapped.diagnostics.length, 0);
assert.match(mapped.code, /import \* as __blitzStatic0 from "\.\/dep\.ts";/);
assert.ok(!mapped.code.includes('"../src/dep.ts"'));

const reactNs = transformSource({
  fileName: path.join(src, "react-ns.tsx"),
  emitFile: path.join(tmp, "out", "src", "react-ns.tsx"),
  sourceText: 'import { useState } from "react";\nexport function C(): React.ReactNode { return useState(0)[0]; }\n',
});
assert.equal(reactNs.diagnostics.filter((d) => d.severity === "error").length, 0);
assert.match(reactNs.code, /import \* as React from "@blitzts\/react";/);

const reactBound = transformSource({
  fileName: path.join(src, "react-bound.tsx"),
  emitFile: path.join(tmp, "out", "src", "react-bound.tsx"),
  sourceText: 'import * as React from "react";\nexport function C(): React.ReactNode { return React.version; }\n',
});
assert.equal(reactBound.diagnostics.filter((d) => d.severity === "error").length, 0);
assert.equal((reactBound.code.match(/import \* as React from/g) || []).length, 1);

const reExport = transformSource({
  fileName: path.join(src, "reexport.ts"),
  emitFile: path.join(tmp, "out", "src", "reexport.ts"),
  sourceText: 'export { value, type Helper } from "@/dep";\n',
  aliases: [{ find: "@", replacement: path.join(src) }],
});
assert.equal(reExport.diagnostics.length, 0);
assert.match(reExport.code, /from "\.\/dep\.ts"/);
assert.ok(!reExport.code.includes('"@/dep"'));

const assetDefault = transformSource({
  fileName: path.join(src, "asset.ts"),
  sourceText: 'import bundledLogo from "../assets/openidea-logo.svg";\nexport const logo = bundledLogo;\n',
});
assert.equal(assetDefault.diagnostics.filter((d) => d.severity === "error").length, 0);
assert.match(assetDefault.code, /const bundledLogo = "\.\.\/assets\/openidea-logo\.svg";/);
assert.ok(!assetDefault.code.includes("import bundledLogo"));

const plural = transformSource({
  fileName: path.join(src, "plural.ts"),
  sourceText: 'export const r: Intl.PluralRules = new Intl.PluralRules("en");\n',
});
assert.equal(plural.diagnostics.filter((d) => d.severity === "error").length, 0);
assert.match(plural.code, /BlitzPluralRules as __blitzPluralRules/);
assert.ok(!plural.code.includes("Intl.PluralRules"));
assert.match(plural.code, /const r: __blitzPluralRules = new __blitzPluralRules\("en"\)/);

console.log("Static Vite feature codemod tests passed");
