#!/usr/bin/env node
/**
 * Scaffold a Vite or Rsbuild starter project preconfigured for zero-JS native TS builds.
 *
 * Usage (after publishing as @blitzts/create-app):
 *   npm create @blitzts/app@latest my-app
 *   npm create @blitzts/app@latest my-app -- --bundler rsbuild --template vanilla
 *
 * In-repo usage:
 *   node tools/create-blitzts-app/cli.mjs my-app
 *   node tools/create-blitzts-app/cli.mjs /tmp/my-app --bundler rsbuild \
 *     --codemod tools/vite-native-codemod/cli.mjs --install
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_DIR = path.join(HERE, "template");
const TEMPLATES = new Set(["react", "vanilla"]);
const BUNDLERS = new Set(["vite", "rsbuild"]);
const BACKENDS = new Set(["scriptc", "boa"]);

export function parseArgs(argv) {
  const opts = {
    dir: "",
    template: "react",
    bundler: "vite",
    backend: "scriptc",
    name: "",
    codemod: "",
    port: "",
    ffi: "",
    force: false,
    dryRun: false,
    install: false,
    help: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const raw = argv[i];
    if (raw === "--help" || raw === "-h") {
      opts.help = true;
      continue;
    }
    if (raw === "--force") {
      opts.force = true;
      continue;
    }
    if (raw === "--dry-run") {
      opts.dryRun = true;
      continue;
    }
    if (raw === "--install") {
      opts.install = true;
      continue;
    }
    if (!raw.startsWith("--")) {
      if (opts.dir) throw new Error(`Unexpected argument: ${raw}`);
      opts.dir = raw;
      continue;
    }
    const key = raw.slice(2);
    if (i + 1 >= argv.length) throw new Error(`Missing value for --${key}`);
    const value = argv[++i];
    if (key === "template") opts.template = value;
    else if (key === "bundler") opts.bundler = value;
    else if (key === "backend") opts.backend = value;
    else if (key === "name") opts.name = value;
    else if (key === "codemod") opts.codemod = value;
    else if (key === "port") opts.port = value;
    else if (key === "ffi") opts.ffi = value;
    else throw new Error(`Unknown option: --${key}`);
  }
  if (!TEMPLATES.has(opts.template)) {
    throw new Error(`Unknown template '${opts.template}' (expected: ${[...TEMPLATES].join(", ")})`);
  }
  if (!BUNDLERS.has(opts.bundler)) {
    throw new Error(`Unknown bundler '${opts.bundler}' (expected: ${[...BUNDLERS].join(", ")})`);
  }
  if (!BACKENDS.has(opts.backend)) {
    throw new Error(`Unknown backend '${opts.backend}' (expected: ${[...BACKENDS].join(", ")})`);
  }
  return opts;
}

function toPackageName(dir) {
  const base = path.basename(path.resolve(dir))
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "");
  return base || "blitzts-app";
}

function isNonEmpty(dir) {
  return fs.existsSync(dir) && fs.statSync(dir).isDirectory() && fs.readdirSync(dir).length > 0;
}

function toPosix(p) {
  return p.split(path.sep).join("/");
}

function resolveCodemodScript(opts, targetDir) {
  const raw = opts.codemod || "node_modules/@blitzts/vite-native-codemod/cli.mjs";
  const abs = path.resolve(process.cwd(), raw);
  if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
    const rel = toPosix(path.relative(targetDir, abs));
    return rel.startsWith(".") ? rel : "./" + rel;
  }
  return toPosix(raw);
}

function resolvePortScript(opts, targetDir) {
  const raw = opts.port || "node_modules/@blitzts/port/bin/port.mjs";
  const abs = path.resolve(process.cwd(), raw);
  if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
    const rel = toPosix(path.relative(targetDir, abs));
    return rel.startsWith(".") ? rel : "./" + rel;
  }
  return toPosix(raw);
}

/** Collect template files relative to dir, skipping top-level variant folders. */
function collectTemplateFiles(dir, prefix = "") {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (prefix === "" && (TEMPLATES.has(entry.name) || BUNDLERS.has(entry.name))) continue;
      out.push(...collectTemplateFiles(path.join(dir, entry.name), rel));
    } else {
      out.push(rel);
    }
  }
  return out;
}

const REACT_DEV_DEPS = {
  "@blitzts/react": "latest",
  "@blitzts/react-dom": "latest",
  "@types/react": "^19.3.0",
  "@types/react-dom": "^19.3.0",
  react: "^19.3.0",
  "react-dom": "^19.3.0",
};

const BUNDLER_CORE_DEPS = {
  vite: { vite: "^8.4.6" },
  rsbuild: { "@rsbuild/core": "^2.4.0" },
};

const BUNDLER_PLUGIN_DEPS = {
  vite: { "@vitejs/plugin-react": "^6.4.0" },
  rsbuild: { "@rsbuild/plugin-react": "^2.1.2" },
};

function isBinaryTemplate(rel) {
  return /\.(png|ico|jpe?g|gif|webp|bmp|woff2?|ttf|otf)$/i.test(rel);
}

