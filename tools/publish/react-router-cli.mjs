#!/usr/bin/env node
/**
 * Generates the @blitzts/react-router npm package from the trimmed, statically
 * tightened react-router@8.5.5 SPA client sources in `vendor/react-router-ts`.
 *
 * No Flow→TS conversion is needed (upstream is already TypeScript). The CLI
 * applies deterministic static patches so the source compiles under scriptc:
 *   - `react` namespace → local `react.ts` adapter over `@blitzts/react`
 *   - framework/SSR imports → local `shims.ts` / `router-shim.ts` / `navigation.ts`
 *   - DOM global type names → local `dom-types.ts` type-only imports
 *   - every `any` type keyword → `unknown` (AST-driven, comments untouched)
 *
 * Usage:
 *   node tools/publish/react-router-cli.mjs
 *   node tools/publish/react-router-cli.mjs --pack
 *   node tools/publish/react-router-cli.mjs --scope @blitzts --version 0.1.0 --publish --yes
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SRC = path.join(ROOT, "vendor/react-router-ts");
const OUT = path.join(ROOT, "dist/npm/react-router");
// DOM type names (HTMLAnchorElement, MouseEvent, Element, ...) come from the
// TypeScript standard DOM lib; no local DOM type shim is needed.

/** Files referencing bare `window` / `document` or the `Window` type. */
const BLITZ_DOM_FILES = [
  "lib/dom/lib.tsx",
  "lib/hooks.tsx",
  "lib/router/history.ts",
  "lib/router/utils.ts",
];

