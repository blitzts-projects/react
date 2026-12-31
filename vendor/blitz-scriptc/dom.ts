/// <reference path="./blitz.d.ts" />
//! Browser-style DOM layer over Blitz's C ABI, for scriptc.
//!
//! This is the surface Vue/React-style renderers talk to: `document.createElement`,
//! `appendChild`, `textContent`, `style`, `classList`, `addEventListener`, etc.
//!
//! Objects here are lightweight handles holding only integer C handles. No
//! second DOM tree is kept on the scriptc side: parent/child/sibling accessors
//! and layout metrics query the C ABI on demand. Wrappers are interned by
//! (doc, handle) so `a === b` holds for the same C node, while all state is
//! read live from Rust. Removed subtrees are evicted from the interning cache.

import { CanvasRenderingContext2D } from "./canvas2d.ts";
import {
  BlitzHistory,
  BlitzLocation,
  DEFAULT_BASE_URL,
  clearHistoryStates,
  clearNavigationState,
  createNavigation,
  parseUrl,
} from "./history.ts";

export const ELEMENT_NODE = 1;
export const TEXT_NODE = 3;
export const COMMENT_NODE = 8;
export const DOCUMENT_NODE = 9;
export const DOCUMENT_FRAGMENT_NODE = 11;

// keyboard_types::Modifiers bit flags used by Blitz.
export const MOD_ALT = 0x01;
export const MOD_ALT_GRAPH = 0x02;
export const MOD_CONTROL = 0x08;
export const MOD_META = 0x40;
export const MOD_SHIFT = 0x200;

const decoder = new TextDecoder();
/// Retained DOM event listeners, keyed by (doc, node handle, event name).
const listeners = new Map<number, Map<string, ((event: BlitzEvent) => void)[]>>();
/// Window-level event listeners, keyed by (doc, event name).
const windowListeners = new Map<number, Map<string, ((event: BlitzEvent) => void)[]>>();

export type FrameRequestCallback = (timestamp: number) => void;

/// rAF IDs are allocated per engine, so callbacks must be keyed by (engine, id).
const frameCallbacks = new Map<number, Map<number, FrameRequestCallback>>();
const frameCallbackEngines = new Map<number, boolean>();

function frameCallbackMap(targetEngine: number): Map<number, FrameRequestCallback> {
  let map = frameCallbacks.get(targetEngine);
  if (map === undefined) {
    map = new Map<number, FrameRequestCallback>();
    frameCallbacks.set(targetEngine, map);
  }
  return map;
}

function ensureFrameCallback(targetEngine: number): void {
  if (frameCallbackEngines.get(targetEngine) === true) return;
  frameCallbackEngines.set(targetEngine, true);
  blitzSetAnimationFrameCallback(targetEngine, (id, timestamp) => {
    const map = frameCallbacks.get(targetEngine);
    if (map === undefined) return;
    const callback = map.get(id);
    if (callback !== undefined) {
      map.delete(id);
      callback(timestamp);
    }
  });
}

/// Drop all JS-side state retained for one document/engine pair.
function clearDocumentState(doc: number, engine: number): void {
  nodeCache.delete(doc);
  listeners.delete(doc);
  windowListeners.delete(doc);
  clearNavigationState(doc);
  frameCallbacks.delete(engine);
  frameCallbackEngines.delete(engine);
}

export class Performance {
  now(): number {
    return blitzNow();
  }
}

export const performance = new Performance();

function readString(fn: (out: Uint8Array) => number): string {
  const out = new Uint8Array(4096);
  const len = fn(out);
  if (len < 0) return "";
  return decoder.decode(out.subarray(0, len));
}

function splitWhitespace(s: string): string[] {
  const result: string[] = [];
  let current = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      if (current.length > 0) {
        result.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) result.push(current);
  return result;
}

function camelToKebab(name: string): string {
  let out = "";
  for (let i = 0; i < name.length; i++) {
    const ch = name.charAt(i);
    if (ch >= "A" && ch <= "Z") {
      if (out.length > 0) out += "-";
      out += ch.toLowerCase();
    } else {
      out += ch;
    }
  }
  return out;
}

/// Intern wrappers by (doc, handle) so JS object identity matches C node identity.
/// Handles are allocated per document, so `doc` must be part of the key.
const nodeCache = new Map<number, Map<number, BlitzNode>>();

function putNode(node: BlitzNode): void {
  let byHandle = nodeCache.get(node.doc);
  if (byHandle === undefined) {
    byHandle = new Map<number, BlitzNode>();
    nodeCache.set(node.doc, byHandle);
  }
  byHandle.set(node.handle, node);
}

function forgetSubtree(handle: number, doc: number): void {
  if (handle === 0) return;
  const children: number[] = [];
  let child = blitzNodeFirstChild(handle);
  while (child !== 0) {
    children.push(child);
    child = blitzNodeNextSibling(child);
  }
  for (let i = 0; i < children.length; i++) forgetSubtree(children[i], doc);
  const byHandle = nodeCache.get(doc);
  if (byHandle !== undefined) byHandle.delete(handle);
}

function wrap(handle: number, doc: number): BlitzNode | null {
  if (handle === 0) return null;
  const byHandle = nodeCache.get(doc);
  if (byHandle !== undefined) {
    const existing = byHandle.get(handle);
    if (existing !== undefined) return existing;
  }
  let node: BlitzNode;
  if (blitzNodeIsElement(handle)) node = new BlitzElement(handle, doc);
  else if (blitzNodeIsText(handle)) node = new BlitzText(handle, doc);
  else node = new BlitzNode(handle, doc);
  putNode(node);
  return node;
}

function listenerKey(handle: number, type: string): string {
  return handle.toString() + ":" + type;
}

function listenerMap(doc: number): Map<string, EventListener[]> {
  let map = listeners.get(doc);
  if (map === undefined) {
    map = new Map<string, EventListener[]>();
    listeners.set(doc, map);
  }
  return map;
}

function windowListenerMap(doc: number): Map<string, EventListener[]> {
  let map = windowListeners.get(doc);
  if (map === undefined) {
    map = new Map<string, EventListener[]>();
    windowListeners.set(doc, map);
  }
  return map;
}

export class DOMRect {
  x: number;
  y: number;
  width: number;
  height: number;
  constructor(x: number, y: number, width: number, height: number) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }
  get top(): number { return this.y; }
  get left(): number { return this.x; }
  get right(): number { return this.x + this.width; }
  get bottom(): number { return this.y + this.height; }
}

