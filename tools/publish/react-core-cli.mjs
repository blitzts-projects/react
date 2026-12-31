#!/usr/bin/env node
/**
 * Generates the @blitzts/react npm package from the verified, statically
 * compilable React TS core in vendor/react-ts (191 files, 0 `any`, 0 blockers).
 *
 * Rewrites the virtual single-tree module specifiers (`shared/...`, `react/...`,
 * `scheduler/...`, `react-reconciler/...`) into sibling-relative paths and ships
 * uncompiled `.ts` sources with `"scriptc": { "source": true }`.
 *
 * Usage:
 *   node tools/publish/react-core-cli.mjs
 *   node tools/publish/react-core-cli.mjs --pack
 *   node tools/publish/react-core-cli.mjs --scope @blitzts --version 19.3.4 --publish --yes
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SRC = path.join(ROOT, "vendor/react-ts");
const OUT = path.join(ROOT, "dist/npm/react-core");
const SOURCE_PACKAGES = ["react", "shared", "scheduler", "react-reconciler"];
const EXCLUDE_RE = [
  /^react-reconciler\/src\/forks\/ReactFiberConfig\.(art|dom|fabric|markup|noop|test)\.ts$/,
  /^react\/src\/ReactServer.*\.ts$/,
  /^react\/src\/ReactCacheServer\.ts$/,
  /^react\/src\/ReactLedgers\.ts$/,
  /^react\/src\/ReactTaint\.ts$/,
  /^scheduler\/src\/forks\/Scheduler(Mock|Native|PostTask)\.ts$/,
  /^scheduler\/src\/forks\/SchedulerFeatureFlags\.www\.ts$/,
  /^shared\/forks\/ReactFeatureFlags\.readonly\.ts$/,
  /^shared\/DefaultPrepareStackTraceV8\.ts$/,
  /^shared\/forks\/DefaultPrepareStackTrace\./,
  /^shared\/ReactComponentInfoStack\.ts$/,
  /^shared\/ReactDOMFragmentRefShared\.ts$/,
  /^shared\/ReactIODescription\.ts$/,
  /^shared\/ReactSerializationErrors\.ts$/,
  /^shared\/binaryToComparableString\.ts$/,
  /^shared\/forks\/ReactFeatureFlags\.(experimental|native-fb|native-oss|test-renderer|www)/,
];
const IMPORT_RE = /(\bfrom\s*|\bimport\s*|\bimport\s*\()(["'])([^"']+)\2/g;

function parseArgs(argv) {
  const args = { scope: "@blitzts", version: "19.3.4", tag: "latest", registry: "", access: "public", publish: false, pack: false, yes: false };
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
    const full = path.join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) collectTs(full, r, out);
    else if (e.name.endsWith(".ts")) out.push(r);
  }
  return out;
}

/** Build a self-contained module exporting every Flow builtin global type/value. */
function buildGlobals() {
  const src = fs.readFileSync(path.join(SRC, "globals.d.ts"), "utf8");
  const lines = [];
  let inModule = false;
  for (const line of src.split("\n")) {
    if (/^declare module\s+["']/.test(line)) { inModule = true; continue; }
    if (inModule) {
      if (/^}/.test(line)) inModule = false;
      continue;
    }
    lines.push(line);
  }
  return [
    "/** Flow builtin globals and dynamic-value model for the official React TS port. */",
    ...lines.map((l) =>
      l.replace(/^declare\s+(const|let|var)\s+/, "export const ")
        .replace(/^export const (\w+): ([^;]+);$/, (_, name, type) =>
          `export const ${name}: ${type} = ${type === "unknown" ? "null" : "false"};`)
        .replace(/^declare namespace React/, "export declare namespace React")
        .replace(/^  type ComponentType/, "  export type ComponentType")
        .replace(/^(type|interface|class)\s+/, "export $1 ")),
  ].join("\n")
    .replace('type ViewTransitionProps = import("./react-reconciler/src/ReactFiberViewTransitions").ViewTransitionProps;',
      "export type ViewTransitionProps = Record<string, unknown>;")
    .replace(/^export type LazyComponent<T, P> = .*$/m,
      'export type LazyComponent<T, P> = import("./react/src/ReactLazy.ts").LazyComponent<T, P>;')
    .replace("export export type", "export type")
    .replaceAll("__DEV__", "DEV_FLAG")
    + "\n" +
    "\ndeclare global {\n  interface ErrorConstructor {\n    prepareStackTrace?: unknown;\n  }\n}\n" +
    "export const setImmediate: (cb: () => void) => number = (cb) => setTimeout(cb, 0) as unknown as number;\n";
}

const STUBS = `/** Static type/value stubs for React server-only and react-dom modules. */
export type Ledger<T> = { kind: unknown; entries: Array<T>; totals: unknown };
export type LedgerKind = unknown;
export type LedgerTotals<V> = unknown;
export type LedgerTotal = unknown;
export type LedgerDataObject<T> = unknown;
export const BIT_LEDGER = 1;
export const MASK_LEDGER = 1;
export const MIN_LEDGER = 1;
export const MAX_LEDGER = 1;
export const SET_LEDGER = 1;
export type ComponentStackNode = { [key: string]: unknown };
export type FizzAsyncContext = { [key: string]: unknown };
export const ReactDOM: Record<string, unknown> = {};
`;

const STUB_SPECS = new Set([
  "react-server/src/ReactFlightLedgers",
  "react-server/src/ReactFizzComponentStack",
  "react-server/src/ReactFizzServer",
  "react-dom",
]);

function rewriteImports(code, virtualRel, fileSet) {
  const dir = path.posix.dirname(virtualRel);
  return code.replace(IMPORT_RE, (match, prefix, quote, spec) => {
    let target;
    if (STUB_SPECS.has(spec)) {
      let rel = path.posix.relative(dir, "BlitztsStubs.ts");
      if (!rel.startsWith(".")) rel = "./" + rel;
      return prefix + quote + rel + quote;
    }
    if (spec.startsWith(".")) {
      const base = path.posix.normalize(path.posix.join(dir, spec));
      target = base.endsWith(".ts") ? base : base + ".ts";
    } else if (!spec.startsWith("/") && !spec.includes(":")) {
      const base = spec.endsWith(".ts") ? spec : spec + ".ts";
      target = fileSet.has(base) ? base : null;
    } else {
      return match;
    }
    if (!target || !fileSet.has(target)) return match;
    let rel = path.posix.relative(dir, target);
    if (!rel.startsWith(".")) rel = "./" + rel;
    return prefix + quote + rel + quote;
  });
}

/** Inject explicit imports for Flow global names reported by TypeScript (TS2304). */
function injectGlobalImports(dir) {
  const globalsText = fs.readFileSync(path.join(dir, "BlitztsGlobals.ts"), "utf8");
  const typeNames = new Set([...globalsText.matchAll(/^export (?:type|interface) ([\w$]+)/gm)].map((m) => m[1]));
  const valueNames = new Set([...globalsText.matchAll(/^export const ([\w$]+)/gm)].map((m) => m[1]));
  const allNames = new Set([...typeNames, ...valueNames]);
  let total = 0;
  for (let pass = 0; pass < 10; pass++) {
    const files = collectTs(dir).map((r) => path.resolve(dir, r));
    const program = ts.createProgram(files, {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      strict: true,
      allowImportingTsExtensions: true,
      noEmit: true,
      skipLibCheck: true,
    });
    const missing = new Map();
    for (const d of ts.getPreEmitDiagnostics(program)) {
      if (!d.file) continue;
      const msg = ts.flattenDiagnosticMessageText(d.messageText, " ");
      let name = null;
      if (d.code === 2304 || d.code === 2552) {
        const m = msg.match(/^Cannot find name '([\w$]+)'/);
        if (m && allNames.has(m[1])) name = m[1];
      } else if (d.code === 2503) {
        const m = msg.match(/^Cannot find namespace '([\w$]+)'/);
        if (m && globalsText.includes(`export declare namespace ${m[1]}`)) name = "*" + m[1];
      }
      if (!name) continue;
      if (!missing.has(d.file.fileName)) missing.set(d.file.fileName, new Set());
      missing.get(d.file.fileName).add(name);
    }
    if (!missing.size) break;
    let injected = 0;
    for (const [file, names] of missing) {
      const rel = path.relative(path.dirname(file), path.join(dir, "BlitztsGlobals.ts")).split(path.sep).join("/");
      const spec = rel.startsWith(".") ? rel : "./" + rel;
      const namespaces = [...names].filter((n) => n.startsWith("*")).map((n) => n.slice(1)).sort();
      const types = [...names].filter((n) => !n.startsWith("*") && typeNames.has(n)).sort();
      const values = [...names].filter((n) => !n.startsWith("*") && valueNames.has(n)).sort();
      const lines = [];
      for (const ns of namespaces) lines.push(`import type * as ${ns} from "${spec}";`);
      if (types.length) lines.push(`import type { ${types.join(", ")} } from "${spec}";`);
      if (values.length) lines.push(`import { ${values.join(", ")} } from "${spec}";`);
      if (lines.length) {
        fs.writeFileSync(file, lines.join("\n") + "\n" + fs.readFileSync(file, "utf8"));
        injected++;
      }
    }
    total += injected;
    if (!injected) break;
  }
  return total;
}

function verify(dir, pkgJson) {
  const errors = [];
  const anyRe = /:\s*any\b|<any>|as any\b|Array<any>|any\[\]/;
  const files = collectTs(dir);
  for (const rel of files) {
    const text = fs.readFileSync(path.join(dir, rel), "utf8");
    if (anyRe.test(text)) errors.push(`${rel}: contains \`any\``);
    if (text.includes("__DEV__")) errors.push(`${rel}: contains \`__DEV__\``);
    for (const m of text.matchAll(IMPORT_RE)) {
      const spec = m[3];
      if (!spec.startsWith(".")) continue;
      const base = path.resolve(path.dirname(path.join(dir, rel)), spec);
      if (!fs.existsSync(base) || !fs.statSync(base).isFile()) errors.push(`${rel}: unresolved import '${spec}'`);
    }
  }
  if (pkgJson.scriptc?.source !== true) errors.push("package.json: missing scriptc.source=true");
  return { errors, count: files.length };
}

function main() {
  const args = parseArgs(process.argv);
  const scope = args.scope ? (args.scope.startsWith("@") ? args.scope : `@${args.scope}`) : "";
  const pkgName = scope ? `${scope}/react` : "react";
  const fileSet = new Set();
  for (const pkg of SOURCE_PACKAGES) {
    for (const rel of collectTs(path.join(SRC, pkg), pkg)) {
      if (!EXCLUDE_RE.some((re) => re.test(rel))) fileSet.add(rel);
    }
  }

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const rel of fileSet) {
    let code = fs.readFileSync(path.join(SRC, rel), "utf8");
    if (rel === "shared/ReactDOMSharedInternals.ts") {
      code = code.replace('import * as ReactDOM from "react-dom";', 'import { ReactDOM } from "react-dom";');
    }
    if (rel === "react-reconciler/src/ReactFiberBeginWork.ts") {
      code = code.replace("(elementType as LazyComponent<unknown, unknown>)", "(elementType as LazyComponentType<unknown, unknown>)");
    }
    if (rel === "react/src/jsx/ReactJSXElement.ts") {
      code = code.replace("export function createElement(type: unknown, config: Record<string, unknown>, ...childrenArgs: Array<unknown>)",
        "export function createElement(type: unknown, config: Record<string, unknown> | null = null, ...childrenArgs: Array<unknown>)");
    }
    if (rel === "react-reconciler/src/ReactInternalTypes.ts") {
      // Fiber's recursive shape is static only when its reachable type graph
      // avoids generic Set<T> containers (scriptc's recursive back-edges close
      // through records/arrays/unions/Maps, not Set). OffscreenQueue/RetryQueue
      // reach Set<Wakeable> and Set<Fiber>; every consumer already narrows
      // fiber.updateQueue with an explicit cast, so widening this one field to
      // unknown keeps the runtime layout identical while closing the recursion.
      const before = "  updateQueue: UpdateQueue<unknown> | OffscreenQueue | RetryQueue | null;";
      if (!code.includes(before)) throw new Error("Fiber.updateQueue shape changed in vendor/react-ts");
      code = code.replace(before, "  updateQueue: unknown;");
    }
    const dest = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, rewriteImports(code.replaceAll("__DEV__", "DEV_FLAG"), rel, fileSet));
  }
  fs.writeFileSync(path.join(OUT, "BlitztsGlobals.ts"), rewriteImports(buildGlobals(), "BlitztsGlobals.ts", fileSet));
  fs.writeFileSync(path.join(OUT, "BlitztsStubs.ts"), STUBS);
  fs.writeFileSync(path.join(OUT, "index.ts"), [
    'import "./BlitztsGlobals.ts";',
    'export * from "./react/src/ReactClient.ts";',
    'export { default as Reconciler } from "./react-reconciler/src/ReactFiberReconciler.ts";',
    'export { configureHostConfig } from "./react-reconciler/src/ReactFiberConfig.ts";',
    'export { createPortal } from "./react-reconciler/src/ReactPortal.ts";',
  ].join("\n") + "\n");
  fs.copyFileSync(path.join(ROOT, "LICENSE"), path.join(OUT, "LICENSE"));
  fs.writeFileSync(path.join(OUT, "README.md"), `# ${pkgName}\n\nNative strict TypeScript sources of React 19 and its reconciler, statically compilable by scriptc AOT with Blitz DOM. 0 \`any\`, 0 \`.js\`, 0 \`__DEV__\`.\n\n\`\`\`bash\nnpm install ${pkgName}@${args.version}\n\`\`\`\n`);

  const pkgJson = {
    name: pkgName,
    version: args.version,
    description: "React 19 core + reconciler as native strict TypeScript sources for scriptc AOT + Blitz DOM.",
    keywords: ["react", "react-dom", "scriptc", "blitz", "typescript"],
    homepage: "https://github.com/blitzts-projects/react",
    license: "MIT",
    type: "module",
    main: "./index.ts",
    types: "./index.ts",
    scriptc: { source: true },
    exports: {
      ".": "./index.ts",
      "./react": "./react/src/ReactClient.ts",
      "./jsx-runtime": "./react/src/jsx/ReactJSXRuntime.ts",
      "./jsx-dev-runtime": "./react/src/jsx/ReactJSXDevRuntime.ts",
      "./reconciler": "./react-reconciler/src/ReactFiberReconciler.ts",
      "./host-config": "./react-reconciler/src/ReactFiberConfig.ts",
      "./package.json": "./package.json",
    },
    files: ["LICENSE", "README.md", "**/*.ts", "**/*.d.ts"],
    sideEffects: false,
    repository: { type: "git", url: "https://github.com/blitzts-projects/react.git", directory: "dist/npm/react-core" },
  };
  for (const [k, v] of Object.entries(pkgJson.exports)) {
    if (k === "./package.json") continue;
    if (!fs.existsSync(path.join(OUT, v))) delete pkgJson.exports[k];
  }
  const injected = injectGlobalImports(OUT);
  console.log(`Injected explicit global-type imports into ${injected} files.`);
  fs.writeFileSync(path.join(OUT, "package.json"), JSON.stringify(pkgJson, null, 2) + "\n");
  const { errors, count } = verify(OUT, pkgJson);
  if (errors.length) {
    console.error(`VERIFY FAILED (${errors.length}):`);
    for (const e of errors.slice(0, 20)) console.error("  - " + e);
    process.exitCode = 1;
    return;
  }
  console.log(`Generated ${pkgName}@${args.version}: ${count} native .ts files, 0 \`any\`, 0 \`__DEV__\`, all imports resolve.`);
  if (args.pack || args.publish) {
    const npmArgs = args.pack ? ["pack", "--dry-run", OUT] : ["publish", OUT, "--tag", args.tag, "--access", args.access];
    if (args.registry) npmArgs.push("--registry", args.registry);
    if (args.publish && args.yes) npmArgs.push("--yes");
    const r = spawnSync("npm", npmArgs, { stdio: "inherit" });
    if (r.status !== 0) process.exitCode = r.status || 1;
  }
}

main();
