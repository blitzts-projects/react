/// <reference path="./blitz.d.ts" />
/**
 * ShadyCSS-style Shadow DOM style encapsulation for Blitz DOM.
 *
 * Native Shadow DOM is not present in blitz-dom's C ABI, so this module
 * approximates the style boundary in the TS wrapper layer:
 *
 * - Every shadow subtree element gets `data-bz-scope="<scope>"` (a dedicated
 *   attribute instead of a className prefix, so `el.className = ...` and
 *   `classList` mutations cannot strip the scope).
 * - The host element gets `data-bz-host="<scope>"` but NOT `data-bz-scope`,
 *   so document-level styles still style the host and inheritable properties
 *   flow into the shadow subtree as in real Shadow DOM.
 * - Document CSS is rewritten to `selector:not([data-bz-scope])` so global
 *   rules cannot leak *into* shadow subtrees (the step ShadyCSS itself lacks).
 * - Shadow CSS is rewritten to `[data-bz-scope="<scope>"]` so component rules
 *   cannot leak *out*, plus `:host`, `:host(...)`, `:host-context(...)` and
 *   `::slotted(...)` translations.
 *
 * Runtime `<style>` insertion is handled natively by blitz-dom's mutator
 * (`process_style_element`), so no C ABI or platform library changes are needed.
 */

import { BlitzElement, BlitzNode, document } from "./dom.ts";

export const SCOPE_ATTR = "data-bz-scope";
export const HOST_ATTR = "data-bz-host";

const SCOPE_SELECTOR = "[" + SCOPE_ATTR + "]";
const NOT_SCOPE_SELECTOR = ":not(" + SCOPE_SELECTOR + ")";

export interface ShadowRootInit {
  mode: "open" | "closed";
}

export interface ExtractedStyles {
  markup: string;
  styles: string[];
}

type StyleRewriter = (selector: string) => string;

const PASS_THROUGH_AT_RULES = [
  "@keyframes",
  "@-webkit-keyframes",
  "@font-face",
  "@page",
  "@import",
  "@charset",
  "@namespace",
  "@property",
];

function isPassThroughAtRule(header: string): boolean {
  const lower = header.toLowerCase();
  for (let i = 0; i < PASS_THROUGH_AT_RULES.length; i++) {
    const prefix = PASS_THROUGH_AT_RULES[i];
    if (lower === prefix || lower.startsWith(prefix + " ") || lower.startsWith(prefix + "(")) {
      return true;
    }
  }
  return false;
}