/** Static tightening patches applied to the generated sources (never to vendor). */
const PATCHES = [
  {
    file: "lib/router/history.ts",
    from: "export function invariant(value: unknown, message?: string) {",
    to: "export function invariant(value: unknown, message?: string): asserts value {",
  },
  // Classic JSX passes children as a separate createElement argument, so
  // component prop declarations must not require `children` in the props object.
  {
    optional: true,
    from: "  children: React.ReactNode | AwaitResolveRenderFunction;",
    to: "  children?: React.ReactNode | AwaitResolveRenderFunction;",
  },
  {
    optional: true,
    from: "  children: React.ReactNode;",
    to: "  children?: React.ReactNode;",
  },
  {
    file: "lib/components.tsx",
    from: "element.type.name",
    to: "(element.type as { name?: string }).name",
  },
  {
    file: "lib/hooks.tsx",
    from: "return (routeMatch?.params ?? {}) as unknown;",
    to: "return (routeMatch?.params ?? {}) as Readonly<[ParamsOrKey] extends [string] ? Params<ParamsOrKey> : Partial<ParamsOrKey>>;",
  },
  {
    file: "lib/hooks.tsx",
    from: "new WeakMap<unknown, Promise<void>>();",
    to: "new WeakMap<object, Promise<void>>();",
  },
  {
    file: "lib/hooks.tsx",
    from: "window.__reactRouterDataRouter!.navigate(parsed.to, {",
    to: "(window as unknown as { __reactRouterDataRouter?: { navigate: (to: unknown, opts?: Record<string, unknown>) => void } }).__reactRouterDataRouter!.navigate(parsed.to, {",
  },
  {
    file: "lib/hooks.tsx",
    from: "  children?: React.ReactNode;\n  error: unknown;\n}) {\n  let { basename, navigator } = React.useContext(NavigationContext);",
    to: "  children?: React.ReactNode;\n  error: unknown;\n}): JSX.Element | null {\n  let { basename, navigator } = React.useContext(NavigationContext);",
  },
  {
    file: "lib/hooks.tsx",
    from: "  return children;\n}\n\ninterface RenderedRouteProps",
    to: "  return children as JSX.Element | null;\n}\n\ninterface RenderedRouteProps",
  },
  {
    file: "lib/router/utils.ts",
    from: "  params: GeneratePathParams<Path> = {} as unknown,",
    to: "  params: GeneratePathParams<Path> = {} as GeneratePathParams<Path>,",
  },
  {
    file: "lib/dom/lib.tsx",
    from: "  children?: React.ReactNode | ((props: NavLinkRenderProps) => React.ReactNode);",
    to: "  \"aria-current\"?: string | boolean;\n  children?: React.ReactNode | ((props: NavLinkRenderProps) => React.ReactNode);",
  },
  {
    file: "lib/hooks.tsx",
    from: "dataRouterOpts.manifest[m.route.id]",
    to: "dataRouterOpts.manifest[m.route.id!]",
  },
  {
    file: "lib/router/utils.ts",
    from: "    error != null &&\n    typeof error.status === \"number\" &&",
    to: "    error != null &&\n    typeof error === \"object\" &&\n    \"status\" in error &&\n    \"statusText\" in error &&\n    \"internal\" in error &&\n    \"data\" in error &&\n    typeof error.status === \"number\" &&",
  },
  // BlitzHistory.state is typed `unknown`; upstream assumes the browser's
  // structured HistoryState object. Provide one typed accessor instead of
  // loosening the public @blitzts/dom API.
  {
    file: "lib/router/history.ts",
    from: "const PopStateEventType = \"popstate\";",
    to: "function getHistoryStateObject(history: BlitzWindow[\"history\"]): HistoryState | null {\n  return (history.state as HistoryState | null | undefined) ?? null;\n}\n\nconst PopStateEventType = \"popstate\";",
  },
  {
    file: "lib/router/history.ts",
    from: "(globalHistory.state && globalHistory.state.key) || \"default\"",
    to: "getHistoryStateObject(globalHistory)?.key || \"default\"",
  },
  {
    file: "lib/router/history.ts",
    from: "globalHistory.state",
    to: "getHistoryStateObject(globalHistory)",
  },
  {
    file: "lib/router/history.ts",
    from: "    let state = getHistoryStateObject(globalHistory) || { idx: null };\n    return state.idx;",
    to: "    let state = getHistoryStateObject(globalHistory) || { idx: null };\n    return state.idx!;",
  },
  // Keep the standard React Router `BeforeUnloadEvent` callback signature while
  // bridging to BlitzWindow's lighter BlitzEvent dispatch.
  {
    file: "lib/dom/lib.tsx",
    from: "window.addEventListener(\"beforeunload\", callback, opts);",
    to: "window.addEventListener(\"beforeunload\", callback as unknown as (event: BlitzEvent) => void, opts);",
  },
  {
    file: "lib/dom/lib.tsx",
    from: "window.removeEventListener(\"beforeunload\", callback, opts);",
    to: "window.removeEventListener(\"beforeunload\", callback as unknown as (event: BlitzEvent) => void, opts);",
  },
  // `@blitzts/dom` assigns `window` in init(), so a top-level `isBrowser` const
  // would freeze to false before the engine exists. Make the check dynamic.
  {
    file: "lib/router/utils.ts",
    from: "export const isBrowser =\n  typeof window !== \"undefined\" &&\n  typeof window.document !== \"undefined\" &&\n  typeof window.document.createElement !== \"undefined\";",
    to: "export function isBrowser(): boolean {\n  return typeof window !== \"undefined\" &&\n    typeof window.document !== \"undefined\" &&\n    typeof window.document.createElement !== \"undefined\";\n}",
  },
  {
    file: "lib/router/utils.ts",
    from: "  if (isBrowser) {",
    to: "  if (isBrowser()) {",
  },
  {
    file: "lib/hooks.tsx",
    from: "      if (isBrowser) {",
    to: "      if (isBrowser()) {",
  },
];

function parseArgs(argv) {
  const args = { scope: "@blitzts", version: "0.1.0", tag: "latest", registry: "", access: "public", publish: false, pack: false, yes: false };
  const flags = new Set(["publish", "pack", "yes"]);
  for (let i = 2; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw.startsWith("--")) continue;
    const key = raw.slice(2);
    if (flags.has(key)) args[key] = true;
    else if (i + 1 < argv.length) args[key] = argv[++i];
    else throw new Error(`Missing value for --${key}`);
  }
  return args;
}

function collectTs(dir, rel = "", out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) collectTs(path.join(dir, e.name), r, out);
    else if (e.name.endsWith(".ts") || e.name.endsWith(".tsx")) out.push(r);
  }
  return out;
}

function relTo(fromFile, targetFile) {
  let rel = path.posix.relative(path.posix.dirname(fromFile), targetFile);
  if (!rel.startsWith(".")) rel = "./" + rel;
  return rel;
}

