/**
 * Post-pass rewrites that make unmodified Vite React TSX sources acceptable to
 * scriptc's classic JSX lowering and strict type world.
 *
 * All edits are surgical source-range replacements so the rest of the file
 * (formatting, directives, comments) stays byte-identical.
 *
 *  1. `import React from "react"` -> `import * as React from "@blitzts/react"`
 *     (our package is ESM-only and has no default export; namespace import keeps
 *     `React.createContext`, `React.FC`, `React.FormEvent`, ... working).
 *  2. `<Context.Provider>` and `<StrictMode>` / `<Fragment>`-style built-in
 *     symbol components -> `createElement(...)` calls. React's runtime sets
 *     `context.Provider = context`, and built-in modes are symbol element types
 *     that scriptc's JSX tag check rejects; `createElement` accepts `unknown`
 *     as its type. With `jsx: "react-jsx"` the automatic runtime handles `key`
 *     and `children` natively, so those JSX nodes stay untouched.
 */
import { API } from "typescript/sync";
import { ScriptKind } from "typescript/ast";
import { visitEachChild } from "typescript/ast/visitor";
import * as is from "typescript/ast/is";

const api = new API();
const REACT_PACKAGES = new Set(["@blitzts/react", "@blitzts/react-dom"]);
const SYMBOL_COMPONENTS = new Set([
  "StrictMode", "Fragment", "Suspense", "Profiler", "Activity",
  "SuspenseList", "Offscreen", "Scope",
]);

function isReactPackage(spec) {
  return REACT_PACKAGES.has(spec) || spec.startsWith("@blitzts/react/") || spec.startsWith("@blitzts/react-dom/");
}

function parse(code, fileName) {
  return api.createSourceFile(fileName, code, {
    scriptKind: fileName.endsWith(".tsx") ? ScriptKind.TSX : ScriptKind.TS,
  }).sourceFile;
}

function applyEdits(code, edits) {
  let out = code;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return out;
}

/** Rewrite default imports from @blitzts/react(-dom) into namespace imports. */
export function normalizeDefaultImports(code, fileName = "file.tsx") {
  if (!code.includes("@blitzts/react")) return code;
  const sf = parse(code, fileName);
  const edits = [];
  function visit(node) {
    if (is.isImportDeclaration(node) && node.importClause?.name) {
      const spec = node.moduleSpecifier.text;
      if (isReactPackage(spec)) {
        const defaultName = node.importClause.name.text;
        const specText = node.moduleSpecifier.getText(sf);
        const named = node.importClause.namedBindings;
        const lines = [`import * as ${defaultName} from ${specText};`];
        if (named && is.isNamedImports(named)) {
          lines.push(`import { ${named.elements.map((e) => e.getText(sf)).join(", ")} } from ${specText};`);
        } else if (named) {
          lines.push(`import ${named.getText(sf)} from ${specText};`);
        }
        edits.push({ start: node.getStart(sf), end: node.getEnd(), text: lines.join("\n") });
      }
    }
    return visitEachChild(node, visit, undefined);
  }
  visit(sf);
  return applyEdits(code, edits);
}

function jsxAttributeToProperty(attr, sf) {
  if (is.isJsxSpreadAttribute(attr)) return "..." + attr.expression.getText(sf);
  const name = attr.name.text;
  const init = attr.initializer;
  let value;
  if (init === undefined) value = "true";
  else if (is.isJsxExpression(init)) value = init.expression ? init.expression.getText(sf) : "undefined";
  else value = init.getText(sf);
  return `${JSON.stringify(name)}: ${value}`;
}

function jsxChildrenToArgs(children, sf) {
  const args = [];
  for (const child of children) {
    if (is.isJsxText(child)) {
      const text = child.getText(sf).replace(/\s+/g, " ");
      if (text.trim() === "") continue;
      args.push(JSON.stringify(text));
    } else if (is.isJsxExpression(child)) {
      if (child.expression) args.push(child.expression.getText(sf));
    } else {
      args.push(child.getText(sf));
    }
  }
  return args;
}