export class BlitzEvent {
  type: string;
  target: BlitzNode | null;
  currentTarget: BlitzNode | null;
  clientX: number;
  clientY: number;
  key: number;
  modifiers: number;
  defaultPrevented: boolean = false;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  button: number = 0;
  buttons: number = 0;
  detail: number = 0;
  screenX: number = 0;
  screenY: number = 0;
  pageX: number = 0;
  pageY: number = 0;
  relatedTarget: BlitzNode | null = null;
  isPrimary: boolean = false;
  pointerId: number = 0;
  pointerType: string = "";
  pressure: number = 0;
  charCode: number = 0;
  which: number = 0;
  bubbles: boolean = true;
  cancelable: boolean = true;
  eventPhase: number = 0;
  isTrusted: boolean = true;
  timeStamp: number = 0;
  /** Populated for `popstate` events. */
  state: unknown = null;
  /** Populated for `hashchange` events. */
  oldURL: string = "";
  newURL: string = "";
  constructor(
    type: string,
    target: BlitzNode | null,
    currentTarget: BlitzNode | null,
    clientX: number,
    clientY: number,
    key: number,
    modifiers: number,
    state: unknown = null,
    oldURL: string = "",
    newURL: string = "",
  ) {
    this.type = type;
    this.target = target;
    this.currentTarget = currentTarget;
    this.clientX = clientX;
    this.clientY = clientY;
    this.key = key;
    this.modifiers = modifiers;
    this.altKey = (modifiers & MOD_ALT) !== 0;
    this.ctrlKey = (modifiers & MOD_CONTROL) !== 0;
    this.metaKey = (modifiers & MOD_META) !== 0;
    this.shiftKey = (modifiers & MOD_SHIFT) !== 0;
    this.state = state;
    this.oldURL = oldURL;
    this.newURL = newURL;
  }
  preventDefault: () => void = () => { this.defaultPrevented = true; };
  stopPropagation: () => void = () => {};
}

export type EventListener = (event: BlitzEvent) => void;

export class CSSStyleDeclaration {
  private handle: number;
  // Blitz's style_attribute is not reflected into the DOM `style` attribute,
  // so track inline declarations on this handle to keep getPropertyValue accurate.
  private keys: string[] = [];
  private values: Map<string, string> = new Map<string, string>();

  constructor(handle: number) {
    this.handle = handle;
    this.reload();
  }
  private setEntry(name: string, value: string): void {
    if (!this.values.has(name)) this.keys.push(name);
    this.values.set(name, value);
  }
  private removeEntry(name: string): void {
    if (this.values.has(name)) {
      this.values.delete(name);
      const index = this.keys.indexOf(name);
      if (index >= 0) this.keys.splice(index, 1);
    }
  }
  private reload(): void {
    this.keys = [];
    this.values.clear();
    const raw = readString((out) => blitzNodeGetAttribute(this.handle, "style", out));
    const parts = raw.split(";");
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i].trim();
      const colon = part.indexOf(":");
      if (colon > 0) {
        this.setEntry(part.substring(0, colon).trim(), part.substring(colon + 1).trim());
      }
    }
  }

  setProperty(name: string, value: string): void {
    const css = camelToKebab(name);
    this.setEntry(css, value);
    blitzNodeSetStyle(this.handle, css, value);
  }
  removeProperty(name: string): void {
    const css = camelToKebab(name);
    this.removeEntry(css);
    blitzNodeRemoveStyle(this.handle, css);
  }
  getPropertyValue(name: string): string {
    return this.values.get(camelToKebab(name)) ?? "";
  }
  get cssText(): string {
    let out = "";
    for (let i = 0; i < this.keys.length; i++) {
      const key = this.keys[i];
      out += key + ": " + (this.values.get(key) ?? "") + "; ";
    }
    return out.trim();
  }
  set cssText(value: string) {
    blitzNodeSetAttribute(this.handle, "style", value);
    this.reload();
  }

  // Common camelCase CSS properties (Vue/JSX style objects use these).
  get width(): string { return this.getPropertyValue("width"); }
  set width(v: string) { this.setProperty("width", v); }
  get height(): string { return this.getPropertyValue("height"); }
  set height(v: string) { this.setProperty("height", v); }
  get minWidth(): string { return this.getPropertyValue("min-width"); }
  set minWidth(v: string) { this.setProperty("min-width", v); }
  get minHeight(): string { return this.getPropertyValue("min-height"); }
  set minHeight(v: string) { this.setProperty("min-height", v); }
  get maxWidth(): string { return this.getPropertyValue("max-width"); }
  set maxWidth(v: string) { this.setProperty("max-width", v); }
  get maxHeight(): string { return this.getPropertyValue("max-height"); }
  set maxHeight(v: string) { this.setProperty("max-height", v); }
  get display(): string { return this.getPropertyValue("display"); }
  set display(v: string) { this.setProperty("display", v); }
  get position(): string { return this.getPropertyValue("position"); }
  set position(v: string) { this.setProperty("position", v); }
  get top(): string { return this.getPropertyValue("top"); }
  set top(v: string) { this.setProperty("top", v); }
  get left(): string { return this.getPropertyValue("left"); }
  set left(v: string) { this.setProperty("left", v); }
  get right(): string { return this.getPropertyValue("right"); }
  set right(v: string) { this.setProperty("right", v); }
  get bottom(): string { return this.getPropertyValue("bottom"); }
  set bottom(v: string) { this.setProperty("bottom", v); }
  get margin(): string { return this.getPropertyValue("margin"); }
  set margin(v: string) { this.setProperty("margin", v); }
  get marginTop(): string { return this.getPropertyValue("margin-top"); }
  set marginTop(v: string) { this.setProperty("margin-top", v); }
  get marginRight(): string { return this.getPropertyValue("margin-right"); }
  set marginRight(v: string) { this.setProperty("margin-right", v); }
  get marginBottom(): string { return this.getPropertyValue("margin-bottom"); }
  set marginBottom(v: string) { this.setProperty("margin-bottom", v); }
  get marginLeft(): string { return this.getPropertyValue("margin-left"); }
  set marginLeft(v: string) { this.setProperty("margin-left", v); }
  get padding(): string { return this.getPropertyValue("padding"); }
  set padding(v: string) { this.setProperty("padding", v); }
  get paddingTop(): string { return this.getPropertyValue("padding-top"); }
  set paddingTop(v: string) { this.setProperty("padding-top", v); }
  get paddingRight(): string { return this.getPropertyValue("padding-right"); }
  set paddingRight(v: string) { this.setProperty("padding-right", v); }
  get paddingBottom(): string { return this.getPropertyValue("padding-bottom"); }
  set paddingBottom(v: string) { this.setProperty("padding-bottom", v); }
  get paddingLeft(): string { return this.getPropertyValue("padding-left"); }
  set paddingLeft(v: string) { this.setProperty("padding-left", v); }
  get background(): string { return this.getPropertyValue("background"); }
  set background(v: string) { this.setProperty("background", v); }
  get backgroundColor(): string { return this.getPropertyValue("background-color"); }
  set backgroundColor(v: string) { this.setProperty("background-color", v); }
  get color(): string { return this.getPropertyValue("color"); }
  set color(v: string) { this.setProperty("color", v); }
  get fontSize(): string { return this.getPropertyValue("font-size"); }
  set fontSize(v: string) { this.setProperty("font-size", v); }
  get fontWeight(): string { return this.getPropertyValue("font-weight"); }
  set fontWeight(v: string) { this.setProperty("font-weight", v); }
  get fontFamily(): string { return this.getPropertyValue("font-family"); }
  set fontFamily(v: string) { this.setProperty("font-family", v); }
  get lineHeight(): string { return this.getPropertyValue("line-height"); }
  set lineHeight(v: string) { this.setProperty("line-height", v); }
  get textAlign(): string { return this.getPropertyValue("text-align"); }
  set textAlign(v: string) { this.setProperty("text-align", v); }
  get textDecoration(): string { return this.getPropertyValue("text-decoration"); }
  set textDecoration(v: string) { this.setProperty("text-decoration", v); }
  get opacity(): string { return this.getPropertyValue("opacity"); }
  set opacity(v: string) { this.setProperty("opacity", v); }
  get overflow(): string { return this.getPropertyValue("overflow"); }
  set overflow(v: string) { this.setProperty("overflow", v); }
  get border(): string { return this.getPropertyValue("border"); }
  set border(v: string) { this.setProperty("border", v); }
  get borderRadius(): string { return this.getPropertyValue("border-radius"); }
  set borderRadius(v: string) { this.setProperty("border-radius", v); }
  get borderColor(): string { return this.getPropertyValue("border-color"); }
  set borderColor(v: string) { this.setProperty("border-color", v); }
  get borderWidth(): string { return this.getPropertyValue("border-width"); }
  set borderWidth(v: string) { this.setProperty("border-width", v); }
  get borderTop(): string { return this.getPropertyValue("border-top"); }
  set borderTop(v: string) { this.setProperty("border-top", v); }
  get borderRight(): string { return this.getPropertyValue("border-right"); }
  set borderRight(v: string) { this.setProperty("border-right", v); }
  get borderBottom(): string { return this.getPropertyValue("border-bottom"); }
  set borderBottom(v: string) { this.setProperty("border-bottom", v); }
  get borderLeft(): string { return this.getPropertyValue("border-left"); }
  set borderLeft(v: string) { this.setProperty("border-left", v); }
  get letterSpacing(): string { return this.getPropertyValue("letter-spacing"); }
  set letterSpacing(v: string) { this.setProperty("letter-spacing", v); }
  get boxSizing(): string { return this.getPropertyValue("box-sizing"); }
  set boxSizing(v: string) { this.setProperty("box-sizing", v); }
  get flex(): string { return this.getPropertyValue("flex"); }
  set flex(v: string) { this.setProperty("flex", v); }
  get flexDirection(): string { return this.getPropertyValue("flex-direction"); }
  set flexDirection(v: string) { this.setProperty("flex-direction", v); }
  get flexWrap(): string { return this.getPropertyValue("flex-wrap"); }
  set flexWrap(v: string) { this.setProperty("flex-wrap", v); }
  get justifyContent(): string { return this.getPropertyValue("justify-content"); }
  set justifyContent(v: string) { this.setProperty("justify-content", v); }
  get alignItems(): string { return this.getPropertyValue("align-items"); }
  set alignItems(v: string) { this.setProperty("align-items", v); }
  get gap(): string { return this.getPropertyValue("gap"); }
  set gap(v: string) { this.setProperty("gap", v); }
  get cursor(): string { return this.getPropertyValue("cursor"); }
  set cursor(v: string) { this.setProperty("cursor", v); }
  get zIndex(): string { return this.getPropertyValue("z-index"); }
  set zIndex(v: string) { this.setProperty("z-index", v); }
  get transform(): string { return this.getPropertyValue("transform"); }
  set transform(v: string) { this.setProperty("transform", v); }
  get whiteSpace(): string { return this.getPropertyValue("white-space"); }
  set whiteSpace(v: string) { this.setProperty("white-space", v); }
}

