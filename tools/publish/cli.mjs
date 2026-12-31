#!/usr/bin/env node
/**
 * Publish CLI for facebook/react packages as native strict TypeScript.
 *
 * Converts every package under `vendor/facebook-react/packages/*` from Flow to
 * native `.ts` (no JS compilation, no build step), rewrites package.json
 * exports/main/types to point directly at `.ts` sources, verifies strictness,
 * and publishes each package directory to npm in dependency order.
 *
 * Usage:
 *   node tools/publish/cli.mjs                         # generate + verify, no publish
 *   node tools/publish/cli.mjs --pack                  # preview npm tarballs
 *   node tools/publish/cli.mjs --scope @blitzts --publish --yes
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { convertFlowToTs } from "../flow-to-ts/converter.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const UPSTREAM_COMMIT = "599f5cd";
const UPSTREAM_VERSION = "19.3.0";

function parseArgs(argv) {
  const defaults = {
    in: "vendor/facebook-react/packages",
    out: "dist/npm",
    packages: "",
    scope: "",
    version: "",
    tag: "latest",
    registry: "",
    access: "",
    publish: false,
    pack: false,
    yes: false,
    verify: true,
    sync: false,
  };
  const args = { ...defaults };
  const flags = new Set(["publish", "pack", "yes", "verify", "sync"]);
  for (let i = 2; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw.startsWith("--")) continue;
    const key = raw.slice(2);
    if (flags.has(key)) {
      args[key] = key === "verify" ? false : true;
    } else if (key === "no-verify") {
      args.verify = false;
    } else if (i + 1 < argv.length) {
      args[key] = argv[++i];
    } else {
      throw new Error(`Missing value for --${key}`);
    }
  }
  return args;
}

/**
 * Fetch the pinned facebook/react commit as a tarball when the upstream source
 * is not checked into git (vendor/facebook-react is gitignored).
 */