function needsCreateElementLowering(node, opening, sf) {
  const tag = opening.tagName;
  // scriptc's JSX tag check treats `key` as a regular prop rather than
  // extracting it, so a component's own props type rejects it. Lowering to
  // createElement preserves `element.key` via config.key extraction.
  if (opening.attributes.properties.some((a) => is.isJsxAttribute(a) && a.name.text === "key")) return true;
  if (is.isPropertyAccessExpression(tag)) {
    return tag.name.text === "Provider" || SYMBOL_COMPONENTS.has(tag.name.text);
  }
  return is.isIdentifier(tag) && SYMBOL_COMPONENTS.has(tag.text);
}

function lowerOne(text, fileName) {
  const sf = parse(text, fileName);
  let target = null;
  function visit(node) {
    if (target) return node;
    if (is.isJsxElement(node) || is.isJsxSelfClosingElement(node)) {
      const opening = is.isJsxElement(node) ? node.openingElement : node;
      if (needsCreateElementLowering(node, opening, sf)) {
        target = { node, opening };
        return node;
      }
    }
    return visitEachChild(node, visit, undefined);
  }
  visit(sf);
  if (!target) return null;

  const { node, opening } = target;
  const tag = opening.tagName;
  const base = is.isPropertyAccessExpression(tag) && tag.name.text === "Provider"
    ? tag.expression.getText(sf)
    : is.isIdentifier(tag) && /^[a-z]/.test(tag.text)
      ? JSON.stringify(tag.text)
      : tag.getText(sf);
  const props = opening.attributes.properties.map((a) => jsxAttributeToProperty(a, sf));
  const args = [base, props.length ? `{ ${props.join(", ")} }` : "null"];
  if (is.isJsxElement(node)) args.push(...jsxChildrenToArgs(node.children, sf));
  const replacement = `createElement(${args.join(", ")})`;
  const start = node.getStart(sf);
  const end = node.getEnd();
  return text.slice(0, start) + replacement + text.slice(end);
}

/**
 * React event handlers often use `fn.bind(null, arg)`; scriptc cannot lower the
 * resulting variadic function value. A direct arrow preserves the bound call
 * (DOM event arguments are ignored by such handlers).
 */
function lowerEventBinds(code, fileName) {
  const sf = parse(code, fileName);
  const edits = [];
  function visit(node) {
    if (is.isJsxAttribute(node) && node.initializer && is.isJsxExpression(node.initializer)) {
      const expr = node.initializer.expression;
      if (expr && is.isCallExpression(expr) && is.isPropertyAccessExpression(expr.expression)
        && expr.expression.name.text === "bind"
        && expr.arguments.length >= 2
        && (expr.arguments[0].getText(sf) === "null" || expr.arguments[0].getText(sf) === "undefined")) {
        const fn = expr.expression.expression.getText(sf);
        const args = expr.arguments.slice(1).map((a) => a.getText(sf)).join(", ");
        edits.push({ start: expr.getStart(sf), end: expr.getEnd(), text: `() => ${fn}(${args})` });
      }
    }
    return visitEachChild(node, visit, undefined);
  }
  visit(sf);
  return applyEdits(code, edits);
}

/** Lower JSX constructs that scriptc's classic JSX type check rejects. */
export function lowerJsxForScriptc(code, fileName = "file.tsx") {
  if (!fileName.endsWith(".tsx") || !code.includes("<")) return code;
  let out = lowerEventBinds(code, fileName);
  // Replace outermost targets first; nested targets are handled on subsequent
  // passes so their source ranges never overlap.
  for (let round = 0; round < 64; round++) {
    const next = lowerOne(out, fileName);
    if (next === null) break;
    out = next;
  }
  return out;
}