/** Map DOM `Window` type references to Blitz's window type. */
function rewriteWindowTypes(text, file) {
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const ranges = [];
  function visit(n) {
    if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName) && n.typeName.text === "Window") {
      ranges.push([n.typeName.getStart(ast), n.typeName.getEnd()]);
    }
    ts.forEachChild(n, visit);
  }
  visit(ast);
  let out = text;
  for (const [start, end] of ranges.reverse()) out = out.slice(0, start) + "BlitzWindow" + out.slice(end);
  return out;
}

/** Detect bare Web constructor references that scriptc cannot resolve globally. */
function neededWebShims(text, file) {
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const names = new Set();
  const candidates = new Set(["URL", "URLSearchParams", "Headers", "Response"]);
  function visit(n) {
    if (ts.isIdentifier(n) && candidates.has(n.text)) {
      const p = n.parent;
      const isPropertyName =
        (p && ts.isPropertyAccessExpression(p) && p.name === n) ||
        (p && ts.isPropertyAssignment(p) && p.name === n) ||
        (p && ts.isMethodDeclaration(p) && p.name === n) ||
        (p && ts.isImportSpecifier(p) && p.name === n);
      if (!isPropertyName) names.add(n.text);
    }
    ts.forEachChild(n, visit);
  }
  visit(ast);
  return [...names];
}

/** Replace every `any` type keyword with `unknown` without touching comments/strings. */
function tightenAny(text, file) {
  const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const ranges = [];
  function visit(n) {
    if (n.kind === ts.SyntaxKind.AnyKeyword) ranges.push([n.getStart(ast), n.getEnd()]);
    ts.forEachChild(n, visit);
  }
  visit(ast);
  let out = text;
  for (const [start, end] of ranges.reverse()) {
    out = out.slice(0, start) + "unknown" + out.slice(end);
  }
  return out;
}

function prependImport(text, line) {
  if (text.startsWith("// ")) {
    const nl = text.indexOf("\n");
    if (nl >= 0) return text.slice(0, nl + 1) + line + "\n" + text.slice(nl + 1);
  }
  return line + "\n" + text;
}

function patchSource(text, file, errors) {
  const reactPath = relTo(file, "react.ts");
  const shimsPath = relTo(file, "shims.ts");
  const routerShim = relTo(file, "lib/router/router-shim.ts");
  const navigation = relTo(file, "lib/router/navigation.ts");

  // Rewrite imports (matches the exact trimmed import lines first).
  text = text.replace(/from "react"/g, `from "${reactPath}"`);
  text = text.replace(/from "\.\/ssr\/components"/g, `from "${shimsPath}"`);
  text = text.replace(/from "\.\/router\/router"/g, `from "${routerShim}"`);
  text = text.replace(/from "\.\.\/router\/router"/g, `from "${routerShim}"`);
  text = text.replace(/from "\.\/router\/navigation"/g, `from "${navigation}"`);
  text = text.replace(/from "\.\.\/router\/navigation"/g, `from "${navigation}"`);
  text = text.replace(/from "\.\/navigation"/g, `from "${navigation}"`);
  text = text.replace(/from "\.\/server-runtime\/urls"/g, `from "${shimsPath}"`);

  // Classic JSX (`jsx: "react"`, `jsxFactory: "createElement"`) requires the
  // factory/fragment bindings in scope for every .tsx module.
  if (file.endsWith(".tsx")) {
    const line = `import { createElement, Fragment } from "${reactPath}";`;
    if (!text.includes(line)) text = prependImport(text, line);
  }

  // Production semantics: no `__DEV__` branches.
  text = text.replace(/^declare const __DEV__: boolean;\n/m, "");
  text = text.replace(/export const ENABLE_DEV_WARNINGS = __DEV__;/g, "export const ENABLE_DEV_WARNINGS = false;");

  // Native TS sources require explicit .ts/.tsx extensions on relative imports.
  text = text.replace(/(from\s+")(\.[^"]+)(")/g, (match, pre, spec, post) => {
    if (/\.(ts|tsx|json)$/.test(spec)) return match;
    const resolved = path.resolve(path.dirname(path.join(SRC, file)), spec);
    if (fs.existsSync(resolved + ".ts")) return pre + spec + ".ts" + post;
    if (fs.existsSync(resolved + ".tsx")) return pre + spec + ".tsx" + post;
    return match;
  });

  text = tightenAny(text, file);
  if (BLITZ_DOM_FILES.includes(file)) {
    const line = `import { window, document } from "@blitzts/dom";\nimport type { BlitzWindow, BlitzEvent } from "@blitzts/dom";`;
    text = prependImport(text, line);
    text = rewriteWindowTypes(text, file);
  }
  for (const patch of PATCHES) {
    if (patch.file && patch.file !== file) continue;
    if (!text.includes(patch.from)) {
      if (!patch.optional) errors.push(`${file}: patch target not found: ${patch.from.slice(0, 60)}`);
      continue;
    }
    text = text.replaceAll(patch.from, patch.to);
  }
  if (file !== "web-url.ts") {
    const shims = neededWebShims(text, file);
    if (shims.length > 0) {
      const line = `import { ${shims.join(", ")} } from "${relTo(file, "web-url.ts")}";`;
      text = prependImport(text, line);
    }
  }
  return text;
}