function syncUpstream(inputRoot, force) {
  if (!force && fs.existsSync(path.join(inputRoot, "react/package.json"))) return;
  const tarball = `https://codeload.github.com/facebook/react/tar.gz/${UPSTREAM_COMMIT}`;
  const tmp = path.join(ROOT, ".upstream-react");
  const archive = path.join(ROOT, ".upstream-react.tar.gz");
  console.log(`Fetching upstream facebook/react@${UPSTREAM_COMMIT} ...`);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const dl = spawnSync("curl", ["-fsSL", tarball, "-o", archive], { stdio: "inherit" });
  if (dl.status !== 0) throw new Error("Failed to download facebook/react tarball");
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
    if (
      entry.name === "__tests__" ||
      entry.name === "__mocks__" ||
      entry.name === "__snapshots__" ||
      entry.name === "node_modules" ||
      entry.name === "cjs"
    ) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJsFiles(full, out);
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

const IMPORT_RE = /(\bfrom\s*|\bimport\s*|\bimport\s*\()(["'])([^"']+)\2/g;

function rewriteImports(code, fileDir, scope, internalNames) {
  return code.replace(IMPORT_RE, (match, prefix, quote, spec) => {
    if (spec.startsWith(".")) {
      let next = spec;
      if (next.endsWith(".js")) {
        next = next.slice(0, -3) + ".ts";
      } else if (!next.endsWith(".ts") && !next.endsWith(".json")) {
        const base = path.resolve(fileDir, next);
        if (fs.existsSync(base + ".ts")) next = next + ".ts";
        else if (fs.existsSync(path.join(base, "index.ts"))) next = next + "/index.ts";
      }
      return prefix + quote + next + quote;
    }
    if (scope) {
      const first = spec.split("/")[0];
      if (internalNames.has(first)) return prefix + quote + scope + "/" + spec + quote;
    }
    return match;
  });
}

function rewriteDeps(deps, scope, version, internalNames) {
  if (!deps) return deps;
  const out = {};
  for (const [name, range] of Object.entries(deps)) {
    const isInternal = internalNames.has(name);
    out[isInternal && scope ? `${scope}/${name}` : name] = version && isInternal ? `^${version}` : range;
  }
  return out;
}

function toTsSpecifier(spec, files) {
  if (typeof spec !== "string") return spec;
  if (!spec.endsWith(".js")) return spec;
  const ts = spec.replace(/\.js$/, ".ts");
  return files.has(ts.replace(/^\.\//, "")) ? ts : null;
}

function rewriteExports(value, files) {
  if (typeof value === "string") return toTsSpecifier(value, files);
  if (Array.isArray(value)) {
    const out = [];
    for (const item of value) {
      const next = rewriteExports(item, files);
      if (next !== null) out.push(next);
    }
    return out;
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      const next = rewriteExports(entry, files);
      if (next !== null) out[key] = next;
    }
    return Object.keys(out).length > 0 ? out : null;
  }
  return value;
}

function topoSort(pkgs) {
  const byName = new Map(pkgs.map((p) => [p.name, p]));
  const order = [];
  const visiting = new Set();
  function visit(name) {
    if (!byName.has(name) || order.includes(name) || visiting.has(name)) return;
    visiting.add(name);
    const pkg = byName.get(name);
    const deps = { ...pkg.dependencies, ...pkg.peerDependencies };
    for (const dep of Object.keys(deps)) {
      if (byName.has(dep)) visit(dep);
    }
    visiting.delete(name);
    order.push(pkg);
  }
  for (const pkg of pkgs) visit(pkg.name);
  return order;
}

const SHARED_INTERNALS = `/** Static internals object: avoids circular \`react\` import in scriptc. */
export interface SharedInternals {
  H: unknown;
  A: unknown;
  T: unknown;
  S: unknown;
  G: unknown;
  C: unknown;
  asyncContext: unknown;
  getCurrentStack: () => unknown;
  TaintRegistryValues: unknown;
  TaintRegistryPendingRequests: unknown;
  TaintRegistryObjects: unknown;
  TaintRegistryByteLengths: unknown;
}

const ReactSharedInternals: SharedInternals = {
  H: null,
  A: null,
  T: null,
  S: null,
  G: null,
  C: null,
  asyncContext: null,
  getCurrentStack: () => null,
  TaintRegistryValues: null,
  TaintRegistryPendingRequests: null,
  TaintRegistryObjects: null,
  TaintRegistryByteLengths: null,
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
  d: {},
  p: 0,
  findDOMNode: () => null,
};

export default ReactDOMSharedInternals;
`;

function applyScriptcFixes(outRoot) {
  const applied = [];
  const fiberConfig = path.join(outRoot, "react-reconciler/src/ReactFiberConfig.ts");
  const domConfig = path.join(outRoot, "react-dom-bindings/src/client/ReactFiberConfigDOM.ts");
  const consoleConfig = path.join(outRoot, "react-client/src/ReactClientConsoleConfigBrowser.ts");
  if (fs.existsSync(domConfig) && fs.existsSync(consoleConfig)) {
    fs.mkdirSync(path.dirname(fiberConfig), { recursive: true });
    fs.writeFileSync(
      fiberConfig,
      "// Official React bundler alias: ReactFiberConfig.dom.js resolves to the DOM\n" +
        "// host config plus the browser console config.\n" +
        "export * from '../../react-dom-bindings/src/client/ReactFiberConfigDOM.ts';\n" +
        "export * from '../../react-client/src/ReactClientConsoleConfigBrowser.ts';\n",
    );
    applied.push("react-reconciler/src/ReactFiberConfig.ts (bundler alias)");
  }
  const sharedInternals = path.join(outRoot, "shared/ReactSharedInternals.ts");
  if (fs.existsSync(sharedInternals)) {
    fs.writeFileSync(sharedInternals, SHARED_INTERNALS);
    applied.push("shared/ReactSharedInternals.ts (static internals)");
  }
  const domInternals = path.join(outRoot, "shared/ReactDOMSharedInternals.ts");
  if (fs.existsSync(domInternals)) {
    fs.writeFileSync(domInternals, DOM_INTERNALS);
    applied.push("shared/ReactDOMSharedInternals.ts (static internals)");
  }
  return applied;
}

function verifyPackage(dir, pkgJson) {
  const errors = [];
  function findJs(d, out = []) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) findJs(full, out);
      else if (e.name.endsWith(".js")) out.push(path.relative(dir, full));
    }
    return out;
  }
  const jsFiles = findJs(dir);
  if (jsFiles.length > 0) errors.push(`emitted ${jsFiles.length} .js files (native TS only)`);

  const anyRe = /:\s*any\b|<any>|as any\b|Array<any>|any\[\]/;
  for (const tsFile of collectTsFiles(dir)) {
    const text = fs.readFileSync(tsFile, "utf8");
    const rel = path.relative(dir, tsFile);
    if (anyRe.test(text)) errors.push(`${rel}: contains \`any\``);
    if (text.includes("__DEV__")) errors.push(`${rel}: contains \`__DEV__\``);
  }

  function checkTargets(node, specifier) {
    if (typeof node === "string") {
      if (node.endsWith(".ts") && !fs.existsSync(path.join(dir, node))) {
        errors.push(`${specifier}: missing target ${node}`);
      }
    } else if (Array.isArray(node)) {
      for (const item of node) checkTargets(item, specifier);
    } else if (node && typeof node === "object") {
      for (const [key, item] of Object.entries(node)) checkTargets(item, `${specifier}.${key}`);
    }
  }
  checkTargets(pkgJson.exports, "exports");
  checkTargets(pkgJson.browser, "browser");
  if (pkgJson.main && !fs.existsSync(path.join(dir, pkgJson.main))) {
    errors.push(`main: missing target ${pkgJson.main}`);
  }
  return errors;
}

function collectTsFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectTsFiles(full, out);
    else if (e.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

function readmeFor(name, version, scope, pkgJson) {
  const fullName = scope ? `${scope}/${name}` : name;
  return `# ${fullName}

Native strict TypeScript sources of the official \`${name}\` package from
[\`facebook/react\`](https://github.com/facebook/react) (${UPSTREAM_VERSION}, \`${UPSTREAM_COMMIT}\`).

This package ships **uncompiled \`.ts\` sources only** — no JavaScript build
output, no \`any\`, no \`__DEV__\` branches. Entry points in \`package.json\`
(\`main\`, \`types\`, \`exports\`) point directly at \`.ts\` files.

\`\`\`bash
npm install ${fullName}@${version}
\`\`\`

${pkgJson.description ?? ""}

Generated by \`node tools/publish/cli.mjs\`.
`;
}

function main() {
  const args = parseArgs(process.argv);
  const inputRoot = path.resolve(ROOT, args.in);
  const outputRoot = path.resolve(ROOT, args.out);
  const scope = args.scope ? (args.scope.startsWith("@") ? args.scope : `@${args.scope}`) : "";
  syncUpstream(inputRoot, args.sync);

  const allDirs = fs.readdirSync(inputRoot, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(inputRoot, e.name, "package.json")))
    .map((e) => e.name);
  const INTERNAL_NAMES = new Set(allDirs);
  const selected = args.packages ? args.packages.split(",").filter(Boolean) : allDirs;
  for (const name of selected) {
    if (!INTERNAL_NAMES.has(name)) throw new Error(`Unknown package: ${name}`);
  }

  const originals = selected.map((name) => ({
    name,
    pkg: JSON.parse(fs.readFileSync(path.join(inputRoot, name, "package.json"), "utf8")),
  }));
  const ordered = topoSort(originals);

  fs.rmSync(outputRoot, { recursive: true, force: true });
  fs.mkdirSync(outputRoot, { recursive: true });
  const license = fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8");

  const summary = [];
  let totalFiles = 0;
  for (const { name, pkg } of ordered) {
    const srcDir = path.join(inputRoot, name);
    const destDir = path.join(outputRoot, name);
    fs.mkdirSync(destDir, { recursive: true });
    const files = new Set();

    for (const file of collectJsFiles(srcDir)) {
      const rel = path.relative(srcDir, file).replace(/\.js$/, ".ts");
      const dest = path.join(destDir, rel);
      const ts = convertFlowToTs(fs.readFileSync(file, "utf8"), file);
      const rewritten = rewriteImports(ts, path.dirname(dest), scope, INTERNAL_NAMES);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, rewritten);
      files.add(rel);
      totalFiles++;
    }

    const published = {
      ...pkg,
      name: scope ? `${scope}/${name}` : name,
      version: args.version || pkg.version,
      type: "module",
    };
    delete published.private;
    // Native TS packages must never run upstream build/prepare/publish hooks.
    delete published.scripts;

    const main = pkg.main ? toTsSpecifier(pkg.main, files) : (files.has("index.ts") ? "./index.ts" : null);
    if (main) {
      published.main = main;
      published.types = main;
    } else {
      delete published.main;
    }

    if (pkg.exports) {
      const ex = rewriteExports(pkg.exports, files);
      if (ex && typeof ex === "object") {
        if (main && !ex["."]) ex["."] = main;
        ex["./package.json"] = "./package.json";
        published.exports = ex;
      }
    } else if (main) {
      published.exports = {
        ".": main,
        "./package.json": "./package.json",
        "./src/*": "./src/*",
      };
    }
    if (pkg.browser) {
      const browser = rewriteExports(pkg.browser, files);
      if (browser && typeof browser === "object") published.browser = browser;
      else delete published.browser;
    }

    published.files = ["LICENSE", "README.md", "**/*.ts"];
    published.dependencies = rewriteDeps(pkg.dependencies, scope, args.version, INTERNAL_NAMES);
    published.peerDependencies = rewriteDeps(pkg.peerDependencies, scope, args.version, INTERNAL_NAMES);
    if (published.dependencies && Object.keys(published.dependencies).length === 0) delete published.dependencies;
    if (published.peerDependencies && Object.keys(published.peerDependencies).length === 0) delete published.peerDependencies;
    published.repository = {
      ...(pkg.repository ?? {}),
      url: "https://github.com/blitzts-projects/react.git",
      directory: `dist/npm/${name}`,
    };

    fs.writeFileSync(path.join(destDir, "package.json"), JSON.stringify(published, null, 2) + "\n");
    fs.writeFileSync(path.join(destDir, "LICENSE"), license);
    fs.writeFileSync(path.join(destDir, "README.md"), readmeFor(name, published.version, scope, published));

    summary.push({ dir: destDir, name: published.name, version: published.version, count: files.size });
  }

  const fixes = applyScriptcFixes(outputRoot);
  console.log(`Generated ${summary.length} native-TS npm packages (${totalFiles} .ts files) in ${outputRoot}`);
  for (const item of summary) {
    console.log(`  ${item.name}@${item.version}  ${String(item.count).padStart(3)} files  ${path.relative(ROOT, item.dir)}`);
  }
  if (fixes.length) console.log(`Applied ${fixes.length} scriptc static fixes:\n  - ${fixes.join("\n  - ")}`);

  if (args.verify) {
    let failed = false;
    for (const item of summary) {
      const pkgJson = JSON.parse(fs.readFileSync(path.join(item.dir, "package.json"), "utf8"));
      const errors = verifyPackage(item.dir, pkgJson);
      if (errors.length) {
        failed = true;
        console.error(`VERIFY FAILED ${item.name}:`);
        for (const err of errors.slice(0, 10)) console.error(`  - ${err}`);
        if (errors.length > 10) console.error(`  ... ${errors.length - 10} more`);
      }
    }
    if (failed) {
      console.error("Strictness verification failed; aborting before publish.");
      process.exitCode = 1;
      return;
    }
    console.log("Verify OK: 0 .js, 0 `any`, 0 `__DEV__`, all exports/main targets exist.");
  }

  if (!args.publish && !args.pack) {
    console.log(`\nNext: node tools/publish/cli.mjs --pack   |   --publish --yes`);
    return;
  }

  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  for (const item of summary) {
    if (args.publish) {
      const viewArgs = ["view", `${item.name}@${item.version}`, "version"];
      if (args.registry) viewArgs.push("--registry", args.registry);
      const view = spawnSync(npmCmd, viewArgs, { encoding: "utf8" });
      if (view.status === 0 && view.stdout.trim()) {
        console.log(`\nSkip ${item.name}@${item.version} (already published)`);
        continue;
      }
    }
    const npmArgs = args.pack
      ? ["pack", "--dry-run", item.dir]
      : ["publish", item.dir, "--tag", args.tag];
    if (args.registry) npmArgs.push("--registry", args.registry);
    if (args.access) npmArgs.push("--access", args.access);
    if (args.publish && args.yes) npmArgs.push("--yes");
    console.log(`\n$ npm ${npmArgs.join(" ")}`);
    const result = spawnSync(npmCmd, npmArgs, { stdio: "inherit" });
    if (result.status !== 0) {
      console.error(`npm ${args.pack ? "pack" : "publish"} failed for ${item.name}`);
      process.exitCode = 1;
      return;
    }
  }
}

main();
