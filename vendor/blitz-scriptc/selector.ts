//! CSS Selectors Level 4 subset parser and matcher for the Blitz DOM layer.
//!
//! The native Blitz layout engine supports full CSS selectors, while the script
//! DOM layer previously only matched a single compound selector. This module
//! brings `querySelector`, `querySelectorAll`, `matches` and `closest` in line
//! with CSS: comma groups, descendant/child/sibling combinators, attribute
//! operators, structural pseudo-classes and `:not(...)`.

export interface SelectorTarget {
  tagName(): string;
  id(): string;
  classContains(token: string): boolean;
  getAttribute(name: string): string | null;
  /** Nearest ancestor *element*, or null. */
  parent(): SelectorTarget | null;
  /** Nearest preceding element sibling, or null. */
  prevSibling(): SelectorTarget | null;
  /** Nearest following element sibling, or null. */
  nextSibling(): SelectorTarget | null;
  /** Number of child nodes (elements and text), used by `:empty`. */
  childCount(): number;
}

interface AttrMatcher {
  name: string;
  op: string;
  value: string;
  insensitive: boolean;
}

interface PseudoMatcher {
  name: string;
  arg: string;
}

interface CompoundSelector {
  tag: string;
  id: string;
  classes: string[];
  attrs: AttrMatcher[];
  pseudos: PseudoMatcher[];
}

interface SelectorStep {
  /** Combinator linking this step to the previous (right-hand) step. */
  combinator: string;
  compound: CompoundSelector;
}

interface ComplexSelector {
  steps: SelectorStep[];
}

const selectorCache = new Map<string, ComplexSelector[] | null>();

function isWhitespace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f";
}

function splitWhitespace(text: string): string[] {
  const parts: string[] = [];
  let start = -1;
  for (let i = 0; i <= text.length; i++) {
    const ws = i === text.length || isWhitespace(text.charAt(i));
    if (ws && start >= 0) {
      parts.push(text.substring(start, i));
      start = -1;
    } else if (!ws && start < 0) {
      start = i;
    }
  }
  return parts;
}

function splitTopLevel(input: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let bracket = 0;
  let quote = "";
  let start = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charAt(i);
    if (quote.length > 0) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "\"" || ch === "'") { quote = ch; continue; }
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "[") bracket++;
    else if (ch === "]") bracket--;
    else if (ch === separator && depth === 0 && bracket === 0) {
      parts.push(input.substring(start, i));
      start = i + 1;
    }
  }
  parts.push(input.substring(start));
  return parts;
}

/** Find the closing `)`/`]` for a bracket opened at `open`, respecting quotes. */
function findClose(input: string, open: number, matching: string): number {
  let depth = 0;
  let quote = "";
  for (let i = open; i < input.length; i++) {
    const ch = input.charAt(i);
    if (quote.length > 0) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "\"" || ch === "'") { quote = ch; continue; }
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") {
      depth--;
      if (depth === 0 && ch === matching) return i;
    }
  }
  return -1;
}

function readIdentifier(input: string, start: number): string {
  let i = start;
  while (i < input.length) {
    const ch = input.charAt(i);
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (isWhitespace(ch) || ch === "#" || ch === "." || ch === "[" || ch === ":" ||
      ch === ">" || ch === "+" || ch === "~" || ch === ",") break;
    i++;
  }
  return unescapeCss(input.substring(start, i));
}

function unescapeCss(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    if (text.charAt(i) === "\\" && i + 1 < text.length) {
      out += text.charAt(i + 1);
      i++;
    } else {
      out += text.charAt(i);
    }
  }
  return out;
}

