#!/usr/bin/env node
/**
 * Publish CLI for the two native TypeScript npm packages:
 *
 *   @blitzts/react       -> React core + shared internals (./index.ts, ./jsx-runtime.ts, ...)
 *   @blitzts/react-dom   -> ReactDOM + its internal packages (./index.ts, ./client.ts, ...)
 *
 * Both packages ship UNCOMPILED strict `.ts` sources converted from the official
 * facebook/react Flow sources: no JS output, no `any`, no `__DEV__`.
 * `@blitzts/react-dom` references `@blitzts/react` via a sibling relative path
 * (`../react/...`), so there is exactly one React runtime/internals instance and
 * scriptc can statically compile the whole module graph without npm bare-specifier
 * resolution.
 *
 * Usage:
 *   node tools/publish/cli.mjs
 *   node tools/publish/cli.mjs --pack
 *   node tools/publish/cli.mjs --scope @blitzts --version 19.3.1 --publish --yes
 *   node tools/publish/cli.mjs --cleanup react-art,react-client --publish --yes
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { convertFlowToTs } from "../flow-to-ts/converter.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const UPSTREAM_COMMIT = "599f5cd";
const VERSION = "19.3.3";

const SOURCE_PACKAGES = [
  "react",
  "shared",
  "react-dom",
  "scheduler",
  "react-client",
  "react-dom-bindings",
  "react-reconciler",
  "react-server",
];
const SOURCE_SET = new Set(SOURCE_PACKAGES);

// React core and shared internals belong to @blitzts/react; everything else
// belongs to @blitzts/react-dom.
const TARGETS = [
  { name: "react", rootPkg: "react", sources: ["react", "shared"] },
  {
    name: "react-dom",
    rootPkg: "react-dom",
    sources: [
      "react-dom",
      "scheduler",
      "react-client",
      "react-dom-bindings",
      "react-reconciler",
      "react-server",
    ],
  },
];

function parseArgs(argv) {
  const args = {
    in: "vendor/facebook-react/packages",
    out: "dist/npm",
    scope: "@blitzts",
    version: VERSION,
    tag: "latest",
    registry: "",
    access: "public",
    publish: false,
    pack: false,
    yes: false,
    verify: true,
    sync: false,
    cleanup: "",
  };
  const flags = new Set(["publish", "pack", "yes", "verify", "sync"]);
  for (let i = 2; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw.startsWith("--")) continue;
    const key = raw.slice(2);
    if (flags.has(key)) args[key] = key === "verify" ? false : true;
    else if (key === "no-verify") args.verify = false;
    else if (i + 1 < argv.length) args[key] = argv[++i];
    else throw new Error(`Missing value for --${key}`);
  }
  return args;
}

function syncUpstream(inputRoot, force) {
  if (!force && fs.existsSync(path.join(inputRoot, "react/package.json"))) return;
  const tarball = `https://codeload.github.com/facebook/react/tar.gz/${UPSTREAM_COMMIT}`;
  const tmp = path.join(ROOT, ".upstream-react");
  const archive = path.join(ROOT, ".upstream-react.tar.gz");
  console.log(`Fetching upstream facebook/react@${UPSTREAM_COMMIT} ...`);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  if (spawnSync("curl", ["-fsSL", tarball, "-o", archive], { stdio: "inherit" }).status !== 0) {
    throw new Error("Failed to download facebook/react tarball");
  }
  const untar = spawnSync("tar", ["-xzf", archive, "--strip-components=1", "-C", tmp], { stdio: "inherit" });
  fs.rmSync(archive, { force: true });
  if (untar.status !== 0) throw new Error("Failed to extract facebook/react tarball");
  fs.rmSync(inputRoot, { recursive: true, force: true });
  fs.cpSync(path.join(tmp, "packages"), inputRoot, { recursive: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`Upstream packages synced to ${path.relative(ROOT, inputRoot)}`);
}

function collectJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    // Upstream `npm/` holds CJS bundle wrappers (require('./cjs/...')) used to
    // assemble the official npm tarball; they are not source and cannot compile
    // as native TS.
    if (["__tests__", "__mocks__", "__snapshots__", "node_modules", "cjs", "npm"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJsFiles(full, out);
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

const IMPORT_RE = /(\bfrom\s*|\bimport\s*|\bimport\s*\()(["'])([^"']+)\2/g;

/** Owner npm package of a virtual path like `react/src/ReactClient.ts`. */
function ownerOf(virtualRel) {
  return virtualRel === "react" || virtualRel.startsWith("react/") || virtualRel.startsWith("shared/")
    ? "react"
    : "react-dom";
}

