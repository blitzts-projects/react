/**
 * Build a scriptc-friendly node_modules view for a generated native TS tree.
 *
 * scriptc statically compiles the JS body of every npm package it resolves.
 * Large packages such as @codemirror/view or @codemirror/language take tens of
 * seconds each, so a full-app preflight never finishes. This script keeps the
 * real `.d.ts` declarations (full type fidelity) and replaces every JS/CJS/MJS
 * implementation with a one-line `export {};` shim. The generated view is for
 * static analysis and type checking only; it never changes the app sources.
 *
 * Usage: node stub-npm.mjs <native-dir> [real-node-modules-dir]
 */
import fs from "node:fs";
import path from "node:path";

const EMPTY_JS = "export {};\n";
const JS_RE = /\.(?:js|cjs|mjs|jsx)$/;
const DTS_RE = /\.d\.[cm]?ts$/;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === ".pnpm") continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** Collect real bare package names from TS/TSX sources (imports and exports). */
function referencedPackages(srcDir) {
  const names = new Set();
  const pat = /(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/g;
  for (const file of walk(srcDir)) {
    if (!/\.tsx?$/.test(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const m of text.matchAll(pat)) {
      const spec = m[1];
      if (spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("@/")) continue;
      const pkg = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
      if (/^[a-zA-Z0-9_@./-]+$/.test(pkg) && pkg !== "blitz:ffi") names.add(pkg);
    }
  }
  return names;
}

/** Copy .d.ts files and package.json into a stub package; shim every JS entry. */
function stubPackage(realDir, stubDir) {
  const pkgJson = path.join(realDir, "package.json");
  if (!fs.existsSync(pkgJson)) return false;
  fs.mkdirSync(stubDir, { recursive: true });
  fs.copyFileSync(pkgJson, path.join(stubDir, "package.json"));
  const files = walk(realDir);
  const dts = files.filter((f) => DTS_RE.test(f));
  if (dts.length === 0) return false;
  const shims = new Set();
  for (const file of dts) {
    const rel = path.relative(realDir, file);
    const dst = path.join(stubDir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(file, dst);
    // index.d.ts -> index.js, foo.d.cts -> foo.cjs, etc.
    const jsRel = rel.replace(/\.d\.([cm]?)ts$/, (_, c) => "." + (c || "") + "js");
    shims.add(jsRel);
  }
  const pkg = JSON.parse(fs.readFileSync(pkgJson, "utf8"));
  for (const key of ["main", "module", "browser"]) {
    if (typeof pkg[key] === "string" && JS_RE.test(pkg[key])) shims.add(pkg[key].replace(/^\.\//, ""));
  }
  const collectExports = (v) => {
    if (typeof v === "string") {
      if (JS_RE.test(v) && !DTS_RE.test(v)) shims.add(v.replace(/^\.\//, ""));
    } else if (v && typeof v === "object") {
      for (const x of Object.values(v)) collectExports(x);
    }
  };
  collectExports(pkg.exports);
  for (const rel of shims) {
    const dst = path.join(stubDir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    if (!fs.existsSync(dst)) fs.writeFileSync(dst, EMPTY_JS);
  }
  return true;
}

function resolveRealPackage(realRoot, pkg) {
  const direct = path.join(realRoot, pkg);
  if (fs.existsSync(path.join(direct, "package.json"))) return direct;
  return null;
}

const nativeDir = process.argv[2];
if (!nativeDir) {
  console.error("usage: node stub-npm.mjs <native-dir> [real-node-modules-dir]");
  process.exit(2);
}
const srcDir = path.join(nativeDir, "src");
const realRoot = process.argv[3]
  || path.join("/workspace/openidea/node_modules");
const outRoot = path.join(nativeDir, "node_modules");

const packages = referencedPackages(srcDir);
const backupRoot = path.join(nativeDir, ".node_modules.real");
if (!fs.existsSync(backupRoot) && fs.existsSync(outRoot)) {
  fs.renameSync(outRoot, backupRoot);
}
fs.rmSync(outRoot, { recursive: true, force: true });
fs.mkdirSync(outRoot, { recursive: true });

let stubbed = 0;
const missing = [];
for (const pkg of packages) {
  const realDir = resolveRealPackage(realRoot, pkg);
  if (!realDir) { missing.push(pkg); continue; }
  const stubDir = path.join(outRoot, pkg);
  // Our own TS packages are real scriptc sources, not compiled npm JS: keep them intact.
  if (pkg.startsWith("@blitzts/")) {
    fs.mkdirSync(path.dirname(stubDir), { recursive: true });
    if (!fs.existsSync(stubDir)) fs.symlinkSync(fs.realpathSync(realDir), stubDir, "dir");
    stubbed++;
    continue;
  }
  if (stubPackage(realDir, stubDir)) stubbed++;
  else {
    // No declarations: keep a minimal empty module so resolution succeeds.
    fs.mkdirSync(stubDir, { recursive: true });
    fs.writeFileSync(path.join(stubDir, "package.json"),
      JSON.stringify({ name: pkg, version: "0.0.0", type: "module", main: "index.js", types: "index.d.ts" }));
    fs.writeFileSync(path.join(stubDir, "index.js"), EMPTY_JS);
    fs.writeFileSync(path.join(stubDir, "index.d.ts"), "export {};\n");
    stubbed++;
  }
}
console.log(`stub packages: ${stubbed}, unresolved: ${missing.length}`);
if (missing.length) console.log("unresolved:", missing.join(", "));
