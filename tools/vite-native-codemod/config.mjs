/**
 * Vite / Rsbuild configuration bridge for the native TS/TSX builder.
 *
 * Loads `vite.config.*` via Vite's `loadConfigFromFile` / `resolveConfig`, or
 * `rsbuild.config.*` via Rsbuild's `loadConfig` / `loadEnv`, and consumes only
 * static configuration values (root, alias, define, env, css, input, HTML
 * template). Neither `vite build` nor `rsbuild build` is ever invoked, and no
 * JavaScript is emitted.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

let vitePromise = null;
async function loadVite() {
  if (vitePromise === null) {
    vitePromise = import("vite").catch((err) => {
      throw new Error(`Failed to load vite (install it in the project): ${err.message}`);
    });
  }
  return vitePromise;
}

/**
 * Evaluate a Vite `define` value expression into a static JS primitive.
 * Only JSON literals are accepted: arbitrary expressions cannot be embedded
 * into a TS AST by scriptc's static model.
 */
export function parseDefineExpression(expression, key) {
  const trimmed = String(expression).trim();
  try {
    const value = JSON.parse(trimmed);
    if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return value;
    }
  } catch {
    // fall through to diagnostic
  }
  throw new Error(`Vite define '${key}' is not a static JSON literal: ${expression}`);
}

/** Filter out Vite's internal regex aliases and normalise string aliases. */
export function normalizeAliases(aliasConfig, root) {
  const list = Array.isArray(aliasConfig)
    ? aliasConfig
    : aliasConfig && typeof aliasConfig === "object"
      ? Object.entries(aliasConfig).map(([find, replacement]) => ({ find, replacement }))
      : [];
  const out = [];
  for (const entry of list) {
    if (!entry || typeof entry.find !== "string") continue;
    let replacement = String(entry.replacement ?? "");
    if (replacement.startsWith("/@fs/")) continue; // Vite internal client/env shim
    if (replacement.startsWith("./") || replacement.startsWith("../")) {
      replacement = path.resolve(root, replacement);
    }
    out.push({ find: entry.find, replacement });
  }
  // Longest prefix first so `react-dom/client` wins over `react-dom` / `react`.
  return out.sort((a, b) => b.find.length - a.find.length);
}