function parseAttrMatcher(inner: string): AttrMatcher | null {
  const ops = ["~=", "|=", "^=", "$=", "*=", "="];
  let name = "";
  let op = "";
  let value = "";
  let insensitive = false;
  let pos = 0;
  while (pos < inner.length && !isWhitespace(inner.charAt(pos))) {
    if (inner.charAt(pos) === "=" || inner.charAt(pos) === "~" ||
      inner.charAt(pos) === "|" || inner.charAt(pos) === "^" ||
      inner.charAt(pos) === "$" || inner.charAt(pos) === "*") break;
    name += inner.charAt(pos);
    pos++;
  }
  if (name.length === 0) return null;
  while (pos < inner.length && isWhitespace(inner.charAt(pos))) pos++;
  for (let k = 0; k < ops.length; k++) {
    const candidate = ops[k];
    if (inner.substring(pos, pos + candidate.length) === candidate) {
      op = candidate;
      pos += candidate.length;
      break;
    }
  }
  while (pos < inner.length && isWhitespace(inner.charAt(pos))) pos++;
  if (op.length > 0) {
    if (pos >= inner.length) return null;
    const quote = inner.charAt(pos);
    if (quote === "\"" || quote === "'") {
      pos++;
      let raw = "";
      while (pos < inner.length && inner.charAt(pos) !== quote) {
        if (inner.charAt(pos) === "\\" && pos + 1 < inner.length) pos++;
        raw += inner.charAt(pos);
        pos++;
      }
      if (pos >= inner.length) return null;
      pos++;
      value = unescapeCss(raw);
    } else {
      value = unescapeCss(inner.substring(pos).trim());
    }
  }
  const tail = inner.substring(pos).trim().toLowerCase();
  if (tail === "i" || tail === "s") insensitive = tail === "i";
  else if (tail.length > 0) return null;
  return { name, op, value, insensitive };
}

function parseCompound(text: string): CompoundSelector | null {
  const compound: CompoundSelector = { tag: "", id: "", classes: [], attrs: [], pseudos: [] };
  let i = 0;
  while (i < text.length) {
    const ch = text.charAt(i);
    if (ch === "*") {
      if (compound.tag.length > 0) return null;
      compound.tag = "*";
      i++;
    } else if (ch === "#" || ch === ".") {
      const name = readIdentifier(text, i + 1);
      if (name.length === 0) return null;
      if (ch === "#") compound.id = name;
      else compound.classes.push(name);
      i += 1 + name.length;
    } else if (ch === "[") {
      const end = findClose(text, i, "]");
      if (end < 0) return null;
      // findClose counts both bracket types; ensure the outermost is `]`.
      const attr = parseAttrMatcher(text.substring(i + 1, end));
      if (attr === null) return null;
      compound.attrs.push(attr);
      i = end + 1;
    } else if (ch === ":") {
      if (text.charAt(i + 1) === ":") return null; // pseudo-elements never match elements
      i++;
      let name = "";
      while (i < text.length) {
        const c = text.charAt(i);
        if (isWhitespace(c) || c === "(" || c === ":" || c === "." || c === "#" || c === "[") break;
        name += c;
        i++;
      }
      name = name.toLowerCase();
      if (name.length === 0) return null;
      let arg = "";
      if (text.charAt(i) === "(") {
        const end = findClose(text, i, ")");
        if (end < 0) return null;
        arg = text.substring(i + 1, end);
        i = end + 1;
      }
      compound.pseudos.push({ name, arg });
    } else {
      const name = readIdentifier(text, i);
      if (name.length === 0) return null;
      if (compound.tag.length > 0 || compound.id.length > 0 || compound.classes.length > 0 ||
        compound.attrs.length > 0 || compound.pseudos.length > 0) return null;
      compound.tag = name;
      i += name.length;
    }
  }
  return compound;
}

