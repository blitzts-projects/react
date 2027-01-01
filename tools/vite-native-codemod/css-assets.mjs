import fs from "node:fs";
import path from "node:path";

const MIME_BY_EXT = {
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

/**
 * Inline relative local asset references (`@font-face src: url(...)`,
 * `background-image: url(...)`, ...) as `data:` URLs so the merged stylesheet
 * can be handed to Blitz without filesystem access. Absolute, remote and
 * `data:` URLs are left untouched.
 *
 * @param {string} css
 * @param {string} cssFile absolute path of the stylesheet (base for relative URLs)
 * @returns {string}
 */
export function inlineCssAssetUrls(css, cssFile) {
  if (!cssFile || !/url\(/i.test(css)) return css;
  const dir = path.dirname(cssFile);
  return css.replace(
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"\s]+))\s*\)/gi,
    (match, dq, sq, bare) => {
      const raw = dq ?? sq ?? bare ?? "";
      if (!raw) return match;
      if (/^(?:data:|https?:|blob:|#)/i.test(raw)) return match;
      const cut = raw.search(/[?#]/);
      const pathPart = cut < 0 ? raw : raw.slice(0, cut);
      if (!pathPart || pathPart.startsWith("/")) return match;
      let abs;
      try {
        abs = path.resolve(dir, decodeURIComponent(pathPart));
      } catch {
        abs = path.resolve(dir, pathPart);
      }
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return match;
      const ext = path.extname(abs).toLowerCase();
      const mime = MIME_BY_EXT[ext] || "application/octet-stream";
      const b64 = fs.readFileSync(abs).toString("base64");
      return `url("data:${mime};base64,${b64}")`;
    },
  );
}