export class DOMTokenList {
  private owner: BlitzElement;
  constructor(owner: BlitzElement) { this.owner = owner; }

  get value(): string {
    return this.owner.getAttribute("class") ?? "";
  }
  set value(v: string) {
    this.owner.setAttribute("class", v);
  }
  private tokens(): string[] {
    return splitWhitespace(this.value.trim());
  }
  private save(tokens: string[]): void {
    this.value = tokens.join(" ");
  }
  contains(token: string): boolean {
    const list = this.tokens();
    for (let i = 0; i < list.length; i++) {
      if (list[i] === token) return true;
    }
    return false;
  }
  add(...tokens: string[]): void {
    const list = this.tokens();
    for (let i = 0; i < tokens.length; i++) {
      if (!this.contains(tokens[i])) list.push(tokens[i]);
    }
    this.save(list);
  }
  remove(...tokens: string[]): void {
    const list = this.tokens();
    const kept: string[] = [];
    for (let i = 0; i < list.length; i++) {
      let drop = false;
      for (let j = 0; j < tokens.length; j++) {
        if (list[i] === tokens[j]) drop = true;
      }
      if (!drop) kept.push(list[i]);
    }
    this.save(kept);
  }
  toggle(token: string, force?: boolean): boolean {
    const present = this.contains(token);
    const shouldAdd = force !== undefined ? force : !present;
    if (shouldAdd) {
      if (!present) this.add(token);
      return true;
    }
    if (present) this.remove(token);
    return false;
  }
  replace(oldToken: string, newToken: string): boolean {
    const list = this.tokens();
    let found = false;
    for (let i = 0; i < list.length; i++) {
      if (list[i] === oldToken) {
        list[i] = newToken;
        found = true;
      }
    }
    if (found) this.save(list);
    return found;
  }
}

export class BlitzNode {
  readonly handle: number;
  readonly doc: number;
  constructor(handle: number, doc: number) {
    this.handle = handle;
    this.doc = doc;
  }

  get nodeType(): number { return ELEMENT_NODE; }
  get nodeName(): string { return "#node"; }
  get parentNode(): BlitzNode | null { return wrap(blitzNodeParent(this.handle), this.doc); }
  get firstChild(): BlitzNode | null { return wrap(blitzNodeFirstChild(this.handle), this.doc); }
  get lastChild(): BlitzNode | null { return wrap(blitzNodeLastChild(this.handle), this.doc); }
  get previousSibling(): BlitzNode | null { return wrap(blitzNodePreviousSibling(this.handle), this.doc); }
  get nextSibling(): BlitzNode | null { return wrap(blitzNodeNextSibling(this.handle), this.doc); }

  get childNodes(): BlitzNode[] {
    const result: BlitzNode[] = [];
    let cur = this.firstChild;
    while (cur !== null) {
      result.push(cur);
      cur = cur.nextSibling;
    }
    return result;
  }

  get textContent(): string {
    return readString((out) => blitzNodeText(this.handle, out));
  }
  set textContent(value: string) {
    blitzNodeSetText(this.handle, value);
  }

  appendChild(child: BlitzNode): BlitzNode {
    if (child instanceof BlitzDocumentFragment) {
      const items = child.takeChildren();
      for (let i = 0; i < items.length; i++) this.appendChild(items[i]);
      return child;
    }
    blitzNodeAppendChild(this.handle, child.handle);
    return child;
  }