function renderFile(content, vars, rel) {
  let text = content;
  for (const [key, value] of Object.entries(vars)) {
    text = text.replaceAll(key, value);
  }
  text = text.replace(/ +&&/g, " &&");
  if (rel === "package.json") {
    const pkg = JSON.parse(text);
    if (vars.__BUNDLER_ID__ === "rsbuild") delete pkg.devDependencies.vite;
    else delete pkg.devDependencies["@rsbuild/core"];
    // The published codemod is only needed when scripts call node_modules/@blitzts/vite-native-codemod/cli.mjs.
    if (!vars.__CODEMOD_CLI__.includes("node_modules/@blitzts/vite-native-codemod/cli.mjs")) {
      delete pkg.devDependencies["@blitzts/vite-native-codemod"];
    }
    // Same for the porting toolchain when native:deps points at a local checkout.
    if (!vars.__PORT_CLI__.includes("node_modules/@blitzts/port/bin/port.mjs")) {
      delete pkg.devDependencies["@blitzts/port"];
    }
    pkg.devDependencies = { ...pkg.devDependencies, ...BUNDLER_CORE_DEPS[vars.__BUNDLER_ID__] };
    if (vars.__TEMPLATE__ === "react") {
      pkg.devDependencies = {
        ...pkg.devDependencies,
        ...REACT_DEV_DEPS,
        ...BUNDLER_PLUGIN_DEPS[vars.__BUNDLER_ID__],
      };
    }
    pkg.devDependencies = Object.fromEntries(
      Object.entries(pkg.devDependencies).sort(([a], [b]) => a.localeCompare(b)),
    );
    return JSON.stringify(pkg, null, 2) + "\n";
  }
  return text;
}

/**
 * @param {object} opts
 * @param {string} opts.dir Target project directory.
 * @param {string} [opts.template] 'react' (default) or 'vanilla'.
 * @param {string} [opts.bundler] 'vite' (default) or 'rsbuild'.
 * @param {string} [opts.name] npm package name (defaults to directory basename).
 * @param {string} [opts.codemod] Path to vite-native-codemod/cli.mjs.
 * @param {string} [opts.port] Path to @blitzts/port/bin/port.mjs used by native:deps.
 * @param {string} [opts.backend] Execution backend: 'scriptc' (default) or 'boa'.
 * @param {string} [opts.ffi] FFI json path used by native:build.
 * @param {boolean} [opts.force] Allow writing into a non-empty directory.
 * @param {boolean} [opts.dryRun] Print file list without writing.
 * @param {boolean} [opts.install] Run npm install after scaffolding.
 */