/** Path inside the owner npm package, where its root package files sit at the package root. */
function localRel(virtualRel) {
  const parts = virtualRel.split("/");
  return parts[0] === ownerOf(virtualRel) ? parts.slice(1).join("/") : virtualRel;
}

/** Concrete disk path for a virtual source file, given the output root. */
function diskPath(virtualRel, outRoot) {
  return path.join(outRoot, ownerOf(virtualRel), localRel(virtualRel));
}

/** Resolve a specifier inside the virtual single-tree layout. */
function resolveVirtual(spec, virtualDir, fileMap) {
  let target;
  if (spec.startsWith(".")) {
    target = path.posix.normalize(path.posix.join(virtualDir, spec));
  } else {
    const head = spec.split("/")[0];
    if (!SOURCE_SET.has(head)) return null;
    target = spec;
  }
  if (target.endsWith(".js")) target = target.slice(0, -3) + ".ts";
  if (fileMap.has(target)) return target;
  if (fileMap.has(target + ".ts")) return target + ".ts";
  if (fileMap.has(target + "/index.ts")) return target + "/index.ts";
  return null;
}

/** Rewrite imports from virtual layout to concrete sibling-relative paths. */
function rewriteImports(code, virtualRel, fileMap, outRoot) {
  const virtualDir = path.posix.dirname(virtualRel);
  const fromDir = path.dirname(diskPath(virtualRel, outRoot));
  return code.replace(IMPORT_RE, (match, prefix, quote, spec) => {
    const resolved = resolveVirtual(spec, virtualDir, fileMap);
    if (!resolved) return match;
    let rel = path.relative(fromDir, path.dirname(diskPath(resolved, outRoot))).split(path.sep).join("/");
    const base = path.basename(diskPath(resolved, outRoot));
    rel = (rel === "" ? "." : rel) + "/" + base;
    if (!rel.startsWith(".")) rel = "./" + rel;
    return prefix + quote + rel + quote;
  });
}

const SHARED_INTERNALS = `/** Static internals object: avoids circular \`react\` import in scriptc. */
export interface SharedInternals {
  H: unknown; A: unknown; T: unknown; S: unknown; G: unknown; C: unknown;
  asyncContext: unknown; getCurrentStack: () => unknown;
  TaintRegistryValues: unknown; TaintRegistryPendingRequests: unknown;
  TaintRegistryObjects: unknown; TaintRegistryByteLengths: unknown;
}

const ReactSharedInternals: SharedInternals = {
  H: null, A: null, T: null, S: null, G: null, C: null,
  asyncContext: null, getCurrentStack: () => null,
  TaintRegistryValues: null, TaintRegistryPendingRequests: null,
  TaintRegistryObjects: null, TaintRegistryByteLengths: null,
};

export default ReactSharedInternals;
`;

const DOM_INTERNALS = `/** Static internals object: avoids circular \`react-dom\` import in scriptc. */
export interface ReactDOMInternals {
  d: Record<string, (...args: unknown[]) => unknown>;
  p: number;
  findDOMNode: (componentOrElement: unknown) => unknown;
}

const ReactDOMSharedInternals: ReactDOMInternals = {
  d: {}, p: 0, findDOMNode: () => null,
};

export default ReactDOMSharedInternals;
`;