  insertBefore(child: BlitzNode, ref: BlitzNode | null): BlitzNode {
    if (child instanceof BlitzDocumentFragment) {
      const items = child.takeChildren();
      for (let i = 0; i < items.length; i++) this.insertBefore(items[i], ref);
      return child;
    }
    blitzNodeInsertBefore(this.handle, child.handle, ref === null ? 0 : ref.handle);
    return child;
  }

  removeChild(child: BlitzNode): BlitzNode {
    forgetSubtree(child.handle, this.doc);
    blitzNodeRemoveChild(this.handle, child.handle);
    return child;
  }

  replaceChild(newChild: BlitzNode, oldChild: BlitzNode): BlitzNode {
    this.insertBefore(newChild, oldChild);
    this.removeChild(oldChild);
    return oldChild;
  }

  remove(): void {
    const parent = this.parentNode;
    if (parent !== null) parent.removeChild(this);
  }

  cloneNode(deep: boolean = false): BlitzNode {
    const handle = blitzNodeClone(this.handle);
    const cloned = wrap(handle, this.doc);
    if (cloned === null) throw new Error("cloneNode failed");
    if (!deep) {
      const children = cloned.childNodes;
      for (let i = 0; i < children.length; i++) cloned.removeChild(children[i]);
    }
    return cloned;
  }

  /** DOM identity is the C handle, not the JS wrapper object. */
  isSameNode(other: BlitzNode | null): boolean {
    return other !== null && this.handle === other.handle;
  }

  contains(other: BlitzNode | null): boolean {
    let h = other === null ? 0 : other.handle;
    while (h !== 0) {
      if (h === this.handle) return true;
      h = blitzNodeParent(h);
    }
    return false;
  }

  get isConnected(): boolean {
    const root = blitzDocumentRoot(this.doc);
    let h = this.handle;
    while (h !== 0) {
      if (h === root) return true;
      h = blitzNodeParent(h);
    }
    return false;
  }
}

export class BlitzText extends BlitzNode {
  get nodeType(): number { return TEXT_NODE; }
  get nodeName(): string { return "#text"; }
  get data(): string { return this.textContent; }
  set data(v: string) { this.textContent = v; }
}

export class BlitzComment extends BlitzNode {
  constructor(handle: number, doc: number) { super(handle, doc); }
  get nodeType(): number { return COMMENT_NODE; }
  get nodeName(): string { return "#comment"; }
  get data(): string { return this.textContent; }
  set data(v: string) { this.textContent = v; }
}

/** Short-lived staging list: children are moved into Blitz on mount, then dropped. */
export class BlitzDocumentFragment extends BlitzNode {
  private staged: BlitzNode[] = [];
  constructor(doc: number) { super(0, doc); }
  get nodeType(): number { return DOCUMENT_FRAGMENT_NODE; }
  get nodeName(): string { return "#document-fragment"; }
  get childNodes(): BlitzNode[] { return this.staged; }
  get firstChild(): BlitzNode | null {
    return this.staged.length > 0 ? this.staged[0] : null;
  }
  takeChildren(): BlitzNode[] {
    const items = this.staged;
    this.staged = [];
    return items;
  }
  appendChild(child: BlitzNode): BlitzNode {
    this.staged.push(child);
    return child;
  }
  insertBefore(child: BlitzNode, ref: BlitzNode | null): BlitzNode {
    if (ref === null) {
      this.staged.push(child);
      return child;
    }
    for (let i = 0; i < this.staged.length; i++) {
      if (this.staged[i].handle === ref.handle) {
        this.staged.splice(i, 0, child);
        return child;
      }
    }
    this.staged.push(child);
    return child;
  }
  removeChild(child: BlitzNode): BlitzNode {
    for (let i = 0; i < this.staged.length; i++) {
      if (this.staged[i].handle === child.handle) {
        this.staged.splice(i, 1);
        break;
      }
    }
    return child;
  }
  get textContent(): string {
    let out = "";
    for (let i = 0; i < this.staged.length; i++) out += this.staged[i].textContent;
    return out;
  }
  set textContent(v: string) {
    this.staged = [];
    if (v.length > 0) {
      this.appendChild(new BlitzText(blitzNodeCreateText(this.doc, v), this.doc));
    }
  }
}

export class BlitzElement extends BlitzNode {
  readonly style: CSSStyleDeclaration;
  readonly classList: DOMTokenList;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private canvasHandle: number = 0;
  constructor(handle: number, doc: number) {
    super(handle, doc);
    this.style = new CSSStyleDeclaration(handle);
    this.classList = new DOMTokenList(this);
  }

  getContext(contextId: string): CanvasRenderingContext2D | null {
    if (contextId !== "2d" || this.tagName !== "CANVAS") return null;
    if (this.ctx2d !== null) return this.ctx2d;
    const w = parseInt(this.getAttribute("width") ?? "300", 10);
    const h = parseInt(this.getAttribute("height") ?? "150", 10);
    const handle = blitzCanvasCreate(w, h);
    blitzCanvasAttach(handle, this.doc, this.handle);
    this.canvasHandle = handle;
    this.ctx2d = new CanvasRenderingContext2D(handle, this);
    return this.ctx2d;
  }

  get width(): number {
    return parseInt(this.getAttribute("width") ?? "300", 10);
  }
  set width(v: number) {
    this.setAttribute("width", v.toString());
    if (this.canvasHandle !== 0) blitzCanvasSetWidth(this.canvasHandle, v);
  }
  get height(): number {
    return parseInt(this.getAttribute("height") ?? "150", 10);
  }
  set height(v: number) {
    this.setAttribute("height", v.toString());
    if (this.canvasHandle !== 0) blitzCanvasSetHeight(this.canvasHandle, v);
  }

  get nodeType(): number { return ELEMENT_NODE; }
  get nodeName(): string { return this.tagName; }
  get tagName(): string {
    return readString((out) => blitzNodeTag(this.handle, out)).toUpperCase();
  }
  get id(): string {
    return this.getAttribute("id") ?? "";
  }
  set id(v: string) { this.setAttribute("id", v); }
  get className(): string {
    return this.getAttribute("class") ?? "";
  }
  set className(v: string) { this.setAttribute("class", v); }

  getAttribute(name: string): string | null {
    const out = new Uint8Array(4096);
    const len = blitzNodeGetAttribute(this.handle, name, out);
    return len < 0 ? null : decoder.decode(out.subarray(0, len));
  }
  setAttribute(name: string, value: string): void {
    blitzNodeSetAttribute(this.handle, name, value);
  }
  removeAttribute(name: string): void {
    blitzNodeRemoveAttribute(this.handle, name);
  }
  hasAttribute(name: string): boolean {
    return this.getAttribute(name) !== null;
  }