function parseComplex(group: string): ComplexSelector | null {
  const text = group.trim();
  if (text.length === 0) return null;
  const steps: SelectorStep[] = [];
  let pos = text.length;
  let combinator = "none";
  while (pos > 0) {
    // Skip trailing whitespace before scanning the next compound.
    let end = pos;
    while (end > 0 && isWhitespace(text.charAt(end - 1))) end--;
    if (end === 0) return null;
    // Find the start of this compound by scanning backwards at top level.
    let depth = 0;
    let bracket = 0;
    let quote = "";
    let start = end;
    while (start > 0) {
      const ch = text.charAt(start - 1);
      if (quote.length > 0) {
        if (ch === "\\") { start--; continue; }
        if (ch === quote) quote = "";
        start--;
        continue;
      }
      if (ch === "\"" || ch === "'") { quote = ch; start--; continue; }
      if (ch === ")") depth++;
      else if (ch === "(") depth--;
      else if (ch === "]") bracket++;
      else if (ch === "[") bracket--;
      else if (depth === 0 && bracket === 0 &&
        (isWhitespace(ch) || ch === ">" || ch === "+" || ch === "~")) break;
      start--;
    }
    const compound = parseCompound(text.substring(start, end));
    if (compound === null) return null;
    steps.push({ combinator, compound });
    // Inspect the text immediately left of this compound to determine the
    // combinator linking the next (left-hand) compound.
    let left = start;
    while (left > 0 && isWhitespace(text.charAt(left - 1))) left--;
    if (left === 0) break;
    const prev = text.charAt(left - 1);
    if (prev === ">" || prev === "+" || prev === "~") {
      combinator = prev;
      pos = left - 1;
      if (pos === 0) return null; // leading combinator is invalid
    } else {
      combinator = " ";
      pos = left;
    }
  }
  if (steps.length === 0) return null;
  return { steps };
}

function parseSelector(selector: string): ComplexSelector[] | null {
  const cached = selectorCache.get(selector);
  if (cached !== undefined) return cached;
  const groups = splitTopLevel(selector, ",");
  const parsed: ComplexSelector[] = [];
  for (let i = 0; i < groups.length; i++) {
    const complex = parseComplex(groups[i]);
    if (complex === null) {
      if (selectorCache.size > 256) selectorCache.clear();
      selectorCache.set(selector, null);
      return null;
    }
    parsed.push(complex);
  }
  if (selectorCache.size > 256) selectorCache.clear();
  selectorCache.set(selector, parsed);
  return parsed;
}

function matchAttr(actual: string | null, matcher: AttrMatcher): boolean {
  if (actual === null) return false;
  const expected = matcher.insensitive ? matcher.value.toLowerCase() : matcher.value;
  const value = matcher.insensitive ? actual.toLowerCase() : actual;
  if (matcher.op === "") return true;
  if (matcher.op === "=") return value === expected;
  if (matcher.op === "~=") {
    const words = splitWhitespace(value);
    for (let i = 0; i < words.length; i++) if (words[i] === expected) return true;
    return false;
  }
  if (matcher.op === "|=") return value === expected || value.substring(0, expected.length + 1) === expected + "-";
  if (matcher.op === "^=") return expected.length > 0 && value.substring(0, expected.length) === expected;
  if (matcher.op === "$=") return expected.length > 0 && value.substring(value.length - expected.length) === expected;
  if (matcher.op === "*=") return expected.length > 0 && value.indexOf(expected) >= 0;
  return false;
}

/** Parse the `an+b` form used by `:nth-child` and friends. */
function parseNth(arg: string): (count: number) => boolean {
  const text = arg.trim().toLowerCase();
  if (text === "odd") return (n: number) => n % 2 === 1;
  if (text === "even") return (n: number) => n % 2 === 0;
  const signed = text.replace(/\s+/g, "");
  const idx = signed.indexOf("n");
  if (idx < 0) {
    const fixed = parseInt(signed, 10);
    if (isNaN(fixed)) return () => false;
    return (n: number) => n === fixed;
  }
  const aPart = signed.substring(0, idx);
  let a = 1;
  if (aPart === "-" || aPart === "+") a = aPart === "-" ? -1 : 1;
  else if (aPart.length > 0) {
    a = parseInt(aPart, 10);
    if (isNaN(a)) return () => false;
  }
  const bPart = signed.substring(idx + 1);
  let b = 0;
  if (bPart.length > 0) {
    if (bPart.charAt(0) === "+" || bPart.charAt(0) === "-") b = parseInt(bPart, 10);
    else return () => false;
    if (isNaN(b)) return () => false;
  }
  return (n: number) => {
    const diff = n - b;
    if (a === 0) return diff === 0;
    return diff % a === 0 && diff / a >= 0;
  };
}

