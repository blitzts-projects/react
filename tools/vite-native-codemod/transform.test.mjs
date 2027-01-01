/**
 * Regression tests for bare Web-global import injection in the native TS codemod.
 * Run with `node tools/vite-native-codemod/transform.test.mjs`.
 */
import assert from "node:assert/strict";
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

console.log("Web-global codemod tests passed");