  get children(): BlitzElement[] {
    const result: BlitzElement[] = [];
    const all = this.childNodes;
    for (let i = 0; i < all.length; i++) {
      if (all[i] instanceof BlitzElement) result.push(all[i] as BlitzElement);
    }
    return result;
  }
  get firstElementChild(): BlitzElement | null {
    const all = this.children;
    return all.length > 0 ? all[0] : null;
  }
  get lastElementChild(): BlitzElement | null {
    const all = this.children;
    return all.length > 0 ? all[all.length - 1] : null;
  }
  get nextElementSibling(): BlitzElement | null {
    let cur = this.nextSibling;
    while (cur !== null) {
      if (cur instanceof BlitzElement) return cur as BlitzElement;
      cur = cur.nextSibling;
    }
    return null;
  }
  get previousElementSibling(): BlitzElement | null {
    let cur = this.previousSibling;
    while (cur !== null) {
      if (cur instanceof BlitzElement) return cur as BlitzElement;
      cur = cur.previousSibling;
    }
    return null;
  }
  get childElementCount(): number { return this.children.length; }

  get innerHTML(): string {
    return readString((out) => blitzNodeInnerHtml(this.handle, out));
  }
  set innerHTML(html: string) {
    blitzNodeSetInnerHtml(this.handle, html);
  }

  append(...children: (BlitzNode | string)[]): void {
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (typeof child === "string") {
        const handle = blitzNodeCreateText(this.doc, child);
        this.appendChild(new BlitzText(handle, this.doc));
      } else {
        this.appendChild(child);
      }
    }
  }
  prepend(...children: (BlitzNode | string)[]): void {
    let ref = this.firstChild;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      const node: BlitzNode = typeof child === "string"
        ? new BlitzText(blitzNodeCreateText(this.doc, child), this.doc)
        : child;
      this.insertBefore(node, ref);
    }
  }

  addEventListener(type: string, listener: EventListener): void {
    const map = listenerMap(this.doc);
    const key = listenerKey(this.handle, type);
    let list = map.get(key);
    if (list === undefined) {
      list = [];
      map.set(key, list);
      const handle = this.handle;
      const doc = this.doc;
      blitzNodeAddEventListener(
        this.handle,
        type,
        (eventDoc, target, name, x, y, keyCode, mods) => {
          const ev = new BlitzEvent(
            name,
            wrap(target, eventDoc),
            new BlitzElement(handle, doc),
            x,
            y,
            keyCode,
            mods,
          );
          const current = listenerMap(doc).get(listenerKey(handle, name));
          if (current !== undefined) {
            for (let i = 0; i < current.length; i++) current[i](ev);
          }
        },
      );
    }
    list.push(listener);
  }

  removeEventListener(type: string, listener?: EventListener): void {
    const map = listenerMap(this.doc);
    const key = listenerKey(this.handle, type);
    const list = map.get(key);
    if (list === undefined) return;
    if (listener === undefined) {
      map.delete(key);
      blitzNodeRemoveEventListener(this.handle, type);
      return;
    }
    const kept: EventListener[] = [];
    for (let i = 0; i < list.length; i++) {
      if (list[i] !== listener) kept.push(list[i]);
    }
    if (kept.length === 0) {
      map.delete(key);
      blitzNodeRemoveEventListener(this.handle, type);
    } else {
      map.set(key, kept);
    }
  }

  click(): void {
    blitzDocumentSynthesizeClick(this.doc, this.handle);
  }

  private layoutMetrics(): Float64Array | null {
    const buf = new Uint8Array(96);
    if (!blitzNodeLayoutMetrics(this.handle, buf)) return null;
    return new Float64Array(buf.buffer);
  }

  /** Viewport-relative border box. */
  getBoundingClientRect(): DOMRect {
    const m = this.layoutMetrics();
    if (m === null) return new DOMRect(0, 0, 0, 0);
    return new DOMRect(m[0], m[1], m[2], m[3]);
  }

  /** Block-level elements map to a single client rect. */
  getClientRects(): DOMRect[] {
    const m = this.layoutMetrics();
    return m === null ? [] : [new DOMRect(m[0], m[1], m[2], m[3])];
  }

  /** Border-box dimensions in CSS pixels. */
  get offsetWidth(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[2];
  }
  get offsetHeight(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[3];
  }
  /** Offset relative to the layout parent, in CSS pixels. */
  get offsetLeft(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[10];
  }
  get offsetTop(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[11];
  }

  /** Padding-box dimensions (border and scrollbar excluded). */
  get clientWidth(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[4];
  }
  get clientHeight(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[5];
  }

  /** Scrollable content dimensions, at least the padding box. */
  get scrollWidth(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[6];
  }
  get scrollHeight(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[7];
  }
  get scrollLeft(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[8];
  }
  set scrollLeft(v: number) {
    blitzNodeScrollTo(this.handle, v, this.scrollTop);
  }
  get scrollTop(): number {
    const m = this.layoutMetrics();
    return m === null ? 0 : m[9];
  }
  set scrollTop(v: number) {
    blitzNodeScrollTo(this.handle, this.scrollLeft, v);
  }

  scrollTo(x: number, y: number): void {
    blitzNodeScrollTo(this.handle, x, y);
  }
  scrollBy(dx: number, dy: number): void {
    blitzNodeScrollTo(this.handle, this.scrollLeft + dx, this.scrollTop + dy);
  }
  scrollIntoView(options?: ScrollIntoViewOptions): void {
    blitzNodeScrollIntoView(this.handle, scrollPosition(options?.block), scrollPosition(options?.inline));
  }
}

export interface ScrollIntoViewOptions {
  block?: "start" | "center" | "end" | "nearest";
  inline?: "start" | "center" | "end" | "nearest";
  behavior?: "auto" | "instant" | "smooth";
}

function scrollPosition(value: string | undefined): number {
  if (value === "start") return 0;
  if (value === "center") return 1;
  if (value === "end") return 2;
  return 3;
}

export class ComputedStyle {
  private handle: number;
  constructor(handle: number) { this.handle = handle; }
  getPropertyValue(name: string): string {
    return readString((out) => blitzNodeComputedStyle(this.handle, camelToKebab(name), out));
  }
  get color(): string { return this.getPropertyValue("color"); }
  get width(): string { return this.getPropertyValue("width"); }
  get height(): string { return this.getPropertyValue("height"); }
  get backgroundColor(): string { return this.getPropertyValue("background-color"); }
  get fontSize(): string { return this.getPropertyValue("font-size"); }
  get display(): string { return this.getPropertyValue("display"); }
}

/// Window features parsed from `window.open`'s third argument.
export interface WindowFeatures {
  width: number;
  height: number;
  left: number;
  top: number;
  popup: boolean;
  noopener: boolean;
}

/// Optional HTML provider for `window.open(url)`. Return `null` to fall back to `about:blank`.
export type WindowContentLoader = (url: string) => string | null;

const BLANK_HTML = "<!doctype html><html><head><title>about:blank</title></head><body></body></html>";
const windowContent = new Map<string, string>();
let windowContentLoader: WindowContentLoader | null = null;