function main() {
  const args = parseArgs(process.argv);
  const scope = args.scope ? (args.scope.startsWith("@") ? args.scope : `@${args.scope}`) : "";
  const pkgName = scope ? `${scope}/react-router` : "react-router";
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  const files = collectTs(SRC);
  const errors = [];
  for (const rel of files) {
    const text = fs.readFileSync(path.join(SRC, rel), "utf8");
    const dest = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, patchSource(text, rel, errors));
  }
  fs.copyFileSync(path.join(ROOT, "LICENSE"), path.join(OUT, "LICENSE"));

  const pkgJson = {
    name: pkgName,
    version: args.version,
    description: "SPA client routing for React 19 + scriptc AOT + Blitz DOM (uncompiled TypeScript)",
    keywords: ["react", "react-router", "routing", "scriptc", "blitz", "typescript"],
    homepage: "https://github.com/blitzts-projects/react",
    license: "MIT",
    type: "module",
    main: "./index.ts",
    types: "./index.ts",
    scriptc: { source: true },
    exports: {
      ".": "./index.ts",
      "./package.json": "./package.json",
    },
    files: ["LICENSE", "README.md", "**/*.ts", "**/*.tsx"],
    sideEffects: false,
    dependencies: { "@blitzts/dom": "^0.1.2", "@blitzts/react": "^19.3.10" },
    repository: {
      type: "git",
      url: "https://github.com/blitzts-projects/react.git",
      directory: "dist/npm/react-router",
    },
  };
  fs.writeFileSync(path.join(OUT, "package.json"), JSON.stringify(pkgJson, null, 2) + "\n");
  fs.writeFileSync(path.join(OUT, "README.md"), `# ${pkgName}\n\nDeclarative SPA routing trimmed from \`react-router@8.5.5\` TypeScript sources for scriptc AOT + Blitz DOM. Ships uncompiled \`.ts\`/\`.tsx\` sources only, 0 \`any\`, 0 \`__DEV__\`.\n\n\`\`\`bash\nnpm install ${pkgName}@${args.version} @blitzts/react@^19.3.10 @blitzts/dom@^0.1.2\n\`\`\`\n`);

  const anyRe = /:\s*any\b|<any>|as any\b|Array<any>|any\[\]/;
  for (const rel of files) {
    const text = fs.readFileSync(path.join(OUT, rel), "utf8");
    if (anyRe.test(text)) errors.push(`${rel}: contains \`any\``);
    if (text.includes("__DEV__")) errors.push(`${rel}: contains \`__DEV__\``);
    const ast = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    function checkImports(node) {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        const spec = node.moduleSpecifier.text;
        if (spec.startsWith(".") && !fs.existsSync(path.resolve(path.dirname(path.join(OUT, rel)), spec))) {
          errors.push(`${rel}: unresolved import '${spec}'`);
        }
      }
      ts.forEachChild(node, checkImports);
    }
    checkImports(ast);
  }
  if (errors.length) {
    console.error(`VERIFY FAILED (${errors.length} errors):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Generated ${pkgName}@${args.version}: ${files.length} native TS sources, 0 \`any\`, 0 \`__DEV__\`, all imports resolve.`);

  if (args.pack || args.publish) {
    const npmArgs = args.pack ? ["pack", "--dry-run", OUT] : ["publish", OUT, "--tag", args.tag, "--access", args.access];
    if (args.registry) npmArgs.push("--registry", args.registry);
    if (args.publish && args.yes) npmArgs.push("--yes");
    const result = spawnSync("npm", npmArgs, { encoding: "utf8" });
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    if (result.status !== 0) process.exitCode = 1;
  }
}

main();
