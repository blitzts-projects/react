#!/usr/bin/env node
/**
 * Vite / Rsbuild -> native TS builder / codemod (TypeScript 7.1 API).
 *
 * Config-driven native build (zero JS emitted; --bundler auto|vite|rsbuild):
 *   node tools/vite-native-codemod/cli.mjs --build \
 *     --config vite.config.ts --out-dir .native \
 *     --ffi ../core/blitz-capi/examples/scriptc-app/ffi.json --dry-run
 *
 * By default --binary-out produces a self-extracting compressed executable
 * (--strip + launcher, cached on first run); pass --no-self-extract for a
 * plain --strip binary.
 *
 * Single-file codemod:
 *   node tools/vite-native-codemod/cli.mjs --in examples/counter.tsx \
 *     --jsx-runtime-import ../runtime/react.ts \
 *     --define import.meta.env.MODE=production \
 *     --css-out examples/native/app.css
 *
 * Notes:
 *   - JSX/TSX is preserved verbatim; scriptc lowers it using the nearest
 *     tsconfig.json `jsx` / `jsxFactory` / `jsxFragmentFactory` (or `jsxImportSource`).
 *   - --define accepts both `KEY=VALUE` and `import.meta.env.KEY=VALUE` (JSON-parsed;
 *     bare words are treated as strings). Keys are matched without the prefix.
 *   - CSS module imports become static class maps; raw CSS is collected into --css-out
 *     for `init({ html, css })` in @blitzts/dom.
 *   - --check never writes files and exits 1 on any error-severity diagnostic.
 *   - --backend scriptc|boa selects the execution backend (default: scriptc).
 *     `boa` bundles standard browser JS and runs it through blitz-boa-runner.
 */
import fs from "node:fs";
import path from "node:path";
import { transformSource } from "./transform.mjs";
import { inlineCssAssetUrls } from "./css-assets.mjs";
import { runNativeBuild } from "./build.mjs";
import { runBoaBuild } from "./boa.mjs";

function parseDefineValue(value) {
  const eq = value.indexOf("=");
  if (eq < 0) throw new Error(`Invalid --define '${value}', expected KEY=VALUE`);
  const name = value.slice(0, eq).replace(/^import\.meta\.env\./, "");
  const text = value.slice(eq + 1);
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return [name, parsed];
}

function parseArgs(argv) {
  const args = {
    in: "",
    outDir: "",
    jsxRuntimeImport: "",
    cssOut: "",
    cssExport: "APP_CSS",
    report: "",
    check: false,
    defines: {},
  };
  for (let i = 2; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw.startsWith("--")) throw new Error(`Unexpected argument: ${raw}`);
    const key = raw.slice(2);
    if (key === "check") {
      args.check = true;
      continue;
    }
    if (i + 1 >= argv.length) throw new Error(`Missing value for --${key}`);
    const value = argv[++i];
    if (key === "in") args.in = value;
    else if (key === "out-dir") args.outDir = value;
    else if (key === "jsx-runtime-import") args.jsxRuntimeImport = value;
    else if (key === "css-out") args.cssOut = value;
    else if (key === "css-export") args.cssExport = value;
    else if (key === "report") args.report = value;
    else if (key === "define") {
      const [name, parsed] = parseDefineValue(value);
      args.defines[name] = parsed;
    } else throw new Error(`Unknown option: --${key}`);
  }
  if (!args.in) throw new Error("Missing --in <file|dir>");
  return args;
}

function collectFiles(input) {
  const stat = fs.statSync(input);
  if (stat.isFile()) return [input];
  const out = [];
  function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", "dist", ".git", ".upstream-react"].includes(e.name)) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts") && !e.name.endsWith(".generated.ts") && !e.name.endsWith(".generated.tsx") && !e.name.endsWith(".native.ts")) out.push(full);
    }
  }
  walk(input);
  return out.sort();
}

function outputPath(file, input, args) {
  const rel = path.isAbsolute(input) && !fs.statSync(input).isFile()
    ? path.relative(input, file)
    : path.basename(file);
  if (args.outDir) return path.resolve(args.outDir, rel);
  // Never overwrite an existing source file: always emit a distinct generated name.
  // Keep .tsx so JSX is preserved for scriptc's tsconfig-driven JSX lowering.
  if (file.endsWith(".tsx")) return file.replace(/\.tsx$/, ".generated.tsx");
  return file.replace(/\.ts$/, ".native.ts");
}