/** Register the HTML shown when a window is opened at `url` (absolute or relative to the opener). */
export function registerWindowContent(url: string, html: string): void {
  windowContent.set(url, html);
}
export function clearWindowContent(): void {
  windowContent.clear();
}
export function setWindowContentLoader(loader: WindowContentLoader | null): void {
  windowContentLoader = loader;
}

function htmlForUrl(url: string): string {
  const exact = windowContent.get(url);
  if (exact !== undefined) return exact;
  if (windowContentLoader !== null) {
    const loaded = windowContentLoader(url);
    if (loaded !== null) return loaded;
  }
  return BLANK_HTML;
}

export function parseWindowFeatures(features: string): WindowFeatures {
  const result: WindowFeatures = {
    width: 800, height: 600, left: 0, top: 0, popup: false, noopener: false,
  };
  const parts = features.split(",");
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (part.length === 0) continue;
    const eq = part.indexOf("=");
    const key = (eq < 0 ? part : part.substring(0, eq)).trim().toLowerCase();
    const value = eq < 0 ? "yes" : part.substring(eq + 1).trim().toLowerCase();
    if (key === "width" || key === "height" || key === "left" || key === "top") {
      const num = parseInt(value, 10);
      if (key === "width" && num > 0) result.width = num;
      else if (key === "height" && num > 0) result.height = num;
      else if (key === "left") result.left = num;
      else if (key === "top") result.top = num;
    } else if (key === "popup" || key === "noopener") {
      const enabled = value === "yes" || value === "1" || value === "true" || eq < 0;
      if (key === "popup") result.popup = enabled;
      else result.noopener = enabled;
    }
  }
  return result;
}

/// All live windows, starting with the initial global window.
export const openWindows: BlitzWindow[] = [];
let focusedWindow: BlitzWindow | null = null;

function findNamedWindow(name: string): BlitzWindow | null {
  if (name.length === 0) return null;
  for (let i = 0; i < openWindows.length; i++) {
    const w = openWindows[i];
    if (!w.closed && w.name === name) return w;
  }
  return null;
}

function removeOpenWindow(win: BlitzWindow): void {
  const kept: BlitzWindow[] = [];
  for (let i = 0; i < openWindows.length; i++) {
    if (openWindows[i] !== win) kept.push(openWindows[i]);
  }
  openWindows.length = 0;
  for (let i = 0; i < kept.length; i++) openWindows.push(kept[i]);
}

/// Replace an existing window's document (used by `_self` navigation and named-window reuse).
export function navigateWindow(win: BlitzWindow, href: string, html: string): void {
  const oldDoc = win.doc;
  const oldEngine = win.ownedEngine;
  const eng = blitzEngineCreate();
  const handle = blitzDocumentFromHtml(eng, html);
  if (handle === 0) {
    blitzEngineDestroy(eng);
    return;
  }
  const doc = new BlitzDocument(handle, eng, href, win);
  doc.setViewport(win.viewportWidth, win.viewportHeight, 1.0);
  clearDocumentState(oldDoc, oldEngine);
  if (oldEngine !== 0) blitzEngineDestroy(oldEngine);
  win.ownedEngine = eng;
  if (win === window) {
    engine = doc.engine;
    document = doc;
    window = doc.window;
    ownedEngine = eng;
  }
}

/** Web-compatible `window.open(url, target, features)`. */
export function openWindow(
  caller: BlitzWindow,
  url: string = "",
  target: string = "_blank",
  features: string = "",
): BlitzWindow | null {
  const raw = url === undefined ? "" : url;
  const href = raw.length === 0 ? "about:blank" : parseUrl(raw, caller.location.href).href;
  const t = target.trim();
  const lower = t.toLowerCase();
  const named = lower.length > 0 && lower !== "_blank" && lower.charAt(0) !== "_";
  if (lower === "_self" || lower === "_parent" || lower === "_top") {
    navigateWindow(caller, href, htmlForUrl(href));
    return caller;
  }
  const existing = named ? findNamedWindow(t) : null;
  if (existing !== null) {
    navigateWindow(existing, href, htmlForUrl(href));
    existing.focus();
    return existing;
  }
  const feat = parseWindowFeatures(features);
  const eng = blitzEngineCreate();
  const handle = blitzDocumentFromHtml(eng, htmlForUrl(href));
  if (handle === 0) {
    blitzEngineDestroy(eng);
    return null;
  }
  const doc = new BlitzDocument(handle, eng, href);
  doc.setViewport(feat.width, feat.height, 1.0);
  const win = doc.window;
  win.name = named ? t : "";
  win.opener = feat.noopener ? null : caller;
  win.ownedEngine = eng;
  win.popup = feat.popup;
  win.left = feat.left;
  win.top = feat.top;
  win.viewportWidth = feat.width;
  win.viewportHeight = feat.height;
  openWindows.push(win);
  win.focus();
  return win;
}

