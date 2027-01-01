/**
 * Minimal semantic-preserving patches for third-party npm packages that
 * scriptc 0.6.1 cannot lower directly.
 *
 * These are applied to a *copy* of the real node_modules inside the generated
 * native tree; upstream sources and the installed pnpm store stay untouched.
 * Each patch is an exact text replacement with an occurrence assertion, so
 * upstream drift fails loudly instead of silently doing nothing.
 *
 * Usage: node patch-npm.mjs <node-modules-dir>
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const PATCHES = [
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC1090: compound assignment to an untyped target field",
    find: '        if (name == "class" && target.class)\n            target.class += " " + source.class;\n        else if (name == "style" && target.style)\n            target.style += ";" + source.style;',
    replace: '        if (name == "class" && target.class)\n            target.class = target.class + " " + source.class;\n        else if (name == "style" && target.style)\n            target.style = target.style + ";" + source.style;',
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC1031: destructuring assignment to nested targets",
    find: "        ({ altKey: options.altKey, ctrlKey: options.ctrlKey, shiftKey: options.shiftKey, metaKey: options.metaKey } = mods);",
    replace: "        options.altKey = mods.altKey;\n        options.ctrlKey = mods.ctrlKey;\n        options.shiftKey = mods.shiftKey;\n        options.metaKey = mods.metaKey;",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC2020: RegExp.exec on a nullable RegExp",
    find: "            else if (m = re.exec(text)) {",
    replace: "            else if (re !== null && (m = re.exec(text))) {",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC1031: DOMChange.newSel is only assigned in constructor branches",
    find: "        this.bounds = null;\n        this.text = \"\";\n        this.domChanged = start > -1;",
    replace: "        this.bounds = null;\n        this.text = \"\";\n        this.newSel = null;\n        this.domChanged = start > -1;",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC1031/SC2004: destructuring an undeclared class property",
    find: "    let { newSel } = domChange, { state } = view, sel = state.selection.main;",
    replace: "    let newSel = domChange.newSel, state = view.state, sel = state.selection.main;",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC1090: mustMeasureContent mixes boolean and 'refresh'",
    find: "        this.mustMeasureContent = true;\n        this.defaultTextDirection = Direction.LTR;",
    replace: "        this.mustMeasureContent = true;\n        this.mustRefreshContent = false;\n        this.defaultTextDirection = Direction.LTR;",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC1090: mustMeasureContent mixes boolean and 'refresh'",
    find: '        let refresh = this.heightOracle.mustRefreshForWrapping(whiteSpace) || this.mustMeasureContent === "refresh";',
    replace: "        let refresh = this.heightOracle.mustRefreshForWrapping(whiteSpace) || this.mustRefreshContent;",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC1090: assigning a string to a boolean field",
    find: '                this.viewState.mustMeasureContent = "refresh";',
    replace: "                this.viewState.mustRefreshContent = true;\n                this.viewState.mustMeasureContent = true;",
  },
  {
    pkg: "@codemirror/state",
    file: "dist/index.js",
    why: "SC1090: Function.prototype.call across checked-value boundary",
    find: "            else if (Object.hasOwnProperty.call(combine, key))",
    replace: "            else if (Object.hasOwnProperty(combine, key))",
  },
  {
    pkg: "style-mod",
    file: "src/style-mod.js",
    why: "SC1090: constructor returning a non-instance object",
    find: "    let set = root[SET], nonce = options && options.nonce\n    if (!set) set = new StyleSet(root, nonce)\n    else if (nonce) set.setNonce(nonce)",
    replace: "    let set = root[SET], nonce = options && options.nonce\n    if (!set) {\n      let doc = root.ownerDocument || root, win = doc.defaultView\n      if (!root.head && root.adoptedStyleSheets && win.CSSStyleSheet) set = adoptedSet.get(doc)\n      if (set) root[SET] = set\n      else set = new StyleSet(root, nonce)\n    }\n    else if (nonce) set.setNonce(nonce)",
  },
  {
    pkg: "style-mod",
    file: "src/style-mod.js",
    why: "SC1090: constructor returning a non-instance object",
    find: "      let adopted = adoptedSet.get(doc)\n      if (adopted) return root[SET] = adopted\n      this.sheet = new win.CSSStyleSheet",
    replace: "      this.sheet = new win.CSSStyleSheet",
  },
  {
    pkg: "@codemirror/state",
    file: "dist/index.js",
    why: "SC1090: untyped JS parameters degrade the imported binding",
    find: "function findClusterBreak(str, pos, forward = true, includeExtending = true) {\n    return findClusterBreak$1(str, pos, forward, includeExtending);\n}",
    replace: "/**\n * @param {string} str\n * @param {number} pos\n * @param {boolean} forward\n * @param {boolean} includeExtending\n * @returns {number}\n */\nfunction findClusterBreak(str, pos, forward = true, includeExtending = true) {\n    return findClusterBreak$1(str, pos, forward, includeExtending);\n}",
  },
  {
    pkg: "@codemirror/state",
    file: "dist/index.js",
    why: "SC2020: Object.hasOwnProperty is not a native value",
    find: "            else if (Object.hasOwnProperty(combine, key))",
    replace: "            else if (Object.keys(combine).indexOf(key) >= 0)",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC1090/SC2004: untyped event degrades the imported keyName binding",
    find: "    let name = keyName(event);",
    replace: "    let name = keyName(/** @type {KeyboardEvent} */ (event));",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC2001: untyped Viewport/getViewport pollutes viewports type",
    find: "class Viewport {\n    constructor(from, to) {\n        this.from = from;\n        this.to = to;\n    }\n}",
    replace: "class Viewport {\n    /**\n     * @param {number} from\n     * @param {number} to\n     */\n    constructor(from, to) {\n        this.from = from;\n        this.to = to;\n    }\n}",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC2001: untyped getViewport return pollutes viewports type",
    find: "    getViewport(bias, scrollTarget) {\n        // This will divide VP.Margin",
    replace: "    /**\n     * @param {number} bias\n     * @param {*} scrollTarget\n     * @returns {Viewport}\n     */\n    getViewport(bias, scrollTarget) {\n        // This will divide VP.Margin",
  },
  {
    pkg: "@codemirror/view",
    file: "dist/index.js",
    why: "SC2001: initialize viewports so its type is Viewport[]",
    find: "class ViewState {\n    constructor(view, state) {\n        this.view = view;\n        this.state = state;",
    replace: "class ViewState {\n    constructor(view, state) {\n        this.view = view;\n        this.state = state;\n        /** @type {Viewport[]} */\n        this.viewports = [];",
  },
];

/** Apply every patch to a node_modules view; throws on drift. */
export function applyPatches(nm) {
  let applied = 0;
  for (const p of PATCHES) {
    const file = path.join(nm, p.pkg, p.file);
    if (!fs.existsSync(file)) throw new Error(`missing package file: ${file}`);
    const src = fs.readFileSync(file, "utf8");
    const count = src.split(p.find).length - 1;
    if (count !== 1) {
      throw new Error(`${p.pkg}/${p.file}: expected 1 match for [${p.why}], found ${count}`);
    }
    fs.writeFileSync(file, src.replace(p.find, p.replace));
    applied++;
  }
  return applied;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const nm = process.argv[2];
  if (!nm) {
    console.error("usage: node patch-npm.mjs <node-modules-dir>");
    process.exit(2);
  }
  console.log(`applied ${applyPatches(nm)} npm patches`);
}
