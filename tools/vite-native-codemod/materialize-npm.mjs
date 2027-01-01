/**
 * Materialize a real-JS node_modules view for the generated native TS tree.
 *
 * Unlike stub-npm.mjs (declarations + empty JS shims, for fast type diagnosis),
 * this view keeps real shipped JavaScript so scriptc compiles the actual
 * dependencies. Packages listed in patch-npm.mjs are copied into standalone
 * directories (upstream/pnpm store untouched) and receive minimal semantic
 * patches; their internal symlinks are rewritten to absolute paths so the pnpm
 * dependency graph still resolves.
 *
 * Usage: node materialize-npm.mjs <native-dir> [real-node-modules-dir]
 */
import fs from "node:fs";
import path from "node:path";
import { PATCHES, applyPatches } from "./patch-npm.mjs";

const nativeDir = process.argv[2];
if (!nativeDir) {
  console.error("usage: node materialize-npm.mjs <native-dir> [real-node-modules-dir]");
  process.exit(2);
}
const realRoot = process.argv[3] || "/workspace/openidea/node_modules";
const baseRoot = path.join(nativeDir, ".node_modules.real");
const outRoot = path.join(nativeDir, "node_modules.real-patched");

if (!fs.existsSync(baseRoot)) {
  throw new Error(`missing base node_modules view: ${baseRoot}`);
}

fs.rmSync(outRoot, { recursive: true, force: true });
fs.cpSync(baseRoot, outRoot, { recursive: true, dereference: false, verbatimSymlinks: true });

function rewriteNestedSymlinks(realSrc, dst) {
  const nm = path.join(dst, "node_modules");
  if (!fs.existsSync(nm)) return;
  for (const ent of fs.readdirSync(nm, { withFileTypes: true })) {
    const p = path.join(nm, ent.name);
    if (!ent.isSymbolicLink()) continue;
    const target = fs.readlinkSync(p);
    if (path.isAbsolute(target)) continue;
    const abs = path.resolve(path.join(realSrc, "node_modules"), target);
    fs.unlinkSync(p);
    fs.symlinkSync(abs, p, ent.isDirectory() ? "dir" : "file");
  }
}

/** Recreate pnpm's sibling dependency links with absolute targets. */
function materializeSiblingLinks(realSrc, dst) {
  const siblingDir = path.resolve(realSrc, "..", "..");
  const dstNm = path.join(dst, "node_modules");
  fs.mkdirSync(dstNm, { recursive: true });
  for (const ent of fs.readdirSync(siblingDir, { withFileTypes: true })) {
    const target = path.join(siblingDir, ent.name);
    const link = path.join(dstNm, ent.name);
    if (fs.existsSync(link) || fs.lstatSync(link, { throwIfNoEntry: false })) continue;
    fs.symlinkSync(target, link, ent.isDirectory() ? "dir" : "file");
  }
}

function resolveRealPackage(realRoot, pkg) {
  const direct = path.join(realRoot, pkg);
  if (fs.existsSync(direct)) return direct;
  const pnpmDir = path.join(realRoot, ".pnpm");
  if (fs.existsSync(pnpmDir)) {
    const key = pkg.replace("/", "+");
    for (const ent of fs.readdirSync(pnpmDir)) {
      if (ent === key || ent.startsWith(key + "@")) {
        const candidate = path.join(pnpmDir, ent, "node_modules", pkg);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  throw new Error(`missing real package: ${pkg}`);
}

const patchedPkgs = [...new Set(PATCHES.map((p) => p.pkg))];
for (const pkg of patchedPkgs) {
  const realSrc = fs.realpathSync(resolveRealPackage(realRoot, pkg));
  const dst = path.join(outRoot, pkg);
  if (fs.existsSync(dst) || fs.lstatSync(dst, { throwIfNoEntry: false })) {
    const st = fs.lstatSync(dst);
    if (st.isSymbolicLink()) fs.unlinkSync(dst);
    else fs.rmSync(dst, { recursive: true, force: true });
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(realSrc, dst, { recursive: true, dereference: false, verbatimSymlinks: true });
  rewriteNestedSymlinks(realSrc, dst);
  materializeSiblingLinks(realSrc, dst);
}

const applied = applyPatches(outRoot);
console.log(`real-JS view: ${outRoot}, patched packages: ${patchedPkgs.length}, patches: ${applied}`);