export class BlitzWindow {
  doc: number;
  engine: number;
  readonly performance: Performance;
  location: BlitzLocation;
  history: BlitzHistory;
  document: BlitzDocument;
  name: string = "";
  opener: BlitzWindow | null = null;
  closed: boolean = false;
  popup: boolean = false;
  left: number = 0;
  top: number = 0;
  viewportWidth: number = 800;
  viewportHeight: number = 600;
  ownedEngine: number = 0;
  focused: boolean = false;
  constructor(doc: number, engine: number, url: string = DEFAULT_BASE_URL, owner: BlitzDocument) {
    this.doc = doc;
    this.engine = engine;
    this.performance = performance;
    this.document = owner;
    const nav = createNavigation(doc, url, (payload) => {
      const event = new BlitzEvent(
        payload.type, null, null, 0, 0, 0, 0,
        payload.state, payload.oldURL, payload.newURL,
      );
      this.dispatchEvent(event);
    });
    this.location = nav.location;
    this.history = nav.history;
  }
  /** Rebind this window to a freshly navigated document/engine. */
  rebind(doc: number, engine: number, url: string, owner: BlitzDocument): void {
    this.doc = doc;
    this.engine = engine;
    this.document = owner;
    const nav = createNavigation(doc, url, (payload) => {
      const event = new BlitzEvent(
        payload.type, null, null, 0, 0, 0, 0,
        payload.state, payload.oldURL, payload.newURL,
      );
      this.dispatchEvent(event);
    });
    this.location = nav.location;
    this.history = nav.history;
  }
  /** Open a new browsing window, or navigate an existing one per Web `window.open` semantics. */
  open(url: string = "", target: string = "_blank", features: string = ""): BlitzWindow | null {
    return openWindow(this, url, target, features);
  }
  close(): void {
    if (this.closed) return;
    this.closed = true;
    const doc = this.doc;
    const eng = this.ownedEngine;
    clearDocumentState(doc, eng);
    removeOpenWindow(this);
    if (focusedWindow === this) focusedWindow = null;
    if (eng !== 0) blitzEngineDestroy(eng);
    if (this === window) ownedEngine = 0;
  }
  focus(): void {
    if (this.closed) return;
    if (focusedWindow !== null) focusedWindow.focused = false;
    focusedWindow = this;
    this.focused = true;
  }
  blur(): void {
    if (focusedWindow === this) focusedWindow = null;
    this.focused = false;
  }
  /** Window-level events (`popstate`, `hashchange`, custom events). */
  addEventListener(type: string, listener: EventListener, _options?: unknown): void {
    const map = windowListenerMap(this.doc);
    let list = map.get(type);
    if (list === undefined) {
      list = [];
      map.set(type, list);
    }
    list.push(listener);
  }
  removeEventListener(type: string, listener?: EventListener, _options?: unknown): void {
    const map = windowListenerMap(this.doc);
    const list = map.get(type);
    if (list === undefined) return;
    if (listener === undefined) {
      map.delete(type);
      return;
    }
    const kept: EventListener[] = [];
    for (let i = 0; i < list.length; i++) {
      if (list[i] !== listener) kept.push(list[i]);
    }
    if (kept.length === 0) map.delete(type);
    else map.set(type, kept);
  }
  dispatchEvent(event: BlitzEvent): boolean {
    const map = windowListeners.get(this.doc);
    const list = map === undefined ? undefined : map.get(event.type);
    if (list !== undefined) {
      const copy = list.slice();
      for (let i = 0; i < copy.length; i++) copy[i](event);
    }
    return !event.defaultPrevented;
  }
  getComputedStyle(element: BlitzElement): ComputedStyle {
    return new ComputedStyle(element.handle);
  }
  get innerWidth(): number {
    const buf = new Uint8Array(12);
    if (!blitzDocumentViewport(this.doc, buf)) return 0;
    return new Float32Array(buf.buffer)[0];
  }
  get innerHeight(): number {
    const buf = new Uint8Array(12);
    if (!blitzDocumentViewport(this.doc, buf)) return 0;
    return new Float32Array(buf.buffer)[1];
  }
  get devicePixelRatio(): number {
    const buf = new Uint8Array(12);
    if (!blitzDocumentViewport(this.doc, buf)) return 1;
    return new Float32Array(buf.buffer)[2];
  }
  private scrollOffset(): Float64Array {
    const buf = new Uint8Array(16);
    if (!blitzDocumentScrollOffset(this.doc, buf)) return new Float64Array(2);
    return new Float64Array(buf.buffer);
  }
  get scrollX(): number { return this.scrollOffset()[0]; }
  get scrollY(): number { return this.scrollOffset()[1]; }
  scrollTo(x: number, y: number): void {
    blitzDocumentScroll(this.doc, x, y);
  }
  scroll(x: number, y: number): void {
    this.scrollTo(x, y);
  }
  scrollBy(dx: number, dy: number): void {
    this.scrollTo(this.scrollX + dx, this.scrollY + dy);
  }
  requestAnimationFrame(callback: FrameRequestCallback): number {
    ensureFrameCallback(this.engine);
    const id = blitzWindowRequestAnimationFrame(this.engine);
    if (id !== 0) frameCallbackMap(this.engine).set(id, callback);
    return id;
  }
  cancelAnimationFrame(id: number): void {
    frameCallbackMap(this.engine).delete(id);
    blitzWindowCancelAnimationFrame(this.engine, id);
  }
  runAnimationFrame(now: number = blitzNow()): number {
    return blitzWindowRunAnimationFrame(this.engine, now);
  }
}

export interface DocumentOptions {
  html?: string;
  /** Author stylesheet injected as a `<style>` element, resolved by Blitz's Stylo cascade. */
  css?: string;
  /** Initial document URL (defaults to `http://localhost/`), also seeds `history`. */
  url?: string;
  width?: number;
  height?: number;
  scale?: number;
  engine?: number;
}

const DEFAULT_HTML = "<!doctype html><html><head><title>Blitz</title></head><body></body></html>";

function findIgnoreCase(text: string, needle: string): number {
  const lowerNeedle = needle.toLowerCase();
  const n = lowerNeedle.length;
  for (let i = 0; i + n <= text.length; i++) {
    if (text.substring(i, i + n).toLowerCase() === lowerNeedle) return i;
  }
  return -1;
}

function escapeStyleClose(css: string): string {
  let result = "";
  let start = 0;
  let i = 0;
  while (i + 7 <= css.length) {
    if (css.substring(i, i + 7).toLowerCase() === "</style") {
      result += css.substring(start, i) + "<\\/style";
      i += 7;
      start = i;
    } else {
      i++;
    }
  }
  return result + css.substring(start);
}

/** Inject `css` as an author `<style>` so Stylo handles selectors, pseudo-classes and specificity. */
function withStylesheet(html: string, css: string): string {
  if (css.length === 0) return html;
  const style = "<style>" + escapeStyleClose(css) + "</style>";
  const headClose = findIgnoreCase(html, "</head");
  if (headClose >= 0) return html.substring(0, headClose) + style + html.substring(headClose);
  const bodyOpen = findIgnoreCase(html, "<body");
  if (bodyOpen >= 0) return html.substring(0, bodyOpen) + style + html.substring(bodyOpen);
  const htmlOpen = findIgnoreCase(html, "<html");
  if (htmlOpen >= 0) return html.substring(0, htmlOpen) + style + html.substring(htmlOpen);
  return style + html;
}

/** Match one or more simple selectors (`tag`, `#id`, `.class`, or combinations). */
function matchesSimpleSelector(el: BlitzElement, groups: string[]): boolean {
  for (let i = 0; i < groups.length; i++) {
    const raw = groups[i].trim();
    if (raw.length === 0) continue;
    let tag = "";
    let id = "";
    const classes: string[] = [];
    let j = 0;
    while (j < raw.length) {
      const ch = raw.charAt(j);
      if (ch === "#" || ch === ".") {
        let k = j + 1;
        while (k < raw.length && raw.charAt(k) !== "#" && raw.charAt(k) !== ".") k++;
        const name = raw.substring(j + 1, k);
        if (ch === "#") id = name;
        else classes.push(name);
        j = k;
      } else {
        tag += ch;
        j++;
      }
    }
    if (tag.length > 0 && el.tagName.toUpperCase() !== tag.toUpperCase()) continue;
    if (id.length > 0 && el.id !== id) continue;
    let ok = true;
    for (let c = 0; c < classes.length; c++) {
      if (!el.classList.contains(classes[c])) ok = false;
    }
    if (ok) return true;
  }
  return false;
}

export class BlitzDocument {
  readonly handle: number;
  readonly engine: number;
  readonly window: BlitzWindow;
  constructor(handle: number, engine: number, url: string = DEFAULT_BASE_URL, ownerWindow?: BlitzWindow) {
    this.handle = handle;
    this.engine = engine;
    if (ownerWindow === undefined) {
      this.window = new BlitzWindow(handle, engine, url, this);
    } else {
      this.window = ownerWindow;
      ownerWindow.rebind(handle, engine, url, this);
    }
  }