function parseBuildArgs(argv) {
  const args = {
    configFile: "",
    bundler: "auto",
    root: "",
    mode: "production",
    entry: "",
    outDir: "",
    jsxRuntimeImport: undefined,
    cssExport: "APP_CSS",
    htmlTemplate: "",
    initHtml: "",
    initWidth: "",
    initHeight: "",
    initScale: "",
    initDom: "@blitzts/dom",
    ffi: "",
    binaryOut: "",
    scriptc: "",
    backend: "scriptc",
    runner: "",
    webOrigin: "",
    cleanDeps: false,
    dryRun: false,
    skipCoverage: false,
    noDefaultAliases: false,
    noInit: false,
    noGlobals: false,
    noSelfExtract: false,
    defines: {},
  };
  const flags = {
    "dry-run": "dryRun",
    "skip-coverage": "skipCoverage",
    "no-default-aliases": "noDefaultAliases",
    "no-init": "noInit",
    "no-globals": "noGlobals",
    "no-self-extract": "noSelfExtract",
    "clean-deps": "cleanDeps",
  };
  for (let i = 2; i < argv.length; i++) {
    const raw = argv[i];
    if (!raw.startsWith("--")) throw new Error(`Unexpected argument: ${raw}`);
    const key = raw.slice(2);
    if (key === "build") continue;
    if (flags[key]) {
      args[flags[key]] = true;
      continue;
    }
    if (i + 1 >= argv.length) throw new Error(`Missing value for --${key}`);
    const value = argv[++i];
    if (key === "config") args.configFile = value;
    else if (key === "bundler") args.bundler = value;
    else if (key === "root") args.root = value;
    else if (key === "mode") args.mode = value;
    else if (key === "entry") args.entry = value;
    else if (key === "out-dir") args.outDir = value;
    else if (key === "jsx-runtime-import") args.jsxRuntimeImport = value;
    else if (key === "css-export") args.cssExport = value;
    else if (key === "html-template") args.htmlTemplate = value;
    else if (key === "init-html") args.initHtml = value;
    else if (key === "init-width") args.initWidth = value;
    else if (key === "init-height") args.initHeight = value;
    else if (key === "init-scale") args.initScale = value;
    else if (key === "init-dom") args.initDom = value;
    else if (key === "ffi") args.ffi = value;
    else if (key === "binary-out") args.binaryOut = value;
    else if (key === "scriptc") args.scriptc = value;
    else if (key === "backend") args.backend = value;
    else if (key === "runner") args.runner = value;
    else if (key === "web-origin") args.webOrigin = value;
    else if (key === "define") {
      const [name, parsed] = parseDefineValue(value);
      args.defines[name] = parsed;
    } else throw new Error(`Unknown option: --${key}`);
  }
  if (args.backend !== "scriptc" && args.backend !== "boa") {
    throw new Error(`Unknown backend '${args.backend}' (expected: scriptc, boa)`);
  }
  return args;
}

async function main() {
  if (process.argv.includes("--build")) {
    const args = parseBuildArgs(process.argv);
    if (args.backend === "boa") await runBoaBuild(args);
    else await runNativeBuild({ ...args, selfExtract: !args.noSelfExtract });
    return;
  }
  const args = parseArgs(process.argv);
  const input = path.resolve(args.in);
  if (!fs.existsSync(input)) throw new Error(`No such input: ${input}`);
  const files = collectFiles(input);
  const cssChunks = new Map();
  const generatedFiles = new Map();
  const diagnostics = [];
  const outputs = [];

  for (const file of files) {
    const sourceText = fs.readFileSync(file, "utf8");
    const result = transformSource({
      fileName: file,
      sourceText,
      defines: args.defines,
      jsxRuntimeImport: args.jsxRuntimeImport,
      cssOut: args.cssOut || undefined,
      cssChunks,
      generatedFiles,
    });
    diagnostics.push(...result.diagnostics);
    outputs.push({ file, dest: outputPath(file, input, args), code: result.code });
    for (const [genPath, genCode] of result.generatedFiles) {
      if (!args.check) {
        fs.mkdirSync(path.dirname(genPath), { recursive: true });
        fs.writeFileSync(genPath, genCode);
      }
      if (!args.check) console.log(`CSS module map: ${path.basename(genPath)}`);
    }
  }

  if (!args.check) {
    for (const { dest, code } of outputs) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, code);
      console.log(`Wrote ${dest}`);
    }
    if (args.cssOut && cssChunks.size > 0) {
      const merged = [...cssChunks.entries()]
        .map(([abs, css]) => `/* from: ${path.basename(abs)} */\n${inlineCssAssetUrls(css.trim(), abs)}`)
        .join("\n\n") + "\n";
      const cssDest = path.resolve(args.cssOut);
      fs.mkdirSync(path.dirname(cssDest), { recursive: true });
      fs.writeFileSync(cssDest, merged);
      // Emit a static TS string constant so scriptc embeds it in the binary's
      // read-only data and `init({ html, css })` needs zero runtime file IO.
      fs.writeFileSync(cssDest + ".ts", `export const ${args.cssExport} = ${JSON.stringify(merged)};\n`);
      console.log(`Merged ${cssChunks.size} CSS source(s) -> ${args.cssOut} (+ ${args.cssExport} TS constant)`);
    }
  }

  const errors = diagnostics.filter((d) => d.severity === "error");
  for (const d of diagnostics) {
    const rel = path.relative(process.cwd(), d.file);
    console.error(`${rel}:${d.line}:${d.column}: ${d.severity} ${d.code}: ${d.message}`);
  }
  if (args.report) {
    fs.mkdirSync(path.dirname(path.resolve(args.report)), { recursive: true });
    fs.writeFileSync(path.resolve(args.report), JSON.stringify({ diagnostics, files: files.length }, null, 2) + "\n");
  }
  console.log(`${files.length} file(s), ${errors.length} error(s), ${diagnostics.length - errors.length} warning(s)`);
  if (errors.length > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`native build error: ${err.message}`);
  process.exitCode = 1;
});