function patch(fileMap, key, from, to, applied) {
  const text = fileMap.get(key);
  if (text === undefined) return;
  if (!text.includes(from)) throw new Error(`scriptc fix no longer matches: ${key}`);
  fileMap.set(key, text.replaceAll(from, to));
  if (!applied.includes(key)) applied.push(key);
}

const FLOW_GLOBALS = `/** Flow builtin and feature-flag globals referenced by facebook/react sources. */
export {};
declare global {
  type ConsoleTask = unknown;
  const __EXPERIMENTAL__: boolean;
  const __PROFILE__: boolean;
  type React$Key = string | number;
  type React$ElementType = string | ((...args: unknown[]) => unknown);
  type React$Element<C> = {
    $$typeof: symbol;
    type: C;
    key: React$Key | null;
    props: unknown;
  };
  type React$Portal = {
    $$typeof: symbol;
    children: React$Node;
    containerInfo: unknown;
    implementation: unknown;
    key: React$Key | null;
  };
  type React$Node =
    | React$Element<unknown>
    | React$Portal
    | string
    | number
    | boolean
    | bigint
    | null
    | undefined
    | Iterable<React$Node>;
  type React$RefSetter<I> = (instance: I | null) => void;
  type React$ElementConfig<C> = unknown;
  type React$ElementRef<C> = unknown;
  type EventListenerOptionsOrUseCapture = boolean | AddEventListenerOptions;
  type TimeoutID = ReturnType<typeof setTimeout>;
  type mixin$Animatable = unknown;
  type $ReadOnlyMap<K, V> = ReadonlyMap<K, V>;
  type CallSite = { getFileName(): string | null; getLineNumber(): number | null };
  namespace React {
    type Context<T> = { $$typeof: symbol; Provider: unknown; Consumer: unknown; _currentValue: T };
    type RefSetter<I> = React$RefSetter<I>;
    type ElementRef<C> = React$ElementRef<C>;
  }
}
`;

function applyScriptcFixes(fileMap) {
  const applied = [];
  const fiberConfig = "react-reconciler/src/ReactFiberConfig.ts";
  const domConfig = "react-dom-bindings/src/client/ReactFiberConfigDOM.ts";
  const consoleConfig = "react-client/src/ReactClientConsoleConfigBrowser.ts";
  if (fileMap.has(domConfig) && fileMap.has(consoleConfig)) {
    fileMap.set(
      fiberConfig,
      "// Official React bundler alias: ReactFiberConfig.dom.js resolves to the DOM\n" +
        "// host config plus the browser console config.\n" +
        "export * from '../../react-dom-bindings/src/client/ReactFiberConfigDOM.ts';\n" +
        "export * from '../../react-client/src/ReactClientConsoleConfigBrowser.ts';\n",
    );
    applied.push(fiberConfig);
  }
  if (fileMap.has("shared/ReactSharedInternals.ts")) {
    fileMap.set("shared/ReactSharedInternals.ts", SHARED_INTERNALS);
    applied.push("shared/ReactSharedInternals.ts");
  }
  if (fileMap.has("shared/ReactDOMSharedInternals.ts")) {
    fileMap.set("shared/ReactDOMSharedInternals.ts", DOM_INTERNALS);
    applied.push("shared/ReactDOMSharedInternals.ts");
  }
  // React 19 ref callbacks may return a cleanup function; the upstream Flow
  // type still says `void`, which scriptc rejects as SC1090 when its result is
  // assigned to `refCleanup`. Give the callback its actual return type and
  // guard the assignment so `void` is never read as a value.
  patch(
    fileMap,
    "react-reconciler/src/ReactInternalTypes.ts",
    "ref: null | ((handle: unknown) => void) & {",
    "ref: null | ((handle: unknown) => (() => void) | void) & {",
    applied,
  );
  patch(
    fileMap,
    "react-reconciler/src/ReactFiberCommitEffects.ts",
    "finishedWork.refCleanup = ref(instanceToUse);",
    "const cleanup = ref(instanceToUse);\n          finishedWork.refCleanup = typeof cleanup === 'function' ? cleanup : null;",
    applied,
  );
  fileMap.set("shared/BlitztsGlobals.ts", FLOW_GLOBALS);
  patch(fileMap, "react/index.ts", "export type ElementType", 'import "./shared/BlitztsGlobals.ts";\nexport type ElementType', applied);
  return applied;
}

