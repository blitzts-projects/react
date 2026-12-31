#!/usr/bin/env node
/**
 * Resolve `ffi.json` and the platform-specific Blitz C ABI library for
 * `scriptc coverage` / `scriptc build`.
 *
 * `@blitzts/dom/ffi.json` ships all 162 C ABI bindings with `libraries: []`
 * because the native library is platform-specific. npm installs the matching
 * `@blitzts/blitz-capi-<platform>` optional dependency (linux-x64,
 * darwin-arm64, darwin-x64, win32-x64); this module binds its absolute library
 * path into a generated `<outDir>/ffi.json` so users never have to edit JSON
 * or build the Rust workspace by hand.
 */
import fs from "node:fs";
import path from "node:path";

const PLATFORM_LIBRARIES = {
  "linux-x64": {
    defaultPackage: "@blitzts/blitz-capi-linux-x64",
    file: "libblitz_capi.so",
    systemLibraries: ["pthread", "dl", "m", "fontconfig"],
  },
  "darwin-arm64": {
    defaultPackage: "@blitzts/blitz-capi-darwin-arm64",
    file: "libblitz_capi.dylib",
    systemLibraries: ["pthread", "dl", "m"],
  },
  "darwin-x64": {
    defaultPackage: "@blitzts/blitz-capi-darwin-x64",
    file: "libblitz_capi.dylib",
    systemLibraries: ["pthread", "dl", "m"],
  },
  "win32-x64": {
    defaultPackage: "@blitzts/blitz-capi-win32-x64",
    file: "blitz_capi.dll",
    systemLibraries: [],
  },
};

function ancestorDirs(startDir) {
  const dirs = [];
  let current = path.resolve(startDir);
  while (true) {
    dirs.push(current);
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return dirs;
}

function findPackage(startDir, pkgName, relFile) {
  const candidates = [];
  for (const dir of ancestorDirs(startDir)) {
    candidates.push(path.join(dir, "node_modules", pkgName, relFile));
  }
  // Also search from the realpath of an already-found package so pnpm's
  // symlinked node_modules layout resolves sibling optional dependencies.
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    let real = candidate;
    try {
      real = fs.realpathSync(candidate);
    } catch {
      // Use the original path if realpath is unavailable.
    }
    return { path: candidate, real };
  }
  return null;
}

function findFromRealPackage(realFile, pkgName, relFile) {
  // realFile = <prefix>/node_modules/<scope>/<pkg>/package.json
  const prefix = path.dirname(path.dirname(path.dirname(path.dirname(realFile))));
  for (const dir of ancestorDirs(prefix)) {
    const candidate = path.join(dir, "node_modules", pkgName, relFile);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * @param {object} opts
 * @param {string} [opts.ffi] Explicit --ffi path (template or fully resolved).
 * @param {string} opts.startDir Project root to search for node_modules.
 * @param {string} opts.outDir Directory where a resolved ffi.json may be written.
 * @returns {{ ffiPath: string, source: string, libraries: string[] }}
 */
export function resolveFfiFile(opts) {
  const startDir = path.resolve(opts.startDir || process.cwd());
  const outDir = path.resolve(opts.outDir || path.join(startDir, ".native"));
  const domHit = findPackage(startDir, "@blitzts/dom", "package.json");
  const domPkg = domHit ? JSON.parse(fs.readFileSync(domHit.real, "utf8")) : null;

  let ffiPath = opts.ffi ? path.resolve(opts.ffi) : "";
  if (!ffiPath && domHit) {
    const localFfi = path.join(path.dirname(domHit.path), "ffi.json");
    if (fs.existsSync(localFfi)) ffiPath = localFfi;
  }
  if (!ffiPath || !fs.existsSync(ffiPath)) {
    throw new Error("No ffi.json found: install @blitzts/dom or pass --ffi <path>");
  }
  const ffi = JSON.parse(fs.readFileSync(ffiPath, "utf8"));
  if (!Array.isArray(ffi.functions) || ffi.functions.length === 0) {
    throw new Error(`Invalid ffi.json (missing functions): ${ffiPath}`);
  }
  if (Array.isArray(ffi.libraries) && ffi.libraries.length > 0) {
    return { ffiPath, source: "explicit", libraries: ffi.libraries };
  }

  const platformKey = `${process.platform}-${process.arch}`;
  const platform = PLATFORM_LIBRARIES[platformKey];
  if (!platform) {
    throw new Error(`No prebuilt Blitz C ABI library for ${platformKey}; build core and pass --ffi <path>`);
  }
  const optional = domPkg?.optionalDependencies || {};
  const capiPkg = Object.keys(optional).find((name) => name.includes(`blitz-capi-${platformKey}`))
    || platform.defaultPackage;
  const capiFile = findPackage(startDir, capiPkg, platform.file)
    || (domHit ? findFromRealPackage(domHit.real, capiPkg, platform.file) : null);
  if (!capiFile) {
    throw new Error(
      `Missing ${capiPkg}: install @blitzts/dom (which pulls the platform library as an optional dependency), ` +
      `or pass --ffi <path to ffi.json with libraries set>`,
    );
  }
  const libraryPath = typeof capiFile === "string" ? capiFile : capiFile.real;
  const resolved = {
    ...ffi,
    libraries: [libraryPath],
    // Template system_libraries target Linux; the platform package is authoritative.
    system_libraries: platform.systemLibraries,
  };
  const generatedPath = path.join(outDir, "ffi.json");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(generatedPath, JSON.stringify(resolved, null, 2) + "\n");
  return { ffiPath: generatedPath, source: capiPkg, libraries: resolved.libraries };
}