/** Find the `}` matching the `{` at `open`, skipping strings and comments. */
function findBlockEnd(css: string, open: number): number {
  let depth = 1;
  let i = open + 1;
  let quote = "";
  while (i < css.length) {
    const ch = css.charAt(i);
    if (quote !== "") {
      if (ch === "\\") i += 2;
      else if (ch === quote) quote = "";
      else i++;
      continue;
    }
    if (ch === "/" && css.charAt(i + 1) === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      i++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return css.length;
}

/** Split a selector list on top-level commas (ignoring parentheses/quotes). */
function splitTopLevel(input: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let start = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charAt(i);
    if (quote !== "") {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (ch === separator && depth === 0) {
      parts.push(input.substring(start, i));
      start = i + 1;
    }
  }
  parts.push(input.substring(start));
  return parts;
}

/** Index of the first pseudo-class/element colon outside brackets/parens/strings. */
function findPseudoIndex(compound: string): number {
  let depth = 0;
  let quote = "";
  for (let i = 0; i < compound.length; i++) {
    const ch = compound.charAt(i);
    if (quote !== "") {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (ch === ":" && depth === 0 && compound.charAt(i + 1) !== ":") return i;
    else if (ch === ":" && depth === 0 && compound.charAt(i + 1) === ":") return i;
  }
  return -1;
}

function appendToCompound(compound: string, suffix: string): string {
  const trimmed = compound.trim();
  if (trimmed.length === 0) return compound;
  if (trimmed.indexOf(SCOPE_ATTR) >= 0) return compound;
  const at = findPseudoIndex(trimmed);
  if (at < 0) return trimmed + suffix;
  return trimmed.substring(0, at) + suffix + trimmed.substring(at);
}

/** Split a complex selector into combinator + compound segments. */
function splitCombinators(selector: string): Array<{ combinator: string; compound: string }> {
  const out: Array<{ combinator: string; compound: string }> = [];
  let combinator = "";
  let start = 0;
  let depth = 0;
  let quote = "";
  for (let i = 0; i < selector.length; i++) {
    const ch = selector.charAt(i);
    if (quote !== "") {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (depth === 0 && (ch === ">" || ch === "+" || ch === "~")) {
      out.push({ combinator: combinator, compound: selector.substring(start, i) });
      combinator = ch;
      start = i + 1;
    } else if (depth === 0 && ch === " ") {
      // Collapse descendant whitespace into a single combinator.
      let j = i;
      while (j < selector.length && (selector.charAt(j) === " " || selector.charAt(j) === "\t" || selector.charAt(j) === "\n")) j++;
      if (start < i) out.push({ combinator: combinator, compound: selector.substring(start, i) });
      combinator = " ";
      start = j;
      i = j - 1;
    }
  }
  if (start < selector.length) out.push({ combinator: combinator, compound: selector.substring(start) });
  return out;
}

const SLOT_PREFIX = "\u0000BZSLOT";
const SLOT_SUFFIX = "\u0000";

function slotToken(index: number): string {
  return SLOT_PREFIX + index.toString() + SLOT_SUFFIX;
}

function isSlotToken(compound: string): boolean {
  return compound.indexOf(SLOT_PREFIX) >= 0;
}

function restoreSlots(selector: string, slots: string[]): string {
  let work = selector;
  for (let i = 0; i < slots.length; i++) {
    work = work.replace(slotToken(i), slots[i]);
  }
  return work;
}

function rewriteSlottedBody(body: string, hostTag: string): string {
  const branches = splitTopLevel(body, ",");
  const out: string[] = [];
  for (let i = 0; i < branches.length; i++) {
    const branch = branches[i].trim();
    const segments = splitCombinators(branch);
    const parts: string[] = [];
    for (let j = 0; j < segments.length; j++) {
      const seg = segments[j];
      parts.push(seg.combinator + appendToCompound(seg.compound, NOT_SCOPE_SELECTOR));
    }
    out.push(hostTag + " > " + parts.join(""));
  }
  return out.join(", ");
}

/** Replace `slot::slotted(...)` / `::slotted(...)` with a host child selector token. */
function replaceSlotted(selector: string, hostTag: string, slots: string[]): string {
  let result = "";
  let i = 0;
  while (i < selector.length) {
    const idx = selector.indexOf("::slotted(", i);
    if (idx < 0) {
      result += selector.substring(i);
      break;
    }
    // Drop the `slot` token immediately before `::slotted(` if present.
    let prefixStart = idx;
    while (prefixStart > i) {
      const ch = selector.charAt(prefixStart - 1);
      if (ch === " " || ch === ">" || ch === "+" || ch === "~" || ch === ",") break;
      prefixStart--;
    }
    let depth = 1;
    let j = idx + "::slotted(".length;
    let quote = "";
    while (j < selector.length && depth > 0) {
      const ch = selector.charAt(j);
      if (quote !== "") {
        if (ch === "\\") j++;
        else if (ch === quote) quote = "";
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "(") depth++;
      else if (ch === ")") depth--;
      j++;
    }
    const body = selector.substring(idx + "::slotted(".length, j - 1);
    const token = slotToken(slots.length);
    slots.push(rewriteSlottedBody(body, hostTag));
    result += selector.substring(i, prefixStart) + token;
    i = j;
  }
  return result;
}

/** Translate `:host` / `:host(...)` / `:host-context(...)` into a selector token. */
function replaceHost(selector: string, hostTag: string, scope: string, slots: string[]): string {
  const hostSelector = hostTag + "[" + HOST_ATTR + "=\"" + scope + "\"]";
  let result = "";
  let i = 0;
  while (i < selector.length) {
    const idx = selector.indexOf(":host", i);
    if (idx < 0) {
      result += selector.substring(i);
      break;
    }
    result += selector.substring(i, idx);
    const next = selector.charAt(idx + 5);
    const token = slotToken(slots.length);
    if (next !== "(") {
      slots.push(hostSelector);
      result += token;
      i = idx + 5;
      continue;
    }
    const isContext = selector.substring(idx, idx + 14) === ":host-context(";
    let depth = 1;
    let j = idx + (isContext ? 14 : 6);
    let quote = "";
    while (j < selector.length && depth > 0) {
      const ch = selector.charAt(j);
      if (quote !== "") {
        if (ch === "\\") j++;
        else if (ch === quote) quote = "";
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "(") depth++;
      else if (ch === ")") depth--;
      j++;
    }
    const body = selector.substring(idx + (isContext ? 14 : 6), j - 1);
    if (isContext) {
      const contexts = splitTopLevel(body, ",");
      const out: string[] = [];
      for (let k = 0; k < contexts.length; k++) {
        const context = contexts[k].trim();
        out.push(context.length > 0 ? context + " " + hostSelector : hostSelector);
      }
      slots.push("(" + out.join(", ") + ")");
    } else {
      const args = splitTopLevel(body, ",");
      const out: string[] = [];
      for (let k = 0; k < args.length; k++) {
        let arg = args[k].trim();
        if (arg.startsWith("&")) arg = arg.substring(1);
        out.push(hostSelector + arg);
      }
      slots.push(out.join(", "));
    }
    result += token;
    i = j;
  }
  return result;
}

function rewriteGlobalSelector(selector: string): string {
  const trimmed = selector.trim();
  if (trimmed.length === 0) return selector;
  const segments = splitCombinators(trimmed);
  const out: string[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    out.push(seg.combinator + appendToCompound(seg.compound, NOT_SCOPE_SELECTOR));
  }
  return out.join("");
}

function rewriteShadowSelector(selector: string, scope: string, hostTag: string): string {
  const slots: string[] = [];
  let work = replaceSlotted(selector, hostTag, slots);
  work = replaceHost(work, hostTag, scope, slots);
  const branches = splitTopLevel(work, ",");
  const out: string[] = [];
  for (let i = 0; i < branches.length; i++) {
    const branch = branches[i].trim();
    if (branch.length === 0) continue;
    const segments = splitCombinators(branch);
    const parts: string[] = [];
    for (let j = 0; j < segments.length; j++) {
      const seg = segments[j];
      const trimmed = seg.compound.trim();
      const body = isSlotToken(trimmed)
        ? trimmed
        : appendToCompound(seg.compound, "[data-bz-scope=\"" + scope + "\"]");
      parts.push(seg.combinator + body);
    }
    out.push(parts.join(""));
  }
  return restoreSlots(out.join(", "), slots);
}

/** Recursively rewrite every style rule selector in `css` (at-rules preserved). */
function transformCss(css: string, rewrite: StyleRewriter): string {
  let out = "";
  let start = 0;
  let i = 0;
  let quote = "";
  while (i < css.length) {
    const ch = css.charAt(i);
    if (quote !== "") {
      if (ch === "\\") i += 2;
      else if (ch === quote) quote = "";
      else i++;
      continue;
    }
    if (ch === "/" && css.charAt(i + 1) === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      i++;
      continue;
    }
    if (ch === "{") {
      const header = stripCssComments(css.substring(start, i)).trim();
      const end = findBlockEnd(css, i);
      const body = css.substring(i + 1, end);
      if (header.startsWith("@")) {
        if (isPassThroughAtRule(header)) out += css.substring(start, end + 1);
        else out += header + " {" + transformCss(body, rewrite) + "}";
      } else if (header.length > 0) {
        const parts = splitTopLevel(header, ",");
        const rewritten: string[] = [];
        for (let k = 0; k < parts.length; k++) {
          const item = rewrite(parts[k]);
          if (item.trim().length > 0) rewritten.push(item.trim());
        }
        if (rewritten.length > 0) out += rewritten.join(", ") + " {" + body + "}";
      }
      start = end + 1;
      i = end + 1;
      continue;
    }
    i++;
  }
  if (start < css.length) out += css.substring(start);
  return out;
}

/** Strip CSS comments before parsing a rule header. */
function stripCssComments(input: string): string {
  let out = "";
  let i = 0;
  while (i < input.length) {
    if (input.charAt(i) === "/" && input.charAt(i + 1) === "*") {
      const end = input.indexOf("*/", i + 2);
      i = end < 0 ? input.length : end + 2;
      continue;
    }
    out += input.charAt(i);
    i++;
  }
  return out;
}

/** Make all document-level CSS ignore elements inside any shadow subtree. */
export function scopeGlobalStyles(css: string): string {
  return transformCss(css, rewriteGlobalSelector);
}

/** Scope a component stylesheet to one shadow root's unique scope id. */
export function scopeShadowStyles(css: string, scope: string, hostTag: string): string {
  return transformCss(css, (selector: string) => rewriteShadowSelector(selector, scope, hostTag.toLowerCase()));
}

/** Extract `<style>` blocks from an HTML fragment so they can be scoped separately. */
export function extractStyleBlocks(html: string): ExtractedStyles {
  const styles: string[] = [];
  let markup = "";
  let i = 0;
  while (i < html.length) {
    const lower = html.toLowerCase();
    const open = lower.indexOf("<style", i);
    if (open < 0) {
      markup += html.substring(i);
      break;
    }
    markup += html.substring(i, open);
    const tagEnd = html.indexOf(">", open);
    if (tagEnd < 0) {
      markup += html.substring(open);
      break;
    }
    const close = lower.indexOf("</style", tagEnd + 1);
    if (close < 0) {
      markup += html.substring(open);
      break;
    }
    const closeTagEnd = html.indexOf(">", close);
    styles.push(html.substring(tagEnd + 1, close));
    i = closeTagEnd < 0 ? html.length : closeTagEnd + 1;
  }
  return { markup: markup, styles: styles };
}

/** Tag every element in `root`'s subtree with the scope attribute. */
export function applyScopeSubtree(root: BlitzNode | null, scope: string, includeRoot: boolean = true): void {
  if (root === null) return;
  const stack: BlitzNode[] = [];
  if (includeRoot) stack.push(root);
  else {
    const children = root.childNodes;
    for (let i = 0; i < children.length; i++) stack.push(children[i]);
  }
  while (stack.length > 0) {
    const cur = stack.pop()!;
    const children = cur.childNodes;
    for (let i = 0; i < children.length; i++) stack.push(children[i]);
    if (cur instanceof BlitzElement && cur.getAttribute(SCOPE_ATTR) !== scope) {
      cur.setAttribute(SCOPE_ATTR, scope);
    }
  }
}

export type ShadowStyleInjector = (scopedCss: string) => void;

/** ShadyDOM-style ShadowRoot: real DOM children carry a unique scope attribute. */
export class BlitzShadowRoot {
  readonly host: BlitzElement;
  readonly mode: "open" | "closed";
  readonly scope: string;
  private injector: ShadowStyleInjector;

  constructor(host: BlitzElement, mode: "open" | "closed", scope: string, injector: ShadowStyleInjector) {
    this.host = host;
    this.mode = mode;
    this.scope = scope;
    this.injector = injector;
  }

  get innerHTML(): string {
    return this.host.innerHTML;
  }
  set innerHTML(html: string) {
    // In this single-tree model, stash existing light DOM children before
    // replacing the host's innerHTML, then restore them (unscoped) in front of
    // the shadow content so `::slotted` can still target them.
    const light = this.host.childNodes;
    const stash = document.createElement("bz-light-stash");
    for (let i = 0; i < light.length; i++) stash.appendChild(light[i]);
    const extracted = extractStyleBlocks(html);
    this.host.innerHTML = extracted.markup;
    applyScopeSubtree(this.host, this.scope, false);
    const saved = stash.childNodes;
    for (let i = saved.length - 1; i >= 0; i--) {
      this.host.insertBefore(saved[i], this.host.firstChild);
    }
    this.inject(extracted.styles);
  }

  get textContent(): string {
    return this.host.textContent;
  }
  set textContent(value: string) {
    this.host.textContent = value;
  }

  get childNodes(): BlitzNode[] { return this.host.childNodes; }
  get children(): BlitzElement[] { return this.host.children; }
  get firstChild(): BlitzNode | null { return this.host.firstChild; }
  get firstElementChild(): BlitzElement | null { return this.host.firstElementChild; }

  appendChild<T extends BlitzNode>(child: T): T {
    if (child instanceof BlitzElement && child.tagName.toLowerCase() === "style") {
      this.inject([child.textContent]);
      return child;
    }
    applyScopeSubtree(child, this.scope);
    this.host.appendChild(child);
    return child;
  }

  insertBefore<T extends BlitzNode>(child: T, ref: BlitzNode | null): T {
    if (child instanceof BlitzElement && child.tagName.toLowerCase() === "style") {
      this.inject([child.textContent]);
      return child;
    }
    applyScopeSubtree(child, this.scope);
    this.host.insertBefore(child, ref);
    return child;
  }

  removeChild<T extends BlitzNode>(child: T): T {
    return this.host.removeChild(child) as T;
  }

  append(...children: Array<BlitzNode | string>): void {
    for (let i = 0; i < children.length; i++) {
      const item = children[i];
      if (typeof item === "string") this.appendChild(document.createTextNode(item));
      else this.appendChild(item);
    }
  }

  querySelector(selector: string): BlitzElement | null {
    return this.host.querySelector(selector);
  }
  querySelectorAll(selector: string): BlitzElement[] {
    return this.host.querySelectorAll(selector);
  }
  getElementById(id: string): BlitzElement | null {
    return this.host.querySelector("#" + id);
  }

  private inject(blocks: string[]): void {
    let css = "";
    for (let i = 0; i < blocks.length; i++) css += blocks[i] + "\n";
    if (css.trim().length === 0) return;
    const scoped = scopeShadowStyles(css, this.scope, this.host.tagName);
    this.injector(scoped);
  }
}
