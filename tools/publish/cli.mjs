#!/usr/bin/env node
/**
 * Publish CLI for the single `@blitzts/react` native TypeScript package.
 *
 * Converts the official facebook/react `react` and `react-dom` sources (plus
 * their internal support packages) from Flow to native `.ts` — no JS build,
 * no `any`, no `__DEV__` — and lays them out inside ONE npm package:
 *
 *   @blitzts/react                  -> ./index.ts        (React core)
 *   @blitzts/react/jsx-runtime      -> ./jsx-runtime.ts
 *   @blitzts/react/react-dom        -> ./react-dom/index.ts
 *   @blitzts/react/react-dom/client -> ./react-dom/client.ts
 *
 * Usage:
 *   node tools/publish/cli.mjs
 *   node tools/publish/cli.mjs --pack
 *   node tools/publish/cli.mjs --scope @blitzts --publish --yes
 *   node tools/publish/cli.mjs --cleanup dom-event-testing-library,jest-react --publish --yes
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { convertFlowToTs } from "../flow-to-ts/converter.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const UPSTREAM_COMMIT = "599f5cd";
const VERSION = "19.3.0";
const CORE_PACKAGES = [
  "react",
  "react-dom",
  "shared",
  "scheduler",
  "react-client",
  "react-dom-bindings",
  "react-reconciler",
  "react-server",
];
const CORE_SET = new Set(CORE_PACKAGES);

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
    if (["__tests__", "__mocks__", "__snapshots__", "node_modules", "cjs"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJsFiles(full, out);
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

const IMPORT_RE = /(\bfrom\s*|\bimport\s*|\bimport\s*\()(["'])([^"']+)\2/g;

function rewriteImports(code, fileDir, packageRoot) {
  return code.replace(IMPORT_RE, (match, prefix, quote, spec) => {
    if (spec.startsWith(".")) {
      let next = spec;
      if (next.endsWith(".js")) next = next.slice(0, -3) + ".ts";
      else if (!next.endsWith(".ts") && !next.endsWith(".json")) {
        const base = path.resolve(fileDir, next);
        if (fs.existsSync(base + ".ts")) next += ".ts";
        else if (fs.existsSync(path.join(base, "index.ts"))) next += "/index.ts";
      }
      return prefix + quote + next + quote;
    }
    const parts = spec.split("/");
    if (!CORE_SET.has(parts[0])) return match;
    let target;
    if (parts.length === 1) {
      target = parts[0] === "react" ? "index.ts" : `${parts[0]}/index.ts`;
    } else {
      const rest = parts.slice(1).join("/").replace(/\.js$/, ".ts");
      target = `${parts[0]}/${rest}${rest.endsWith(".ts") ? "" : ".ts"}`;
    }
    const abs = path.join(packageRoot, target);
    if (!fs.existsSync(abs)) return match;
    let rel = path.relative(fileDir, abs).split(path.sep).join("/");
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

function applyScriptcFixes(packageRoot) {
  const applied = [];
  const fiberConfig = path.join(packageRoot, "react-reconciler/src/ReactFiberConfig.ts");
  const domConfig = path.join(packageRoot, "react-dom-bindings/src/client/ReactFiberConfigDOM.ts");
  const consoleConfig = path.join(packageRoot, "react-client/src/ReactClientConsoleConfigBrowser.ts");
  if (fs.existsSync(domConfig) && fs.existsSync(consoleConfig)) {
    fs.mkdirSync(path.dirname(fiberConfig), { recursive: true });
    fs.writeFileSync(
      fiberConfig,
      "// Official React bundler alias: ReactFiberConfig.dom.js resolves to the DOM\n" +
        "// host config plus the browser console config.\n" +
        "export * from '../../react-dom-bindings/src/client/ReactFiberConfigDOM.ts';\n" +
        "export * from '../../react-client/src/ReactClientConsoleConfigBrowser.ts';\n",
    );
    applied.push("react-reconciler/src/ReactFiberConfig.ts");
  }
  const sharedInternals = path.join(packageRoot, "shared/ReactSharedInternals.ts");
  if (fs.existsSync(sharedInternals)) {
    fs.writeFileSync(sharedInternals, SHARED_INTERNALS);
    applied.push("shared/ReactSharedInternals.ts");
  }
  const domInternals = path.join(packageRoot, "shared/ReactDOMSharedInternals.ts");
  if (fs.existsSync(domInternals)) {
    fs.writeFileSync(domInternals, DOM_INTERNALS);
    applied.push("shared/ReactDOMSharedInternals.ts");
  }
  return applied;
}

function rewriteExportEntry(node, prefix) {
  if (typeof node === "string") {
    if (!node.endsWith(".js")) return node;
    const ts = node.replace(/\.js$/, ".ts");
    const target = path.join(prefix, ts.replace(/^\.\//, ""));
    return fs.existsSync(target) ? ts : null;
  }
  if (Array.isArray(node)) {
    const out = [];
    for (const item of node) {
      const next = rewriteExportEntry(item, prefix);
      if (next !== null) out.push(next);
    }
    return out;
  }
  if (node && typeof node === "object") {
    const out = {};
    for (const [key, item] of Object.entries(node)) {
      const next = rewriteExportEntry(item, prefix);
      if (next !== null) out[key] = next;
    }
    return Object.keys(out).length > 0 ? out : null;
  }
  return node;
}

function prefixTargets(node, base) {
  if (!base) return node;
  if (typeof node === "string") return node.startsWith("./") ? `./${base}${node.slice(2)}` : node;
  if (Array.isArray(node)) return node.map((x) => prefixTargets(x, base));
  if (node && typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = prefixTargets(v, base);
    return out;
  }
  return node;
}

function buildExports(inputRoot, packageRoot) {
  const exports = {};
  for (const [pkg, sub] of [["react", "."], ["react-dom", "react-dom"]]) {
    const official = JSON.parse(fs.readFileSync(path.join(inputRoot, pkg, "package.json"), "utf8"));
    const dir = sub === "." ? packageRoot : path.join(packageRoot, sub);
    const base = sub === "." ? "" : sub + "/";
    const map = rewriteExportEntry(official.exports, dir);
    for (const [key, value] of Object.entries(map ?? {})) {
      if (key === "./package.json") continue;
      const newKey = base && key === "./" ? `./${base.slice(0, -1)}` : base ? `./${base}${key.slice(2)}` : key;
      exports[newKey] = prefixTargets(value, base);
    }
  }
  for (const pkg of CORE_PACKAGES) {
    if (pkg === "react" || pkg === "react-dom") continue;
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

function verifyPackage(dir, pkgJson) {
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
      if (!fs.existsSync(base) && !fs.existsSync(base + ".ts") && !fs.existsSync(path.join(base, "index.ts"))) {
        errors.push(`${rel}: unresolved import '${spec}'`);
      }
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
  return { errors, fileCount: tsFiles.length };
}

function readmeFor(pkgName, version) {
  return `# ${pkgName}

Native strict TypeScript sources of React and React-DOM from
[\`facebook/react\`](https://github.com/facebook/react) (${VERSION}, \`${UPSTREAM_COMMIT}\`).

Ships **uncompiled \`.ts\` sources only** — no JavaScript build output, no \`any\`,
no \`__DEV__\` branches. All entry points point directly at \`.ts\` files.

\`\`\`bash
npm install ${pkgName}@${version}
\`\`\`

\`\`\`ts
import { createElement, useState } from '${pkgName}';
import { createRoot } from '${pkgName}/react-dom';
\`\`\`

Subpath exports: \`.\`, \`./jsx-runtime\`, \`./jsx-dev-runtime\`, \`./react-dom\`,
\`./react-dom/client\`, \`./react-dom/server\`, \`./react-dom/static\`, plus the
internal source directories (\`./shared/*\`, \`./scheduler/*\`, \`./react-reconciler/*\`,
\`./react-client/*\`, \`./react-dom-bindings/*\`, \`./react-server/*\`).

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
  const packageRoot = path.resolve(ROOT, args.out, "react");
  const pkgName = scope ? `${scope}/react` : "react";
  syncUpstream(inputRoot, args.sync);

  if (args.cleanup) {
    const list = args.cleanup.split(",").map((s) => s.trim()).filter(Boolean);
    if (!cleanup(list, args)) {
      process.exitCode = 1;
      return;
    }
    if (list.length === 1 && list[0] === "react") return;
  }

  fs.rmSync(packageRoot, { recursive: true, force: true });
  fs.mkdirSync(packageRoot, { recursive: true });
  const license = fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8");

  let total = 0;
  for (const pkg of CORE_PACKAGES) {
    const srcDir = path.join(inputRoot, pkg);
    const destDir = pkg === "react" ? packageRoot : path.join(packageRoot, pkg);
    fs.mkdirSync(destDir, { recursive: true });
    for (const file of collectJsFiles(srcDir)) {
      const rel = path.relative(srcDir, file).replace(/\.js$/, ".ts");
      const dest = path.join(destDir, rel);
      const ts = convertFlowToTs(fs.readFileSync(file, "utf8"), file);
      const rewritten = rewriteImports(ts, path.dirname(dest), packageRoot);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, rewritten);
      total++;
    }
  }

  const fixes = applyScriptcFixes(packageRoot);
  const pkgJson = {
    name: pkgName,
    version: args.version,
    description: "React and React-DOM as native strict TypeScript sources for scriptc AOT + Blitz DOM.",
    keywords: ["react", "react-dom", "scriptc", "blitz", "typescript"],
    homepage: "https://react.dev/",
    license: "MIT",
    type: "module",
    main: "./index.ts",
    types: "./index.ts",
    exports: buildExports(inputRoot, packageRoot),
    files: ["LICENSE", "README.md", "**/*.ts"],
    sideEffects: false,
    repository: {
      type: "git",
      url: "https://github.com/blitzts-projects/react.git",
      directory: "dist/npm/react",
    },
  };
  fs.writeFileSync(path.join(packageRoot, "package.json"), JSON.stringify(pkgJson, null, 2) + "\n");
  fs.writeFileSync(path.join(packageRoot, "LICENSE"), license);
  fs.writeFileSync(path.join(packageRoot, "README.md"), readmeFor(pkgName, args.version));

  console.log(`Generated ${pkgName}@${args.version}: ${total} native .ts files, ${Object.keys(pkgJson.exports).length} exports`);
  if (fixes.length) console.log(`Applied ${fixes.length} scriptc static fixes: ${fixes.join(", ")}`);

  if (args.verify) {
    const { errors, fileCount } = verifyPackage(packageRoot, pkgJson);
    if (errors.length) {
      console.error(`VERIFY FAILED (${errors.length} errors):`);
      for (const err of errors.slice(0, 20)) console.error(`  - ${err}`);
      process.exitCode = 1;
      return;
    }
    console.log(`Verify OK: ${fileCount} .ts files, 0 .js, 0 \`any\`, 0 \`__DEV__\`, all imports/exports resolve.`);
  }

  if (!args.publish && !args.pack) {
    console.log(`\nNext: node tools/publish/cli.mjs --pack   |   --scope ${scope} --access public --publish --yes`);
    return;
  }
  if (!npmPublish(packageRoot, pkgName, args)) process.exitCode = 1;
}

main();