function resolvePathCandidate(target) {
  if (!path.isAbsolute(target)) return null;
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return target;
  for (const suffix of [".tsx", ".ts", ".d.ts", "/index.tsx", "/index.ts"]) {
    const candidate = target + suffix;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** Rewrite an import specifier using Vite aliases; absolute file paths become relative. */
export function applyAliases(specifier, aliases, fromFile) {
  for (const { find, replacement } of aliases) {
    const prefix = find.endsWith("/") ? find : find + "/";
    let target = null;
    if (specifier === find) target = replacement;
    else if (specifier.startsWith(prefix)) target = replacement + specifier.slice(find.length);
    if (target === null) continue;
    const file = resolvePathCandidate(target);
    if (file !== null) {
      let rel = path.relative(path.dirname(fromFile), file).split(path.sep).join("/");
      if (!rel.startsWith(".")) rel = "./" + rel;
      return rel;
    }
    return target;
  }
  return specifier;
}

/**
 * Load Vite config and derive the static values the native builder needs.
 *
 * @param {object} opts
 * @param {string} [opts.configFile] Explicit path to vite.config.*
 * @param {string} [opts.root] Project root (defaults to config dir or cwd).
 * @param {string} [opts.mode] Vite mode (defaults to 'production').
 * @param {Record<string, string|number|boolean|null>} [opts.extraDefines] CLI overrides.
 * @param {boolean} [opts.defaultRuntimeAliases] Map react/react-dom to @blitzts/* (default true).
 */
export async function loadViteNativeConfig(opts = {}) {
  const vite = await loadVite();
  const mode = opts.mode || "production";
  const explicit = opts.configFile ? path.resolve(opts.configFile) : undefined;
  const root = opts.root
    ? path.resolve(opts.root)
    : explicit
      ? path.dirname(explicit)
      : process.cwd();

  const loaded = await vite.loadConfigFromFile({ command: "build", mode }, explicit, root);
  const raw = loaded?.config ?? {};
  const resolved = await vite.resolveConfig({ ...raw, configFile: false }, "build", mode);
  const projectRoot = opts.root ? path.resolve(opts.root) : resolved.root || root;

  const env = vite.loadEnv(mode, resolved.envDir || projectRoot, resolved.envPrefix || "VITE_");
  const defines = {};
  // Vite's own compile-time env fields.
  defines.MODE = mode;
  defines.DEV = mode === "development";
  defines.PROD = mode !== "development";
  defines.BASE_URL = resolved.base || "/";
  for (const [key, value] of Object.entries(env)) defines[key] = value;

  // Vite `define` overrides (only static JSON literals are supported).
  const warnings = [];
  for (const [key, expr] of Object.entries(resolved.define || {})) {
    const bare = key.replace(/^import\.meta\.env\./, "").replace(/^process\.env\./, "");
    try {
      defines[bare] = parseDefineExpression(expr, key);
    } catch (err) {
      warnings.push(err.message);
    }
  }
  for (const [key, value] of Object.entries(opts.extraDefines || {})) defines[key] = value;

  const aliases = normalizeAliases(resolved.resolve?.alias, projectRoot);
  if (opts.defaultRuntimeAliases !== false) {
    aliases.push(
      { find: "react-dom/client", replacement: "@blitzts/react-dom" },
      { find: "react-dom", replacement: "@blitzts/react-dom" },
      { find: "react", replacement: "@blitzts/react" },
    );
  }

  let input = resolved.build?.rollupOptions?.input;
  if (Array.isArray(input)) input = input[0];
  else if (input && typeof input === "object") input = Object.values(input)[0];
  if (typeof input !== "string") input = undefined;

  return {
    bundler: "vite",
    configFile: loaded?.path || "",
    root: projectRoot,
    mode,
    defines,
    aliases,
    cssConfig: resolved.css || {},
    publicDir: resolved.publicDir || path.join(projectRoot, "public"),
    envDir: resolved.envDir || projectRoot,
    envPrefix: resolved.envPrefix || "VITE_",
    input: input ? path.resolve(projectRoot, input) : undefined,
    warnings,
  };
}

/**
 * Detect which bundler's config to load: explicit --bundler, explicit --config
 * filename, or auto-discovery of rsbuild.config.* / vite.config.* in root.
 */
export function detectBundler(root, configFile = "", explicit = "auto") {
  if (explicit && explicit !== "auto") {
    if (explicit !== "vite" && explicit !== "rsbuild") {
      throw new Error(`Unknown bundler '${explicit}' (expected: vite, rsbuild, auto)`);
    }
    return explicit;
  }
  const base = configFile ? path.basename(configFile) : "";
  if (/^rsbuild\.config\./.test(base)) return "rsbuild";
  if (/^vite\.config\./.test(base)) return "vite";
  const rsbuildFiles = [
    "rsbuild.config.ts", "rsbuild.config.mts", "rsbuild.config.js",
    "rsbuild.config.mjs", "rsbuild.config.cjs", "rsbuild.config.cts",
  ];
  const viteFiles = [
    "vite.config.ts", "vite.config.mts", "vite.config.js",
    "vite.config.mjs", "vite.config.cjs", "vite.config.cts",
  ];
  const rootDir = configFile ? path.dirname(path.resolve(configFile)) : path.resolve(root || process.cwd());
  for (const name of rsbuildFiles) if (fs.existsSync(path.join(rootDir, name))) return "rsbuild";
  for (const name of viteFiles) if (fs.existsSync(path.join(rootDir, name))) return "vite";
  return "vite";
}

/** Resolve @rsbuild/core from the target project so its own version is used. */
async function loadRsbuild(root) {
  try {
    const req = createRequire(path.join(root, "package.json"));
    return await import(pathToFileURL(req.resolve("@rsbuild/core")).href);
  } catch (err) {
    try {
      return await import("@rsbuild/core");
    } catch {
      throw new Error(`Failed to load @rsbuild/core (install it in the project): ${err.message}`);
    }
  }
}

export function normalizeRsbuildAliases(aliasConfig, root) {
  let raw = aliasConfig;
  if (typeof raw === "function") {
    const collected = raw({});
    raw = collected && typeof collected === "object" ? collected : {};
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const out = [];
  for (const [find, value] of Object.entries(raw)) {
    if (value === false || value === undefined || value === null) continue;
    const replacement = Array.isArray(value) ? value.find((v) => typeof v === "string") : value;
    if (typeof replacement !== "string") continue;
    out.push({ find, replacement: path.isAbsolute(replacement) ? replacement : path.resolve(root, replacement) });
  }
  return out.sort((a, b) => b.find.length - a.find.length);
}

/** Load Rsbuild config + public env vars without invoking rsbuild build. */
export async function loadRsbuildNativeConfig(opts = {}) {
  const rsbuild = await loadRsbuild(path.resolve(opts.root || process.cwd()));
  const mode = opts.mode || "production";
  const explicit = opts.configFile ? path.resolve(opts.configFile) : undefined;
  const cwd = opts.root
    ? path.resolve(opts.root)
    : explicit
      ? path.dirname(explicit)
      : process.cwd();

  const loaded = await rsbuild.loadConfig({ cwd, path: explicit, envMode: mode });
  const raw = loaded?.content ?? {};
  const projectRoot = opts.root
    ? path.resolve(opts.root)
    : raw.root
      ? path.resolve(cwd, raw.root)
      : explicit
        ? path.dirname(explicit)
        : cwd;

  const envResult = rsbuild.loadEnv({
    cwd: projectRoot,
    mode,
    prefixes: [opts.envPrefix || "PUBLIC_"],
  });
  const defines = {};
  defines.MODE = mode;
  defines.DEV = mode === "development";
  defines.PROD = mode !== "development";
  defines.BASE_URL = raw.output?.assetPrefix || "/";
  const warnings = [];

  // Rsbuild's loadEnv().publicVars uses both `process.env.PUBLIC_*` and
  // `import.meta.env.PUBLIC_*` keys with JSON literal values.
  for (const [key, expr] of Object.entries(envResult.publicVars || {})) {
    const bare = key.replace(/^import\.meta\.env\./, "").replace(/^process\.env\./, "");
    try {
      defines[bare] = parseDefineExpression(expr, key);
    } catch (err) {
      warnings.push(err.message);
    }
  }
  for (const [key, expr] of Object.entries(raw.source?.define || {})) {
    const bare = key.replace(/^import\.meta\.env\./, "").replace(/^process\.env\./, "");
    try {
      defines[bare] = parseDefineExpression(expr, key);
    } catch (err) {
      warnings.push(err.message);
    }
  }
  for (const [key, value] of Object.entries(opts.extraDefines || {})) defines[key] = value;

  const aliases = normalizeRsbuildAliases(raw.resolve?.alias ?? raw.source?.alias, projectRoot);
  if (opts.defaultRuntimeAliases !== false) {
    aliases.push(
      { find: "react-dom/client", replacement: "@blitzts/react-dom" },
      { find: "react-dom", replacement: "@blitzts/react-dom" },
      { find: "react", replacement: "@blitzts/react" },
    );
  }

  let input = raw.source?.entry;
  if (Array.isArray(input)) input = input[0];
  else if (input && typeof input === "object") input = Object.values(input)[0];
  if (typeof input !== "string") input = undefined;

  const htmlTitle = typeof raw.html?.title === "string" ? raw.html.title : undefined;
  const templateValue = raw.html?.template;
  const htmlTemplate = typeof templateValue === "string"
    ? path.resolve(projectRoot, templateValue)
    : "";
  if (templateValue && typeof templateValue !== "string") {
    warnings.push("html.template as a function is not statically resolved; using project HTML candidates");
  }

  return {
    bundler: "rsbuild",
    configFile: loaded?.filePath || "",
    root: projectRoot,
    mode,
    defines,
    aliases,
    cssConfig: raw.output?.cssModules || {},
    publicDir: raw.server?.publicDir ? path.resolve(projectRoot, raw.server.publicDir) : path.join(projectRoot, "public"),
    envDir: projectRoot,
    envPrefix: opts.envPrefix || "PUBLIC_",
    input: input ? path.resolve(projectRoot, input) : undefined,
    htmlTemplate,
    htmlMeta: {
      title: htmlTitle,
      favicon: typeof raw.html?.favicon === "string" ? raw.html.favicon : undefined,
      mountId: raw.html?.mountId || "root",
      assetPrefix: raw.output?.assetPrefix || "/",
      entryName: "index",
      templateParameters: raw.html?.templateParameters || {},
    },
    warnings,
  };
}

/** Unified config loader: auto-detects Vite vs Rsbuild. */
export async function loadNativeConfig(opts = {}) {
  const bundler = detectBundler(opts.root, opts.configFile, opts.bundler);
  return bundler === "rsbuild"
    ? loadRsbuildNativeConfig(opts)
    : loadViteNativeConfig(opts);
}

/** Extract <script type="module" src="..."> entry from an index.html. */
export function extractHtmlEntry(htmlPath, root = path.dirname(htmlPath)) {
  const html = fs.readFileSync(htmlPath, "utf8");
  const match = html.match(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+\.(?:ts|tsx))["']/i);
  // Vite/Rsbuild HTML entries are root-relative ("/src/browser.tsx"); strip the
  // leading slash so path.resolve does not treat them as filesystem-absolute.
  return match ? path.resolve(root, match[1].replace(/^\/+/, "")) : undefined;
}

/** Rsbuild's built-in HTML template when html.template is not configured. */
export const RSBUILD_DEFAULT_HTML = `<!DOCTYPE html>
<html>
  <head></head>
  <body>
    <div id="<%= mountId %>"></div>
  </body>
</html>
`;

/**
 * Discover the HTML template used as `init({ html })`:
 * explicit override -> Rsbuild html.template -> <root>/index.html ->
 * <publicDir>/index.html -> first <publicDir>/*.html.
 */
export function findHtmlTemplate(config, override = "") {
  if (override) {
    const explicit = path.resolve(override);
    if (!fs.existsSync(explicit)) throw new Error(`No such HTML template: ${explicit}`);
    return explicit;
  }
  if (config.htmlTemplate) {
    if (!fs.existsSync(config.htmlTemplate)) throw new Error(`No such HTML template: ${config.htmlTemplate}`);
    return config.htmlTemplate;
  }
  const candidates = [path.join(config.root, "index.html"), path.join(config.publicDir, "index.html")];
  if (fs.existsSync(config.publicDir) && fs.statSync(config.publicDir).isDirectory()) {
    for (const name of fs.readdirSync(config.publicDir).sort()) {
      if (name.endsWith(".html")) candidates.push(path.join(config.publicDir, name));
    }
  }
  return candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile()) || "";
}

/**
 * Inline a local favicon (`<link rel="icon" href="/favicon.png">`) as a
 * `data:` URI so `init({ html })` is self-contained and the native window can
 * use the exact same icon as the browser. Absolute URLs and data URIs are left
 * untouched; unsupported formats are reported as warnings.
 */
export function inlineHtmlIcon(html, root, publicDir, warnings = []) {
  return html.replace(/<link\b[^>]*>/gi, (tag) => {
    const relMatch = tag.match(/\brel\s*=\s*(["'])(.*?)\1/i);
    if (relMatch === null) return tag;
    const relTokens = relMatch[2].toLowerCase().split(/\s+/);
    const isIcon = relTokens.includes("icon")
      || (relTokens.includes("shortcut") && relTokens.includes("icon"))
      || relTokens.includes("apple-touch-icon");
    if (!isIcon) return tag;
    const hrefMatch = tag.match(/\bhref\s*=\s*(["'])(.*?)\1/i);
    if (hrefMatch === null) return tag;
    const href = hrefMatch[2].trim();
    if (href === "" || /^(data:|https?:|\/\/)/i.test(href)) return tag;
    const relPath = href.replace(/^\/+/, "").replace(/^\.\//, "");
    const candidates = [path.resolve(root, relPath), path.resolve(publicDir || root, relPath)];
    const file = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
    if (file === undefined) {
      warnings.push(`HTML icon '${href}' not found on disk; OS window icon will be omitted`);
      return tag;
    }
    const ext = path.extname(file).toLowerCase();
    const mime = ext === ".png" ? "image/png" : ext === ".ico" ? "image/x-icon" : "";
    if (mime === "") {
      warnings.push(`HTML icon '${href}' is ${ext || "(no extension)"}; OS window icon requires PNG or ICO`);
      return tag;
    }
    const bytes = fs.readFileSync(file);
    if (bytes.length > 512 * 1024) {
      warnings.push(`HTML icon '${href}' exceeds 512 KiB; skipped`);
      return tag;
    }
    const dataUri = `data:${mime};base64,${bytes.toString("base64")}`;
    let out = tag.replace(/\bhref\s*=\s*(["'])(.*?)\1/i, `href="${dataUri}"`);
    if (!/\btype\s*=/i.test(out)) out = out.replace(/^<link\b/i, `<link type="${mime}"`);
    return out;
  });
}

/**
 * Normalise a Vite / Rsbuild HTML template for Blitz's `init({ html })`:
 * - substitute Vite `%KEY%` and Rsbuild EJS `<%= key %>` / `<%- key %>` placeholders
 * - apply Rsbuild html.title / html.favicon when the template omits them
 * - inline local favicon files as data URIs for the native window icon
 * - strip <script> tags (Blitz does not execute JS)
 * - report external stylesheet links (Blitz does not fetch them)
 */
export function prepareHtmlTemplate(html, defines = {}, config = {}) {
  const warnings = [];
  const meta = config.htmlMeta || {};
  const values = {
    mountId: "root",
    assetPrefix: "/",
    entryName: "index",
    ...meta.templateParameters,
    ...defines,
    ...(meta.title !== undefined ? { title: meta.title } : {}),
    ...(meta.mountId !== undefined ? { mountId: meta.mountId } : {}),
    ...(meta.assetPrefix !== undefined ? { assetPrefix: meta.assetPrefix } : {}),
    ...(meta.entryName !== undefined ? { entryName: meta.entryName } : {}),
  };
  let out = html.replace(/%([A-Za-z_][\w]*)%/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(values, key)) return String(values[key]);
    warnings.push(`HTML placeholder %${key}% has no matching env/define value`);
    return "";
  });
  out = out.replace(/<%[=-]\s*([A-Za-z_][\w.]*)\s*%>/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(values, key)) return String(values[key]);
    warnings.push(`HTML template parameter <${match}> has no matching value`);
    return "";
  });
  if (config.bundler === "rsbuild" && values.title !== undefined && !/<title\b/i.test(out)) {
    const titleTag = `<title>${String(values.title)}</title>`;
    out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `  ${titleTag}\n  </head>`) : titleTag + "\n" + out;
  }
  if (config.bundler === "rsbuild" && meta.favicon !== undefined && !/<link\b[^>]*rel\s*=\s*["'][^"']*icon/i.test(out)) {
    const fav = String(meta.favicon);
    const prefix = String(values.assetPrefix || "/").replace(/\/?$/, "/");
    const href = /^(data:|https?:|\/\/)/i.test(fav) ? fav : prefix + fav.replace(/^\/+/, "");
    const iconTag = `<link rel="icon" href="${href}" />`;
    out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `  ${iconTag}\n  </head>`) : iconTag + "\n" + out;
  }
  out = inlineHtmlIcon(out, config.root || process.cwd(), config.publicDir, warnings);
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "");
  out = out.replace(/<script\b[^>]*\/\s*>/gi, "");
  if (/<link\b[^>]*rel\s*=\s*["']stylesheet["']/i.test(out)) {
    warnings.push("HTML template contains external stylesheet <link>; Blitz does not fetch external CSS (use imports)");
  }
  return { html: out, warnings };
}