function rewriteExportEntry(node, pkgDir) {
  if (typeof node === "string") {
    if (!node.endsWith(".js")) return node;
    const ts = node.replace(/\.js$/, ".ts");
    return fs.existsSync(path.join(pkgDir, ts.replace(/^\.\//, ""))) ? ts : null;
  }
  if (Array.isArray(node)) {
    const out = [];
    for (const item of node) {
      const next = rewriteExportEntry(item, pkgDir);
      if (next !== null) out.push(next);
    }
    return out;
  }
  if (node && typeof node === "object") {
    const out = {};
    for (const [key, item] of Object.entries(node)) {
      const next = rewriteExportEntry(item, pkgDir);
      if (next !== null) out[key] = next;
    }
    return Object.keys(out).length > 0 ? out : null;
  }
  return node;
}

function buildExports(target, inputRoot, outRoot) {
  const dir = path.join(outRoot, target.name);
  const official = JSON.parse(fs.readFileSync(path.join(inputRoot, target.rootPkg, "package.json"), "utf8"));
  const exports = rewriteExportEntry(official.exports, dir) ?? {};
  for (const pkg of target.sources) {
    if (pkg === target.rootPkg) continue;
    exports[`./${pkg}/*`] = `./${pkg}/*`;
  }
  exports["./package.json"] = "./package.json";
  return exports;
}

function collectTsFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectTsFiles(full, out);
    else if (e.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

function verifyPackage(dir, pkgJson, outRoot) {
  const errors = [];
  const anyRe = /:\s*any\b|<any>|as any\b|Array<any>|any\[\]/;
  const tsFiles = collectTsFiles(dir);
  for (const file of tsFiles) {
    const text = fs.readFileSync(file, "utf8");
    const rel = path.relative(dir, file);
    if (anyRe.test(text)) errors.push(`${rel}: contains \`any\``);
    if (text.includes("__DEV__")) errors.push(`${rel}: contains \`__DEV__\``);
    for (const m of text.matchAll(IMPORT_RE)) {
      const spec = m[3];
      if (!spec.startsWith(".")) continue;
      const base = path.resolve(path.dirname(file), spec);
      const resolved = [base, base + ".ts", path.join(base, "index.ts")].find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
      if (!resolved) errors.push(`${rel}: unresolved import '${spec}'`);
      else if (!resolved.startsWith(outRoot + path.sep)) errors.push(`${rel}: import escapes output root '${spec}'`);
    }
  }
  function checkTargets(node, label) {
    if (typeof node === "string") {
      if (node.endsWith(".ts") && !fs.existsSync(path.join(dir, node))) errors.push(`${label}: missing ${node}`);
    } else if (Array.isArray(node)) {
      for (const item of node) checkTargets(item, label);
    } else if (node && typeof node === "object") {
      for (const [k, item] of Object.entries(node)) checkTargets(item, `${label}.${k}`);
    }
  }
  checkTargets(pkgJson.exports, "exports");
  if (pkgJson.main && !fs.existsSync(path.join(dir, pkgJson.main))) errors.push(`main: missing ${pkgJson.main}`);
  if (pkgJson.scriptc?.source !== true) errors.push("package.json: missing \"scriptc\": { \"source\": true }");
  return { errors, fileCount: tsFiles.length };
}

function readmeFor(pkgName, version, isDom) {
  const usage = isDom
    ? `\`\`\`ts\nimport { createElement } from '@blitzts/react';\nimport { createRoot } from '${pkgName}/client';\n\`\`\``
    : `\`\`\`ts\nimport { createElement, useState } from '${pkgName}';\nimport { jsx } from '${pkgName}/jsx-runtime';\n\`\`\``;
  return `# ${pkgName}

Native strict TypeScript sources of ${isDom ? "React-DOM" : "React"} from
[\`facebook/react\`](https://github.com/facebook/react) (19.3.0, \`${UPSTREAM_COMMIT}\`).

Ships **uncompiled \`.ts\` sources only** — no JavaScript build output, no \`any\`,
no \`__DEV__\` branches. All entry points point directly at \`.ts\` files.
${isDom ? "\nCompanion package: `@blitzts/react` (React core + shared internals, shared as the single runtime instance).\n" : ""}
\`\`\`bash\nnpm install ${pkgName}@${version}${isDom ? ` @blitzts/react@${version}` : ""}\n\`\`\`

${usage}

Generated by \`node tools/publish/cli.mjs\`.
`;
}

function npmPublish(dir, pkgName, args) {
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  if (args.publish) {
    const viewArgs = ["view", `${pkgName}@${args.version}`, "version"];
    if (args.registry) viewArgs.push("--registry", args.registry);
    const view = spawnSync(npmCmd, viewArgs, { encoding: "utf8" });
    if (view.status === 0 && view.stdout.trim()) {
      console.log(`Skip ${pkgName}@${args.version} (already published)`);
      return true;
    }
  }
  const npmArgs = args.pack ? ["pack", "--dry-run", dir] : ["publish", dir, "--tag", args.tag];
  if (args.registry) npmArgs.push("--registry", args.registry);
  if (args.access) npmArgs.push("--access", args.access);
  if (args.publish && args.yes) npmArgs.push("--yes");
  console.log(`\n$ npm ${npmArgs.join(" ")}`);
  const result = spawnSync(npmCmd, npmArgs, { encoding: "utf8" });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  const output = (result.stdout ?? "") + (result.stderr ?? "");
  if (result.status !== 0) {
    if (args.publish && /cannot publish over the previously published versions|EPUBLISHCONFLICT/i.test(output)) {
      console.log(`Skip ${pkgName}@${args.version} (already published)`);
      return true;
    }
    console.error(`npm ${args.pack ? "pack" : "publish"} failed for ${pkgName}`);
    return false;
  }
  return true;
}

function cleanup(packages, args) {
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  for (const name of packages) {
    const full = name.startsWith("@") ? name : `${args.scope}/${name}`;
    const npmArgs = ["unpublish", full, "--force"];
    if (args.registry) npmArgs.push("--registry", args.registry);
    console.log(`\n$ npm ${npmArgs.join(" ")}`);
    const result = spawnSync(npmCmd, npmArgs, { encoding: "utf8" });
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    const output = (result.stdout ?? "") + (result.stderr ?? "");
    if (result.status !== 0) {
      if (/E404|404 Not Found|is not in this registry/i.test(output)) {
        console.log(`Skip ${full} (already absent)`);
        continue;
      }
      console.error(`unpublish failed for ${full}`);
      return false;
    }
    console.log(`Unpublished ${full}`);
  }
  return true;
}

function main() {
  const args = parseArgs(process.argv);
  const scope = args.scope ? (args.scope.startsWith("@") ? args.scope : `@${args.scope}`) : "";
  const inputRoot = path.resolve(ROOT, args.in);
  const outRoot = path.resolve(ROOT, args.out);
  syncUpstream(inputRoot, args.sync);

  if (args.cleanup) {
    const list = args.cleanup.split(",").map((s) => s.trim()).filter(Boolean);
    if (!cleanup(list, args)) {
      process.exitCode = 1;
      return;
    }
    if (list.length === 1 && list[0] === "react") return;
  }

  // 1. Build the virtual single-tree layout of converted native TS sources.
  const fileMap = new Map();
  for (const pkg of SOURCE_PACKAGES) {
    const srcDir = path.join(inputRoot, pkg);
    for (const file of collectJsFiles(srcDir)) {
      const virtualRel = path.posix.join(pkg, path.relative(srcDir, file).split(path.sep).join("/").replace(/\.js$/, ".ts"));
      fileMap.set(virtualRel, convertFlowToTs(fs.readFileSync(file, "utf8"), file));
    }
  }
  const fixes = applyScriptcFixes(fileMap);

  // 2. Materialize each npm package with sibling-relative cross-package imports.
  const license = fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8");
  const summaries = [];
  for (const target of TARGETS) {
    const pkgDir = path.join(outRoot, target.name);
    fs.rmSync(pkgDir, { recursive: true, force: true });
    fs.mkdirSync(pkgDir, { recursive: true });
    const sourceSet = new Set(target.sources);
    let count = 0;
    for (const [virtualRel, code] of fileMap) {
      if (!sourceSet.has(virtualRel.split("/")[0])) continue;
      const dest = diskPath(virtualRel, outRoot);
      const rewritten = rewriteImports(code, virtualRel, fileMap, outRoot);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, rewritten);
      count++;
    }
    const pkgName = scope ? `${scope}/${target.name}` : target.name;
    const pkgJson = {
      name: pkgName,
      version: args.version,
      description: isDom(target)
        ? "React-DOM as native strict TypeScript sources for scriptc AOT + Blitz DOM."
        : "React core as native strict TypeScript sources for scriptc AOT + Blitz DOM.",
      keywords: ["react", "react-dom", "scriptc", "blitz", "typescript"],
      homepage: "https://react.dev/",
      license: "MIT",
      type: "module",
      main: "./index.ts",
      types: "./index.ts",
      scriptc: { source: true },
      exports: buildExports(target, inputRoot, outRoot),
      files: ["LICENSE", "README.md", "**/*.ts"],
      sideEffects: false,
      repository: {
        type: "git",
        url: "https://github.com/blitzts-projects/react.git",
        directory: `dist/npm/${target.name}`,
      },
    };
    if (isDom(target)) {
      const coreName = scope ? `${scope}/react` : "react";
      pkgJson.dependencies = { [coreName]: `^${args.version}` };
    }
    fs.writeFileSync(path.join(pkgDir, "package.json"), JSON.stringify(pkgJson, null, 2) + "\n");
    fs.writeFileSync(path.join(pkgDir, "LICENSE"), license);
    fs.writeFileSync(path.join(pkgDir, "README.md"), readmeFor(pkgName, args.version, isDom(target)));
    summaries.push({ pkgDir, pkgName, count, pkgJson });
    console.log(`Generated ${pkgName}@${args.version}: ${count} native .ts files, ${Object.keys(pkgJson.exports).length} exports`);
  }
  if (fixes.length) console.log(`Applied ${fixes.length} scriptc static fixes: ${fixes.join(", ")}`);

  if (args.verify) {
    let failed = false;
    for (const { pkgDir, pkgJson } of summaries) {
      const { errors, fileCount } = verifyPackage(pkgDir, pkgJson, outRoot);
      if (errors.length) {
        failed = true;
        console.error(`VERIFY FAILED for ${pkgJson.name} (${errors.length} errors):`);
        for (const err of errors.slice(0, 20)) console.error(`  - ${err}`);
      } else {
        console.log(`Verify OK ${pkgJson.name}: ${fileCount} .ts files, 0 .js, 0 \`any\`, 0 \`__DEV__\`, all imports/exports resolve.`);
      }
    }
    if (failed) {
      process.exitCode = 1;
      return;
    }
  }

  if (!args.publish && !args.pack) {
    console.log(`\nNext: node tools/publish/cli.mjs --pack   |   --scope ${scope} --access public --publish --yes`);
    return;
  }
  for (const { pkgDir, pkgName } of summaries) {
    if (!npmPublish(pkgDir, pkgName, args)) process.exitCode = 1;
  }
}

function isDom(target) {
  return target.name === "react-dom";
}

main();
