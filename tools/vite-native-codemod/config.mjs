/**
 * Vite configuration bridge for the native TS/TSX builder.
 *
 * Loads `vite.config.*` via Vite's own `loadConfigFromFile` / `resolveConfig`
 * and reads `.env` via `loadEnv`, without ever invoking `vite build` or emitting
 * JavaScript. Only configuration values (root, alias, define, env, css, input)
 * are consumed by the TS-to-TS pipeline.
 */
import fs from "node:fs";
import path from "node:path";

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

/** Extract <script type="module" src="..."> entry from an index.html. */
export function extractHtmlEntry(htmlPath) {
  const html = fs.readFileSync(htmlPath, "utf8");
  const match = html.match(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+\.(?:ts|tsx))["']/i);
  return match ? path.resolve(path.dirname(htmlPath), match[1]) : undefined;
}

/**
 * Discover the Vite HTML template used as `init({ html })`:
 * explicit override -> <root>/index.html (Vite's standard HTML entry) ->
 * <publicDir>/index.html -> first <publicDir>/*.html.
 */
export function findHtmlTemplate(config, override = "") {
  if (override) {
    const explicit = path.resolve(override);
    if (!fs.existsSync(explicit)) throw new Error(`No such HTML template: ${explicit}`);
    return explicit;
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
 * Normalise a Vite HTML template for Blitz's `init({ html })`:
 * - substitute `%KEY%` placeholders from Vite env / defines
 * - strip <script> tags (Blitz does not execute JS)
 * - report external stylesheet links (Blitz does not fetch them)
 */
export function prepareHtmlTemplate(html, defines = {}) {
  const warnings = [];
  let out = html.replace(/%([A-Za-z_][\w]*)%/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(defines, key)) return String(defines[key]);
    warnings.push(`HTML placeholder %${key}% has no matching Vite env/define value`);
    return "";
  });
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "");
  out = out.replace(/<script\b[^>]*\/\s*>/gi, "");
  if (/<link\b[^>]*rel\s*=\s*["']stylesheet["']/i.test(out)) {
    warnings.push("HTML template contains external stylesheet <link>; Blitz does not fetch external CSS (use imports)");
  }
  return { html: out, warnings };
}