export function createProject(opts) {
  const targetDir = path.resolve(opts.dir);
  if (isNonEmpty(targetDir) && !opts.force) {
    throw new Error(`Target directory '${targetDir}' is not empty (use --force to add files)`);
  }
  const template = opts.template || "react";
  const bundler = opts.bundler || "vite";
  const name = opts.name || toPackageName(targetDir);
  const codemodScript = resolveCodemodScript(opts, targetDir);
  const codemodCli = codemodScript.includes(" ") ? `node "${codemodScript}"` : `node ${codemodScript}`;
  const portScript = resolvePortScript(opts, targetDir);
  const portCli = portScript.includes(" ") ? `node "${portScript}"` : `node ${portScript}`;
  const backend = opts.backend || "scriptc";
  const isReact = template === "react";
  const isRsbuild = bundler === "rsbuild";
  const entryExt = isReact ? "tsx" : "ts";
  const vars = {
    __PROJECT_NAME__: name,
    __TEMPLATE__: template,
    __BUNDLER_ID__: bundler,
    __BUNDLER__: isRsbuild ? "Rsbuild" : "Vite",
    __CONFIG_FILE__: isRsbuild ? "rsbuild.config.ts" : "vite.config.ts",
    __DEV_CMD__: isRsbuild ? "rsbuild dev" : "vite",
    __PREVIEW_CMD__: isRsbuild ? "rsbuild preview" : "vite preview",
    __ENV_TYPES__: isRsbuild ? "@rsbuild/core/types" : "vite/client",
    __ENV_PREFIX__: isRsbuild ? "PUBLIC_" : "VITE_",
    __HTML_DESC__: isRsbuild ? "EJS `<%= mountId %>`，html.title 自动注入" : "`%VITE_APP_TITLE%` 占位符",
    __HTML_VAR_DESC__: isRsbuild ? "html.template / html.title" : "`%VITE_*%` 占位符",
    __HMR_API__: isRsbuild ? "import.meta.webpackHot" : "import.meta.hot",
    __CODEMOD_CLI__: codemodCli,
    __PORT_CLI__: portCli,
    __FFI_PATH__: opts.ffi || "node_modules/@blitzts/dom/ffi.json",
    __BACKEND__: backend,
    __BACKEND_OUT__: backend === "boa" ? ".boa" : ".native",
    __BACKEND_ARGS__: backend === "boa"
      ? ""
      : `--ffi ${opts.ffi || "node_modules/@blitzts/dom/ffi.json"} --binary-out dist/app`,
    __JSX_RUNTIME_FLAG__: isReact ? "--jsx-runtime-import @blitzts/react" : "",
    __VITE_JSX__: isReact ? "react-jsx" : "preserve",
    __VITE_PLUGIN_IMPORT__: isReact ? 'import react from "@vitejs/plugin-react";' : "",
    __VITE_PLUGINS__: isReact ? "plugins: [react()]," : "",
    __RSBUILD_PLUGIN_IMPORT__: isReact ? 'import { pluginReact } from "@rsbuild/plugin-react";' : "",
    __RSBUILD_PLUGINS__: isReact ? "plugins: [pluginReact()]," : "",
    __NATIVE_ENTRY__: `src/main.${entryExt}`,
    __BROWSER_ENTRY__: `src/browser.${entryExt}`,
    __ENTRY_EXT__: entryExt,
  };

  // Layer order (low -> high): shared -> template entry -> bundler overrides -> bundler/template overrides.
  const layers = [
    { dir: TEMPLATE_DIR, prefix: "" },
    { dir: path.join(TEMPLATE_DIR, template), prefix: template },
    ...(isRsbuild
      ? [
          { dir: path.join(TEMPLATE_DIR, "rsbuild"), prefix: "rsbuild" },
          { dir: path.join(TEMPLATE_DIR, "rsbuild", template), prefix: `rsbuild/${template}` },
        ]
      : []),
  ];
  const filesByDest = new Map();
  for (const layer of layers) {
    if (!fs.existsSync(layer.dir)) continue;
    for (const rel of collectTemplateFiles(layer.dir)) {
      filesByDest.set(rel, layer.prefix ? `${layer.prefix}/${rel}` : rel);
    }
  }
  if (isRsbuild) {
    filesByDest.delete("src/vite-env.d.ts");
    filesByDest.delete("vite.config.ts");
  }
  const files = [...filesByDest.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  if (!opts.dryRun) fs.mkdirSync(targetDir, { recursive: true });
  for (const [destRel, srcRel] of files) {
    // npm excludes `.gitignore` from tarballs, so the template stores it as `gitignore`.
    const outRel = destRel === "gitignore" ? ".gitignore" : destRel;
    const sourcePath = path.join(TEMPLATE_DIR, srcRel);
    const dest = path.join(targetDir, outRel);
    console.log(`${opts.dryRun ? "[dry-run] " : ""}${toPosix(path.relative(process.cwd(), dest) || name)}`);
    if (!opts.dryRun) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (isBinaryTemplate(outRel)) {
        fs.copyFileSync(sourcePath, dest);
      } else {
        const content = renderFile(fs.readFileSync(sourcePath, "utf8"), vars, outRel);
        fs.writeFileSync(dest, content);
      }
    }
  }

  if (opts.install && !opts.dryRun) {
    // Node 22 on Windows cannot spawn `npm` directly (only `npm.cmd`).
    const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
    const res = spawnSync(npmCmd, ["install", "--no-audit", "--no-fund"], {
      cwd: targetDir,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (res.error) throw new Error(`npm install failed: ${res.error.message}`);
    if (res.status !== 0) throw new Error(`npm install exited with ${res.status}`);
  }
  if (!opts.dryRun) {
    console.log(`\nCreated ${name} (${bundler} / ${template}) in ${targetDir}`);
    console.log(`  cd ${toPosix(path.relative(process.cwd(), targetDir) || name)}`);
    if (!opts.install) console.log("  npm install");
    console.log(`  npm run dev              # browser ${vars.__BUNDLER__} development`);
    console.log("  npm run native:check     # zero-JS native TS generation + strict typecheck");
    console.log(`  npm run native:build     # ${backend} backend (switch with --backend scriptc|boa)`);
    console.log("  npm run native:build:scriptc / :boa  # explicit backend selection");
    console.log("  npm run native:deps      # one-shot dependency analysis (--apply replaces node_modules JS with TS)");
  }
  return { targetDir, name, template, bundler, files };
}

function help() {
  console.log(`Usage: npm create @blitzts/app@latest [dir] [options]

Options:
  --bundler vite|rsbuild      Browser dev bundler (default: vite)
  --backend scriptc|boa       Execution backend (default: scriptc; 'boa' uses blitz-boa-runner)
  --template react|vanilla    Starter template (default: react)
  --name <pkg>                npm package name (default: directory basename)
  --codemod <path>            Path to vite-native-codemod/cli.mjs
  --port <path>               Path to @blitzts/port/bin/port.mjs (native:deps script)
  --ffi <path>                FFI json for native:build (default: node_modules/@blitzts/dom/ffi.json; platform library resolved automatically)
  --force                     Add files into a non-empty directory
  --install                   Run npm install after scaffolding
  --dry-run                   Print the file list without writing
  -h, --help                  Show this help
`);
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    // npm bin entries are symlinks; resolve to the real path before comparing.
    return import.meta.url === pathToFileURL(fs.realpathSync(path.resolve(process.argv[1]))).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  try {
    const opts = parseArgs(process.argv);
    if (opts.help) help();
    else createProject({ ...opts, dir: opts.dir || "blitzts-app" });
  } catch (err) {
    console.error(`create error: ${err.message}`);
    process.exitCode = 1;
  }
}
