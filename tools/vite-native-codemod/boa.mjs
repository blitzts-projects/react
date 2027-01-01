/**
 * BOA backend for the Blitz native toolchain.
 *
 * The default backend is `scriptc`: zero JS, codemod -> TS -> `scriptc build --ffi`.
 * `--backend boa` takes the complementary path: standard browser JS bundle from
 * the project's own bundler, executed by Blitz's Boa runtime (`blitz-boa-runner`).
 *
 * Important: ScriptC's pnpm patches rewrite published JS into TS sources. Those
 * patches are valid for the AOT backend but break browser bundlers, so the BOA
 * backend builds against an unpatched dependency view (isolated workspace).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const SKIP_LINKS = new Set([
  "node_modules", ".git", "dist", "dist-phone", ".native", ".boa",
  ".node-modules-backup", ".upstream-cache", "patches",
]);
// All project files must be real copies, not symlinks: bundlers resolve
// symlinks (including vite.config.ts) to their real path and would walk back
// into the patched node_modules of the original project.

function run(cmd, args, cwd) {
  const res = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: false });
  if (res.error) throw new Error(`Failed to run ${cmd}: ${res.error.message}`);
  if (res.status !== 0) throw new Error(`${cmd} exited with ${res.status}`);
}

function detectBundler(root, preferred) {
  if (preferred === "vite" || preferred === "rsbuild") return preferred;
  if (fs.existsSync(path.join(root, "rsbuild.config.ts"))) return "rsbuild";
  return "vite";
}

function stripPnpmPatches(text) {
  const lines = text.split("\n");
  const out = [];
  let skip = false;
  for (const line of lines) {
    if (line.startsWith("patchedDependencies:")) {
      skip = true;
      continue;
    }
    if (skip && (line.startsWith("  ") || line.trim() === "")) continue;
    skip = false;
    out.push(line);
  }
  return out.join("\n").replace(/\(patch_hash=[0-9a-f]+\)/g, "");
}

function needsCleanDeps(root) {
  const workspace = path.join(root, "pnpm-workspace.yaml");
  if (!fs.existsSync(workspace)) return false;
  return /^patchedDependencies:/m.test(fs.readFileSync(workspace, "utf8"));
}

/**
 * Create an isolated workspace with symlinked sources and unpatched pnpm deps.
 * Returns { dir, cleanup }.
 */
function createCleanWorkspace(root, outDir) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "blitzts-boa-"));
  const resolvedOut = path.resolve(outDir);
  const skip = new Set([...SKIP_LINKS, path.basename(resolvedOut)]);
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const target = path.join(root, entry.name);
    if (path.resolve(target) === resolvedOut) continue;
    fs.cpSync(target, path.join(dir, entry.name), { recursive: true });
  }
  for (const name of ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"]) {
    const src = path.join(root, name);
    if (!fs.existsSync(src)) continue;
    const data = fs.readFileSync(src, "utf8");
    fs.writeFileSync(path.join(dir, name), name === "package.json" ? data : stripPnpmPatches(data));
  }
  console.log(`[boa] isolated unpatched dependency view: ${dir}`);
  run("pnpm", ["install", "--prefer-offline", "--no-frozen-lockfile", "--ignore-scripts"], dir);
  return {
    dir,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

function bundlerCommand(root, bundler, outDir, config) {
  const configArgs = config ? ["--config", path.resolve(config)] : [];
  const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");
  if (bundler === "vite" && fs.existsSync(viteBin)) {
    return ["node", [viteBin, "build", "--base", "./", ...configArgs, "--outDir", outDir]];
  }
  const rsbuildBin = path.join(root, "node_modules", "@rsbuild", "core", "bin", "rsbuild.js");
  if (bundler === "rsbuild" && fs.existsSync(rsbuildBin)) {
    return ["node", [rsbuildBin, "build", ...configArgs, "--output-dist", outDir]];
  }
  return [
    "npx",
    bundler === "rsbuild"
      ? ["rsbuild", "build", ...configArgs, "--output-dist", outDir]
      : ["vite", "build", "--base", "./", ...configArgs, "--outDir", outDir],
  ];
}

/**
 * @param {object} opts
 * @param {string} [opts.root] Project root.
 * @param {string} [opts.outDir] Output directory for bundle + Boa report.
 * @param {string} [opts.bundler] 'auto' | 'vite' | 'rsbuild'.
 * @param {string} [opts.runner] Path to blitz-boa-runner executable.
 * @param {boolean} [opts.cleanDeps] Force isolated unpatched dependency view.
 * @param {string} [opts.webOrigin] HTTP origin of a live backend (e.g. http://127.0.0.1:8080).
 * @param {boolean} [opts.dryRun] Only print commands.
 */
export async function runBoaBuild(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const outDir = path.resolve(opts.outDir || path.join(root, ".boa"));
  const bundler = detectBundler(root, opts.bundler);
  const runner = opts.runner || process.env.BLITZ_BOA_RUNNER || "blitz-boa-runner";
  const webOrigin = opts.webOrigin || process.env.BLITZ_BOA_WEB_ORIGIN || "";
  const runnerArgs = webOrigin ? ["--web-origin", webOrigin] : [];

  const clean = opts.cleanDeps || needsCleanDeps(root);
  let workspace = root;
  let isolated = null;
  if (clean && !opts.dryRun) {
    isolated = createCleanWorkspace(root, outDir);
    workspace = isolated.dir;
  }

  try {
    const [cmd, args] = bundlerCommand(workspace, bundler, outDir, opts.configFile || opts.config);
    console.log(`[boa] backend=boa bundler=${bundler} clean-deps=${clean}`);
    if (opts.dryRun) {
      console.log(`[dry-run] ${cmd} ${args.join(" ")}`);
      console.log(`[dry-run] ${runner} --mode web ${path.join(outDir, "index.html")} ${runnerArgs.join(" ")} --dump-dom --json ${path.join(outDir, "boa-report.json")}`);
      return { outDir, bundler, cleanDeps: clean };
    }
    run(cmd, args, workspace);

    const entryHtml = path.join(outDir, "index.html");
    if (!fs.existsSync(entryHtml)) {
      throw new Error(`BOA backend: expected ${entryHtml} from ${bundler} build`);
    }
    const reportPath = path.join(outDir, "boa-report.json");
    run(runner, ["--mode", "web", entryHtml, ...runnerArgs, "--dump-dom", "--json", reportPath], root);
    console.log(`[boa] report: ${reportPath}`);
    return { outDir, entryHtml, reportPath, bundler, cleanDeps: clean };
  } finally {
    isolated?.cleanup();
  }
}