  private findChildElement(parent: BlitzNode | null, tag: string): BlitzElement | null {
    if (parent === null) return null;
    const children = parent.childNodes;
    for (let i = 0; i < children.length; i++) {
      if (children[i] instanceof BlitzElement && (children[i] as BlitzElement).tagName === tag) {
        return children[i] as BlitzElement;
      }
    }
    return null;
  }

  get documentElement(): BlitzElement | null {
    return this.findChildElement(wrap(blitzDocumentRoot(this.handle), this.handle), "HTML");
  }
  get head(): BlitzElement | null {
    return this.findChildElement(this.documentElement, "HEAD");
  }
  get body(): BlitzElement | null {
    return this.findChildElement(this.documentElement, "BODY");
  }
  get defaultView(): BlitzWindow {
    return this.window;
  }
  get location(): BlitzLocation {
    return this.window.location;
  }
  get URL(): string {
    return this.window.location.href;
  }
  get baseURI(): string {
    return this.window.location.href;
  }
  get title(): string {
    const title = this.findChildElement(this.head, "TITLE");
    return title === null ? "" : title.textContent;
  }
  set title(v: string) {
    const head = this.head;
    if (head === null) return;
    let title = this.findChildElement(head, "TITLE");
    if (title === null) {
      title = this.createElement("title");
      head.appendChild(title);
    }
    title.textContent = v;
  }

  createElement(tagName: string): BlitzElement {
    const handle = blitzNodeCreateElement(this.handle, tagName);
    if (handle === 0) throw new Error("createElement failed: " + tagName);
    const el = new BlitzElement(handle, this.handle);
    putNode(el);
    return el;
  }
  createTextNode(data: string): BlitzText {
    const handle = blitzNodeCreateText(this.handle, data);
    if (handle === 0) throw new Error("createTextNode failed");
    const text = new BlitzText(handle, this.handle);
    putNode(text);
    return text;
  }
  createComment(data: string): BlitzComment {
    const handle = blitzNodeCreateComment(this.handle, data);
    if (handle === 0) throw new Error("createComment failed");
    const comment = new BlitzComment(handle, this.handle);
    putNode(comment);
    return comment;
  }
  createDocumentFragment(): BlitzDocumentFragment {
    return new BlitzDocumentFragment(this.handle);
  }

  getElementById(id: string): BlitzElement | null {
    const handle = blitzDocumentGetElementById(this.handle, id);
    return handle === 0 ? null : new BlitzElement(handle, this.handle);
  }

  /** Find the first element matching simple selectors (`tag`, `#id`, `.class`, comma-separated). */
  querySelector(selector: string): BlitzElement | null {
    const groups = selector.split(",");
    return this.querySelectorIn(blitzDocumentRoot(this.handle), groups);
  }
  private querySelectorIn(handle: number, groups: string[]): BlitzElement | null {
    if (handle === 0) return null;
    if (blitzNodeIsElement(handle)) {
      const element = new BlitzElement(handle, this.handle);
      if (matchesSimpleSelector(element, groups)) return element;
    }
    let child = blitzNodeFirstChild(handle);
    while (child !== 0) {
      const hit = this.querySelectorIn(child, groups);
      if (hit !== null) return hit;
      child = blitzNodeNextSibling(child);
    }
    return null;
  }

  setViewport(width: number, height: number, scale: number = 1.0): void {
    blitzDocumentSetViewport(this.handle, width, height, scale);
  }
  resolve(nowMs: number = 0): void {
    blitzDocumentResolve(this.handle, nowMs);
  }
  poll(): boolean {
    return blitzDocumentPoll(this.handle);
  }
  render(pixels: Uint8Array): number {
    return blitzDocumentRender(this.handle, pixels);
  }
  savePng(path: string): number {
    return blitzDocumentSavePng(this.handle, path);
  }
  synthesizeClick(node: BlitzNode): void {
    blitzDocumentSynthesizeClick(this.handle, node.handle);
  }
  /** Dispatch a pointer event (kind: 1=down, 2=up, 3=move) to drive :hover/:active. */
  dispatchPointer(kind: number, x: number, y: number, button: number = 0, modifiers: number = 0): void {
    blitzDocumentDispatchPointer(this.handle, kind, x, y, button, modifiers);
  }
  destroy(): void {
    const eng = this.window.ownedEngine;
    clearDocumentState(this.handle, this.engine);
    blitzDocumentDestroy(this.handle);
    if (eng !== 0) {
      this.window.ownedEngine = 0;
      blitzEngineDestroy(eng);
      if (this === document) ownedEngine = 0;
    }
  }
}

export let engine: number;
export let document: BlitzDocument;
export let window: BlitzWindow;

export function createDocument(options: DocumentOptions = {}): BlitzDocument {
  const eng = options.engine !== undefined ? options.engine : blitzEngineCreate();
  const html = withStylesheet(
    options.html !== undefined ? options.html : DEFAULT_HTML,
    options.css !== undefined ? options.css : "",
  );
  const handle = blitzDocumentFromHtml(eng, html);
  if (handle === 0) throw new Error("failed to parse HTML");
  const doc = new BlitzDocument(
    handle,
    eng,
    options.url !== undefined ? options.url : DEFAULT_BASE_URL,
  );
  doc.setViewport(
    options.width !== undefined ? options.width : 800,
    options.height !== undefined ? options.height : 600,
    options.scale !== undefined ? options.scale : 1.0,
  );
  return doc;
}

export function setDocument(doc: BlitzDocument): void {
  engine = doc.engine;
  document = doc;
  window = doc.window;
}

let ownedEngine: number = 0;

export function requestAnimationFrame(callback: FrameRequestCallback): number {
  return window.requestAnimationFrame(callback);
}

export function cancelAnimationFrame(id: number): void {
  window.cancelAnimationFrame(id);
}

export function open(url: string = "", target: string = "_blank", features: string = ""): BlitzWindow | null {
  return window.open(url, target, features);
}

export function init(options: DocumentOptions = {}): BlitzDocument {
  for (let i = openWindows.length - 1; i >= 0; i--) {
    openWindows[i].close();
  }
  if (ownedEngine !== 0) {
    blitzEngineDestroy(ownedEngine);
    ownedEngine = 0;
    nodeCache.clear();
    listeners.clear();
    windowListeners.clear();
    clearHistoryStates();
    frameCallbacks.clear();
    frameCallbackEngines.clear();
  }
  const opts: DocumentOptions = {
    html: options.html,
    css: options.css,
    url: options.url,
    width: options.width,
    height: options.height,
    scale: options.scale,
  };
  const eng = blitzEngineCreate();
  ownedEngine = eng;
  opts.engine = eng;
  const doc = createDocument(opts);
  setDocument(doc);
  window.ownedEngine = ownedEngine;
  window.viewportWidth = window.innerWidth;
  window.viewportHeight = window.innerHeight;
  openWindows.push(window);
  window.focus();
  return doc;
}

export { parseUrl };

// Default browser-like globals are ready on import. Call init({ html }) to reset.
init();