function siblingIndex(target: SelectorTarget, direction: number, sameType: boolean): number {
  let count = 1;
  let cur = direction < 0 ? target.prevSibling() : target.nextSibling();
  const tag = target.tagName().toUpperCase();
  while (cur !== null) {
    if (!sameType || cur.tagName().toUpperCase() === tag) count++;
    cur = direction < 0 ? cur.prevSibling() : cur.nextSibling();
  }
  return count;
}

function matchPseudo(pseudo: PseudoMatcher, target: SelectorTarget): boolean {
  const name = pseudo.name;
  if (name === "not") {
    return !matchSelector(pseudo.arg, target);
  }
  if (name === "first-child") return target.prevSibling() === null;
  if (name === "last-child") return target.nextSibling() === null;
  if (name === "only-child") return target.prevSibling() === null && target.nextSibling() === null;
  if (name === "first-of-type") return siblingIndex(target, -1, true) === 1;
  if (name === "last-of-type") return siblingIndex(target, 1, true) === 1;
  if (name === "only-of-type") {
    return siblingIndex(target, -1, true) === 1 && siblingIndex(target, 1, true) === 1;
  }
  if (name === "nth-child" || name === "nth-last-child" ||
    name === "nth-of-type" || name === "nth-last-of-type") {
    const formula = parseNth(pseudo.arg);
    const last = name === "nth-last-child" || name === "nth-last-of-type";
    const sameType = name === "nth-of-type" || name === "nth-last-of-type";
    return formula(siblingIndex(target, last ? 1 : -1, sameType));
  }
  if (name === "empty") return target.childCount() === 0;
  if (name === "root") return target.parent() === null;
  if (name === "disabled") return target.getAttribute("disabled") !== null;
  if (name === "enabled") return target.getAttribute("disabled") === null;
  if (name === "checked") return target.getAttribute("checked") !== null;
  // Dynamic interaction states (:hover, :active, :focus, ...) are owned by the
  // native Blitz engine and are not exposed to the script DOM layer yet.
  return false;
}

function matchCompound(compound: CompoundSelector, target: SelectorTarget): boolean {
  if (compound.tag.length > 0 && compound.tag !== "*" &&
    compound.tag.toUpperCase() !== target.tagName().toUpperCase()) return false;
  if (compound.id.length > 0 && compound.id !== target.id()) return false;
  for (let i = 0; i < compound.classes.length; i++) {
    if (!target.classContains(compound.classes[i])) return false;
  }
  for (let i = 0; i < compound.attrs.length; i++) {
    if (!matchAttr(target.getAttribute(compound.attrs[i].name), compound.attrs[i])) return false;
  }
  for (let i = 0; i < compound.pseudos.length; i++) {
    if (!matchPseudo(compound.pseudos[i], target)) return false;
  }
  return true;
}

function matchSteps(steps: SelectorStep[], index: number, target: SelectorTarget): boolean {
  if (!matchCompound(steps[index].compound, target)) return false;
  if (index === steps.length - 1) return true;
  const combinator = steps[index + 1].combinator;
  if (combinator === ">") {
    const parent = target.parent();
    return parent !== null && matchSteps(steps, index + 1, parent);
  }
  if (combinator === " ") {
    let cur = target.parent();
    while (cur !== null) {
      if (matchSteps(steps, index + 1, cur)) return true;
      cur = cur.parent();
    }
    return false;
  }
  if (combinator === "+") {
    const prev = target.prevSibling();
    return prev !== null && matchSteps(steps, index + 1, prev);
  }
  if (combinator === "~") {
    let cur = target.prevSibling();
    while (cur !== null) {
      if (matchSteps(steps, index + 1, cur)) return true;
      cur = cur.prevSibling();
    }
    return false;
  }
  return false;
}

/** Match a full CSS selector list (comma-separated complex selectors). */
export function matchSelector(selector: string, target: SelectorTarget): boolean {
  const parsed = parseSelector(selector);
  if (parsed === null) return false;
  for (let i = 0; i < parsed.length; i++) {
    if (matchSteps(parsed[i].steps, 0, target)) return true;
  }
  return false;
}
