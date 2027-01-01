/// <reference path="./blitz.d.ts" />
import { BlitzEvent, type EventListener, EVENT_FLAG_PREVENT_DEFAULT, EVENT_FLAG_STOP_IMMEDIATE, EVENT_FLAG_STOP_PROPAGATION, EVENT_PHASE_AT_TARGET, EVENT_PHASE_BUBBLING, EVENT_PHASE_CAPTURING, MOD_ALT, MOD_CONTROL, MOD_META, MOD_SHIFT } from "./event-base.ts";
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
import { forgetDocument, registerDocumentEngine } from "./layout-hub.ts";
import {
  MUTATION_ATTRIBUTES,
  MUTATION_CHARACTER_DATA,
  MUTATION_CHILD_LIST,
  emitMutation,
} from "./mutations.ts";
import {
  BlitzHistory,
  BlitzLocation,
  DEFAULT_BASE_URL,
  clearHistoryStates,
  clearNavigationState,
  createNavigation,
  parseUrl,
} from "./history.ts";
import {
  File,
  FileList,
  registerVirtualFile,
  selectedFiles,
  setFileDialogResult,
} from "./files.ts";
import {
  Request,
  type RequestInit,
  fetch as domFetch,
} from "./fetch.ts";
import { AbortError, isAbortError } from "./abort.ts";
import { Blob, FormData, encodeFormData, formDataBoundary } from "./form-data.ts";
import { DOMStringMap } from "./dataset.ts";
import { CSS } from "./css-utils.ts";
import { FileReader, URLSearchParams } from "./file-reader.ts";
import { Navigator, navigator } from "./navigator.ts";
import {
  ClipboardEvent as DomClipboardEvent, CompositionEvent as DomCompositionEvent,
  CustomEvent as DomCustomEvent, DragEvent as DomDragEvent, ErrorEvent as DomErrorEvent,
  Event as DomEvent, FocusEvent as DomFocusEvent, InputEvent as DomInputEvent,
  KeyboardEvent as DomKeyboardEvent, MessageEvent as DomMessageEvent,
  MouseEvent as DomMouseEvent, PointerEvent as DomPointerEvent,
  StorageEvent as DomStorageEvent, UIEvent as DomUIEvent, WheelEvent as DomWheelEvent,
} from "./events.ts";
import { Storage, localStorage, sessionStorage } from "./storage.ts";
import {
  IntersectionObserver, MutationObserver, ResizeObserver, matchMedia,
} from "./observers.ts";
import {
  BlitzShadowRoot,
  HOST_ATTR,
  scopeGlobalStyles,
  type ShadowRootInit,
} from "./shadow-dom.ts";
import { matchSelector, type SelectorTarget } from "./selector.ts";

export {
  BlitzElement as HTMLElement,
  BlitzShadowRoot as ShadowRoot,
  CSS, FileReader, IntersectionObserver, MutationObserver, ResizeObserver, URLSearchParams,
  matchMedia, navigator,
  DomClipboardEvent as ClipboardEvent, DomCompositionEvent as CompositionEvent,
  DomCustomEvent as CustomEvent, DomDragEvent as DragEvent, DomErrorEvent as ErrorEvent,
  DomEvent as Event, DomFocusEvent as FocusEvent, DomInputEvent as InputEvent,
  DomKeyboardEvent as KeyboardEvent, DomMessageEvent as MessageEvent,
  DomMouseEvent as MouseEvent, DomPointerEvent as PointerEvent,
  DomStorageEvent as StorageEvent, DomUIEvent as UIEvent, DomWheelEvent as WheelEvent,
  AbortError, Blob, DOMStringMap, File, FileList, FormData,
  Request, Storage, domFetch as fetch, encodeFormData, formDataBoundary,
  isAbortError, localStorage, sessionStorage, setFileDialogResult, registerVirtualFile,
};

/** Serialize a form's data set (including selected files) to JSON without sending it. */
export function serializeForm(form: BlitzElement, submitter?: BlitzElement): string {
  const out = new Uint8Array(65536);
  const len = blitzDocumentSerializeForm(form.doc, form.handle, submitter?.handle ?? 0, out);
  return len < 0 ? "" : decoder.decode(out.subarray(0, len));
}

export const ELEMENT_NODE = 1;
export const TEXT_NODE = 3;
export const COMMENT_NODE = 8;
export const DOCUMENT_NODE = 9;
export const DOCUMENT_FRAGMENT_NODE = 11;

export {
  EVENT_FLAG_PREVENT_DEFAULT, EVENT_FLAG_STOP_IMMEDIATE, EVENT_FLAG_STOP_PROPAGATION,
  EVENT_PHASE_AT_TARGET, EVENT_PHASE_BUBBLING, EVENT_PHASE_CAPTURING,
  MOD_ALT, MOD_ALT_GRAPH, MOD_CONTROL, MOD_META, MOD_SHIFT,
} from "./event-base.ts";

export interface AddEventListenerOptions {
  capture?: boolean;
  once?: boolean;
  passive?: boolean;
  signal?: unknown;
}

// scriptc cannot call methods or set properties on a host AbortSignal through a
// structural interface type, and storing it in an interface-typed field bypasses
// the `aborted` getter. Keep it as `unknown` and read through an `unknown`
// parameter so dynamic dispatch invokes the getter on every check.
interface ListenerEntry {
  listener: EventListener;
  once: boolean;
  passive: boolean;
  signal: unknown;
}

interface WindowListenerEntry {
  listener: EventListener;
  once: boolean;
  signal: unknown;
}

function signalOf(options?: boolean | AddEventListenerOptions): unknown {
  if (typeof options === "boolean" || options === undefined) return undefined;
  return options.signal;
}

function isAborted(signal: unknown): boolean {
  if (signal === undefined || signal === null) return false;
  return (signal as { readonly aborted: boolean }).aborted;
}

function pruneListeners(list: ListenerEntry[]): ListenerEntry[] {
  const kept: ListenerEntry[] = [];
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (!isAborted(entry.signal)) kept.push(entry);
  }
  return kept;
}

function pruneWindowListeners(list: WindowListenerEntry[]): WindowListenerEntry[] {
  const kept: WindowListenerEntry[] = [];
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (!isAborted(entry.signal)) kept.push(entry);
  }
  return kept;
}

const decoder = new TextDecoder();
const encoder = new TextEncoder();
/// Resource bytes keyed by resolved URL, used by Blitz's NetProvider.
const resourceContents = new Map<string, Uint8Array>();
let resourceLoader: ((url: string) => Uint8Array | string | null) | null = null;
/// Retained DOM event listeners, keyed by (doc, node handle, event name, capture).
const listeners = new Map<number, Map<string, ListenerEntry[]>>();
/// Window-level event listeners, keyed by (doc, event name).
const windowListeners = new Map<number, Map<string, WindowListenerEntry[]>>();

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

function decodeDataUrlBytes(url: string): Uint8Array | null {
  if (url.length < 6 || url.substring(0, 5).toLowerCase() !== "data:") return null;
  const comma = url.indexOf(",");
  if (comma < 0) return null;
  const meta = url.substring(5, comma).toLowerCase();
  const payload = url.substring(comma + 1);
  if (meta.indexOf(";base64") < 0) {
    try {
      return encoder.encode(decodeURIComponent(payload));
    } catch {
      return encoder.encode(payload);
    }
  }
  let clean = "";
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charAt(i);
    if (ch === " " || ch === "\n" || ch === "\r" || ch === "\t") continue;
    clean += ch;
  }
  let end = clean.length;
  while (end > 0 && clean.charAt(end - 1) === "=") end--;
  if (end === 0 || end % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((end * 3) / 4));
  let acc = 0;
  let bits = 0;
  let pos = 0;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (let i = 0; i < end; i++) {
    const v = alphabet.indexOf(clean.charAt(i));
    if (v < 0) return null;
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      if (pos < out.length) {
        out[pos] = (acc >> bits) & 255;
        pos++;
      }
    }
  }
  return pos === out.length ? out : out.subarray(0, pos);
}

function resolveResource(url: string): Uint8Array | null {
  const cached = resourceContents.get(url);
  if (cached !== undefined) return cached;
  if (url.length > 5 && url.substring(0, 5).toLowerCase() === "data:") {
    const decoded = decodeDataUrlBytes(url);
    if (decoded !== null) {
      resourceContents.set(url, decoded);
      return decoded;
    }
  }
  if (resourceLoader !== null) {
    const loaded = resourceLoader(url);
    if (loaded !== null) {
      return typeof loaded === "string" ? encoder.encode(loaded) : loaded;
    }
  }
  return null;
}

/** Register in-memory bytes for a resource URL (relative to `DEFAULT_BASE_URL`). */
export function registerResourceContent(url: string, content: string | Uint8Array): void {
  resourceContents.set(url, typeof content === "string" ? encoder.encode(content) : content);
}

/** Clear all registered resource contents. */
export function clearResourceContent(): void {
  resourceContents.clear();
}

/** Install a fallback loader called for URLs not found in `resourceContents`. */
export function setResourceLoader(
  loader: ((url: string) => Uint8Array | string | null) | null,
): void {
  resourceLoader = loader;
}

/** Synchronously load a registered resource as bytes. */
export function loadResource(url: string): Uint8Array | null {
  return resolveResource(url);
}

function ensureResourceCallback(targetEngine: number): void {
  blitzSetResourceCallback(targetEngine, (url, requestId) => {
    const data = resolveResource(url);
    // The C side resolves the owning document from `requestId`; pass 0 here.
    if (data !== null) {
      blitzDocumentProvideResource(0, requestId, data);
      return;
    }
    // Remote resources referenced by `<img src>` / CSS cannot be served by the
    // synchronous resource callback directly. Fetch through the host's native
    // fetch and provide the bytes when they arrive, caching them for later frames.
    if (url.startsWith("http://") || url.startsWith("https://")) {
      domFetch(url).then((response: Response) => {
        if (!response.ok) throw new Error("HTTP " + String(response.status));
        return response.arrayBuffer();
      }).then((buffer: ArrayBuffer) => {
        const bytes = new Uint8Array(buffer);
        registerResourceContent(url, bytes);
        blitzDocumentProvideResource(0, requestId, bytes);
      }).catch(() => {
        blitzDocumentFailResource(0, requestId, "resource fetch failed: " + url);
      });
      return;
    }
    blitzDocumentFailResource(0, requestId, "resource not found: " + url);
  });
}

/// Drop all JS-side state retained for one document/engine pair.
function clearDocumentState(doc: number, engine: number): void {
  nodeCache.delete(doc);
  listeners.delete(doc);
  windowListeners.delete(doc);
  clearNavigationState(doc);
  forgetDocument(doc);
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
  if (blitzNodeIsElement(handle)) {
    const tag = customElementDefs.size === 0
      ? ""
      : readString((out) => blitzNodeTag(handle, out)).toLowerCase();
    node = adoptCustomElement(tag, handle, doc);
  }
  else if (blitzNodeIsText(handle)) node = new BlitzText(handle, doc);
  else node = new BlitzNode(handle, doc);
  putNode(node);
  return node;
}

/** Resolve a live C handle to its interned wrapper (for mutation records). */
export function wrapNode(handle: number, doc: number): BlitzNode | null {
  return wrap(handle, doc);
}

// --- Custom Elements v1 (Light DOM) ---
// `ffi.json` cannot register custom element constructors in Rust, but the TS
// wrapper layer owns element identity and every DOM mutation, so autonomous
// custom elements can be implemented with zero C ABI changes.

export type CustomElementConstructor = { new (): BlitzElement };

interface CustomElementDef {
  ctor: CustomElementConstructor;
  observed: string[];
  upgraded: Set<string>;
}

const customElementDefs = new Map<string, CustomElementDef>();
const customElementResolvers = new Map<string, Array<(ctor: CustomElementConstructor) => void>>();

function customDefOf(el: BlitzElement): CustomElementDef | null {
  if (customElementDefs.size === 0) return null;
  return customElementDefs.get(el.tagName.toLowerCase()) ?? null;
}

function adoptCustomElement(tag: string, handle: number, doc: number): BlitzElement {
  const def = customElementDefs.get(tag);
  const el = def !== undefined ? new def.ctor() : new BlitzElement();
  el._adoptElement(handle, doc);
  return el;
}

function nodeKey(node: BlitzNode): string {
  return node.doc.toString() + ":" + node.handle.toString();
}

/**
 * Upgrade custom elements in `root`'s subtree and emit lifecycle callbacks.
 * `forceNotify` is used for explicit connect/disconnect transitions, so an
 * already-upgraded element still receives the callback on re-insertion.
 */
function upgradeSubtree(root: BlitzNode | null, connected: boolean, forceNotify: boolean): void {
  if (root === null) return;
  const stack: BlitzNode[] = [root];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    const children = cur.childNodes;
    for (let i = 0; i < children.length; i++) stack.push(children[i]);
    if (!(cur instanceof BlitzElement)) continue;
    const tag = cur.tagName.toLowerCase();
    const def = customElementDefs.get(tag);
    if (def === undefined) continue;
    const key = nodeKey(cur);
    const firstUpgrade = !def.upgraded.has(key);
    if (firstUpgrade) {
      def.upgraded.add(key);
      putNode(adoptCustomElement(tag, cur.handle, cur.doc));
    }
    const el = wrap(cur.handle, cur.doc)! as BlitzElement;
    if (firstUpgrade) {
      // HTML upgrade order: observed attributes first, then connection.
      for (let i = 0; i < def.observed.length; i++) {
        const attr = def.observed[i];
        el.attributeChangedCallback(attr, null, el.getAttribute(attr));
      }
    }
    if (connected && (firstUpgrade || forceNotify)) el.connectedCallback();
    else if (!connected && forceNotify) el.disconnectedCallback();
  }
}

function notifyConnection(node: BlitzNode, connected: boolean): void {
  upgradeSubtree(node, connected, true);
}

function isObservedAttribute(def: CustomElementDef, name: string): boolean {
  const lower = name.toLowerCase();
  for (let i = 0; i < def.observed.length; i++) {
    if (def.observed[i].toLowerCase() === lower) return true;
  }
  return false;
}

function upgradeDocument(doc: BlitzDocument): void {
  upgradeSubtree(wrap(blitzDocumentRoot(doc.handle), doc.handle), true, false);
}

export class CustomElementRegistry {
  define(name: string, ctor: CustomElementConstructor, _options?: unknown): void {
    const tag = name.toLowerCase();
    if (tag.indexOf("-") < 0) throw new Error("InvalidCustomElementName: " + name);
    if (customElementDefs.has(tag)) throw new Error("NotSupportedError: already defined " + name);
    // scriptc cannot read static properties off a construct-signature type,
    // so snapshot `observedAttributes` via a Record view at registration time.
    const meta = ctor as unknown as Record<string, unknown>;
    const rawObserved = meta["observedAttributes"];
    const observed: string[] = rawObserved !== undefined ? (rawObserved as string[]) : [];
    customElementDefs.set(tag, {
      ctor: ctor,
      observed: observed,
      upgraded: new Set<string>(),
    });
    const resolvers = customElementResolvers.get(tag);
    if (resolvers !== undefined) {
      for (let i = 0; i < resolvers.length; i++) resolvers[i](ctor);
      customElementResolvers.delete(tag);
    }
    if (typeof document !== "undefined" && document !== undefined) upgradeDocument(document);
  }
  get(name: string): CustomElementConstructor | undefined {
    const def = customElementDefs.get(name.toLowerCase());
    return def === undefined ? undefined : def.ctor;
  }
  whenDefined(name: string): Promise<CustomElementConstructor> {
    const tag = name.toLowerCase();
    const def = customElementDefs.get(tag);
    if (def !== undefined) return Promise.resolve(def.ctor);
    return new Promise<CustomElementConstructor>((resolve) => {
      let list = customElementResolvers.get(tag);
      if (list === undefined) {
        list = [];
        customElementResolvers.set(tag, list);
      }
      list.push(resolve);
    });
  }
  upgrade(root: BlitzNode): void {
    upgradeSubtree(root, root.isConnected, true);
  }
}

export const customElements = new CustomElementRegistry();

/** True when `nodeHandle` is `ancestorHandle` or lives below it. */
export function hasAncestor(nodeHandle: number, ancestorHandle: number): boolean {
  let h = nodeHandle;
  while (h !== 0) {
    if (h === ancestorHandle) return true;
    h = blitzNodeParent(h);
  }
  return false;
}

function listenerKey(handle: number, type: string, capture: boolean): string {
  return handle.toString() + ":" + type + ":" + (capture ? "1" : "0");
}

function listenerMap(doc: number): Map<string, ListenerEntry[]> {
  let map = listeners.get(doc);
  if (map === undefined) {
    map = new Map<string, ListenerEntry[]>();
    listeners.set(doc, map);
  }
  return map;
}

function windowListenerKey(type: string, capture: boolean): string {
  return type + ":" + (capture ? "1" : "0");
}

function windowListenerMap(doc: number): Map<string, WindowListenerEntry[]> {
  let map = windowListeners.get(doc);
  if (map === undefined) {
    map = new Map<string, WindowListenerEntry[]>();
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

export { BlitzEvent } from "./event-base.ts";
export type { EventListener } from "./event-base.ts";

export class CSSStyleDeclaration {
  private handle: number;
  private doc: number;
  // Blitz's style_attribute is not reflected into the DOM `style` attribute,
  // so track inline declarations on this handle to keep getPropertyValue accurate.
  private keys: string[] = [];
  private values: Map<string, string> = new Map<string, string>();

  constructor(handle: number, doc: number) {
    this.handle = handle;
    this.doc = doc;
    this.reload();
  }
  /** Rebind after an unbound custom element instance is adopted by the engine. */
  _adopt(handle: number, doc: number): void {
    this.handle = handle;
    this.doc = doc;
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
    emitMutation(MUTATION_ATTRIBUTES, this.handle, this.doc, "style");
  }
  removeProperty(name: string): void {
    const css = camelToKebab(name);
    this.removeEntry(css);
    blitzNodeRemoveStyle(this.handle, css);
    emitMutation(MUTATION_ATTRIBUTES, this.handle, this.doc, "style");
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
  handle: number;
  doc: number;
  constructor(handle: number = 0, doc: number = 0) {
    this.handle = handle;
    this.doc = doc;
  }
  /** Two-stage construction hook for custom elements (`super()` runs unbound). */
  _adopt(handle: number, doc: number): void {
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
    const wasConnected = this.isConnected;
    const before = this.nodeType === ELEMENT_NODE ? this.childNodes : [];
    blitzNodeSetText(this.handle, value);
    emitMutation(
      this.nodeType === ELEMENT_NODE ? MUTATION_CHILD_LIST : MUTATION_CHARACTER_DATA,
      this.handle,
      this.doc,
    );
    if (wasConnected) {
      for (let i = 0; i < before.length; i++) notifyConnection(before[i], false);
    }
    for (let i = 0; i < before.length; i++) forgetSubtree(before[i].handle, this.doc);
  }

  appendChild(child: BlitzNode): BlitzNode {
    if (child instanceof BlitzDocumentFragment) {
      const items = child.takeChildren();
      for (let i = 0; i < items.length; i++) this.appendChild(items[i]);
      return child;
    }
    blitzNodeAppendChild(this.handle, child.handle);
    emitMutation(MUTATION_CHILD_LIST, this.handle, this.doc);
    if (this.isConnected) notifyConnection(child, true);
    return child;
  }

  insertBefore(child: BlitzNode, ref: BlitzNode | null): BlitzNode {
    if (child instanceof BlitzDocumentFragment) {
      const items = child.takeChildren();
      for (let i = 0; i < items.length; i++) this.insertBefore(items[i], ref);
      return child;
    }
    blitzNodeInsertBefore(this.handle, child.handle, ref === null ? 0 : ref.handle);
    emitMutation(MUTATION_CHILD_LIST, this.handle, this.doc);
    if (this.isConnected) notifyConnection(child, true);
    return child;
  }

  removeChild(child: BlitzNode): BlitzNode {
    const wasConnected = child.isConnected;
    forgetSubtree(child.handle, this.doc);
    blitzNodeRemoveChild(this.handle, child.handle);
    emitMutation(MUTATION_CHILD_LIST, this.handle, this.doc);
    if (wasConnected) notifyConnection(child, false);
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

  /** Form control value (or the `value` attribute). Also available on `BlitzEvent.target`. */
  get value(): string {
    const out = new Uint8Array(4096);
    const len = blitzNodeGetValue(this.handle, out);
    if (len < 0) return "";
    return decoder.decode(out.subarray(0, len));
  }
  set value(v: string) {
    blitzNodeSetValue(this.handle, v);
  }
  get checked(): boolean {
    return blitzNodeGetChecked(this.handle);
  }
  set checked(v: boolean) {
    blitzNodeSetChecked(this.handle, v);
  }
  /** Selected files for `<input type="file">`; empty `FileList` otherwise. */
  get files(): FileList {
    const out = new Uint8Array(64);
    const len = blitzNodeGetAttribute(this.handle, "type", out);
    if (len < 0) return new FileList([]);
    if (decoder.decode(out.subarray(0, len)).toLowerCase() !== "file") return new FileList([]);
    return selectedFiles(this.handle);
  }
  focus(): void {
    blitzDocumentSetFocus(this.doc, this.handle);
  }
  blur(): void {
    blitzDocumentBlur(this.doc);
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
  style: CSSStyleDeclaration;
  classList: DOMTokenList;
  private datasetMap: DOMStringMap | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private canvasHandle: number = 0;
  private shadowRootRef: BlitzShadowRoot | null = null;
  constructor(handle: number = 0, doc: number = 0) {
    super(handle, doc);
    this.style = new CSSStyleDeclaration(handle, doc);
    this.classList = new DOMTokenList(this);
  }
  /** Bind a freshly constructed custom element instance to its C ABI node. */
  _adoptElement(handle: number, doc: number): void {
    this._adopt(handle, doc);
    this.style._adopt(handle, doc);
    this.datasetMap = null;
    this.ctx2d = null;
    this.canvasHandle = 0;
    this.shadowRootRef = null;
  }
  /** Custom Elements v1 lifecycle hooks (overridden by user subclasses). */
  connectedCallback(): void {}
  disconnectedCallback(): void {}
  adoptedCallback(): void {}
  attributeChangedCallback(_name: string, _oldValue: string | null, _newValue: string | null): void {}

  /** ShadyCSS-style Shadow DOM attachment (Light DOM tree + scoped stylesheet). */
  attachShadow(init: ShadowRootInit): BlitzShadowRoot {
    if (this.shadowRootRef !== null) throw new Error("NotSupportedError: shadow root already attached");
    const mode = init !== undefined && init.mode === "closed" ? "closed" : "open";
    const tag = this.tagName.toLowerCase();
    const scope = "bz-" + tag.replace(/[^a-z0-9_-]/g, "-");
    if (this.getAttribute(HOST_ATTR) !== scope) this.setAttribute(HOST_ATTR, scope);
    const root = new BlitzShadowRoot(this, mode, scope, (css: string) => {
      injectShadowStylesheet(scope, css);
    });
    this.shadowRootRef = root;
    return root;
  }
  get shadowRoot(): BlitzShadowRoot | null {
    return this.shadowRootRef !== null && this.shadowRootRef.mode === "open" ? this.shadowRootRef : null;
  }

  get dataset(): DOMStringMap {
    if (this.datasetMap === null) this.datasetMap = new DOMStringMap(
      (name: string) => this.getAttribute(name),
      (name: string, value: string) => this.setAttribute(name, value),
      (name: string) => this.removeAttribute(name),
    );
    return this.datasetMap;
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

  // Common reflected HTML attributes used by mainstream UI frameworks.
  get lang(): string { return this.getAttribute("lang") ?? ""; }
  set lang(v: string) { this.setAttribute("lang", v); }
  get dir(): string { return this.getAttribute("dir") ?? ""; }
  set dir(v: string) { this.setAttribute("dir", v); }
  get title(): string { return this.getAttribute("title") ?? ""; }
  set title(v: string) { this.setAttribute("title", v); }
  get name(): string { return this.getAttribute("name") ?? ""; }
  set name(v: string) { this.setAttribute("name", v); }
  get content(): string { return this.getAttribute("content") ?? ""; }
  set content(v: string) { this.setAttribute("content", v); }
  get src(): string { return this.getAttribute("src") ?? ""; }
  set src(v: string) { this.setAttribute("src", v); }
  get href(): string { return this.getAttribute("href") ?? ""; }
  set href(v: string) { this.setAttribute("href", v); }
  get rel(): string { return this.getAttribute("rel") ?? ""; }
  set rel(v: string) { this.setAttribute("rel", v); }
  // `value` is inherited from BlitzNode (backed by blitzNodeGetValue/SetValue)
  // so form reset and input state stay consistent with the C ABI.
  get placeholder(): string { return this.getAttribute("placeholder") ?? ""; }
  set placeholder(v: string) { this.setAttribute("placeholder", v); }
  get alt(): string { return this.getAttribute("alt") ?? ""; }
  set alt(v: string) { this.setAttribute("alt", v); }
  get target(): string { return this.getAttribute("target") ?? ""; }
  set target(v: string) { this.setAttribute("target", v); }
  get role(): string { return this.getAttribute("role") ?? ""; }
  set role(v: string) { this.setAttribute("role", v); }
  get tabIndex(): number { return parseInt(this.getAttribute("tabindex") ?? "0", 10); }
  set tabIndex(v: number) { this.setAttribute("tabindex", v.toString()); }
  get hidden(): boolean { return this.hasAttribute("hidden"); }
  set hidden(v: boolean) { if (v) this.setAttribute("hidden", ""); else this.removeAttribute("hidden"); }
  get draggable(): boolean { return this.getAttribute("draggable") === "true"; }
  set draggable(v: boolean) { this.setAttribute("draggable", v ? "true" : "false"); }
  get contentEditable(): string { return this.getAttribute("contenteditable") ?? "false"; }
  set contentEditable(v: string) { this.setAttribute("contenteditable", v); }
  get innerText(): string { return this.textContent; }
  set innerText(v: string) { this.textContent = v; }

  getAttribute(name: string): string | null {
    const out = new Uint8Array(4096);
    const len = blitzNodeGetAttribute(this.handle, name, out);
    return len < 0 ? null : decoder.decode(out.subarray(0, len));
  }
  setAttribute(name: string, value: string): void {
    const def = customDefOf(this);
    const observed = def !== null && isObservedAttribute(def, name);
    const oldValue = observed ? this.getAttribute(name) : null;
    blitzNodeSetAttribute(this.handle, name, value);
    emitMutation(MUTATION_ATTRIBUTES, this.handle, this.doc, name);
    if (observed) this.attributeChangedCallback(name.toLowerCase(), oldValue, value);
  }
  removeAttribute(name: string): void {
    const def = customDefOf(this);
    const observed = def !== null && isObservedAttribute(def, name);
    const oldValue = observed ? this.getAttribute(name) : null;
    blitzNodeRemoveAttribute(this.handle, name);
    emitMutation(MUTATION_ATTRIBUTES, this.handle, this.doc, name);
    if (observed) this.attributeChangedCallback(name.toLowerCase(), oldValue, null);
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
    const wasConnected = this.isConnected;
    const before = this.childNodes;
    blitzNodeSetInnerHtml(this.handle, html);
    emitMutation(MUTATION_CHILD_LIST, this.handle, this.doc);
    if (wasConnected) {
      for (let i = 0; i < before.length; i++) notifyConnection(before[i], false);
    }
    for (let i = 0; i < before.length; i++) forgetSubtree(before[i].handle, this.doc);
    if (wasConnected) {
      const after = this.childNodes;
      for (let i = 0; i < after.length; i++) notifyConnection(after[i], true);
    }
  }
  /** Minimal outerHTML: tag name + innerHTML (C ABI has no attribute enumeration yet). */
  get outerHTML(): string {
    return "<" + this.tagName.toLowerCase() + ">" + this.innerHTML +
      "</" + this.tagName.toLowerCase() + ">";
  }

  matches(selector: string): boolean {
    return matchesSelector(this, selector);
  }
  closest(selector: string): BlitzElement | null {
    let cur: BlitzNode | null = this;
    while (cur !== null) {
      if (cur instanceof BlitzElement && matchesSelector(cur, selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }
  querySelector(selector: string): BlitzElement | null {
    const all = this.querySelectorAll(selector);
    return all.length > 0 ? all[0] : null;
  }
  querySelectorAll(selector: string): BlitzElement[] {
    const result: BlitzElement[] = [];
    collectMatches(this, selector, result);
    return result;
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
  replaceChildren(...children: (BlitzNode | string)[]): void {
    while (this.firstChild !== null) this.removeChild(this.firstChild);
    this.append(...children);
  }

  addEventListener(
    type: string,
    listener: EventListener,
    options?: boolean | AddEventListenerOptions,
  ): void {
    const capture = typeof options === "boolean"
      ? options
      : options !== undefined && options.capture === true;
    const once = typeof options !== "boolean" && options !== undefined && options.once === true;
    const passive = typeof options !== "boolean" && options !== undefined && options.passive === true;
    const signal = signalOf(options);
    if (isAborted(signal)) return;
    const map = listenerMap(this.doc);
    const key = listenerKey(this.handle, type, capture);
    let list = map.get(key);
    if (list === undefined) {
      list = [];
      map.set(key, list);
      const handle = this.handle;
      const doc = this.doc;
      blitzNodeAddEventListenerEx(
        this.handle,
        type,
        (eventDoc, target, current, name, x, y, keyCode, mods, phase, button, deltaX, deltaY) => {
          const ev = new BlitzEvent(
            name,
            wrap(target, eventDoc),
            wrap(current, eventDoc),
            x,
            y,
            keyCode,
            mods,
          );
          ev.button = button;
          ev.deltaX = deltaX;
          ev.deltaY = deltaY;
          ev.eventPhase = phase;
          ev.composed = true;
          ev.pathSuffix = [document, window];
          const entryKey = listenerKey(handle, name, capture);
          const rawList = listenerMap(doc).get(entryKey);
          const currentList = rawList === undefined ? undefined : pruneListeners(rawList);
          if (currentList !== undefined) {
            listenerMap(doc).set(entryKey, currentList);
            const snapshot = currentList.slice();
            for (let i = 0; i < snapshot.length; i++) {
              const entry = snapshot[i];
              if (entry.once) {
                const kept: ListenerEntry[] = [];
                const live = listenerMap(doc).get(entryKey);
                if (live !== undefined) {
                  for (let j = 0; j < live.length; j++) {
                    if (live[j] !== entry) kept.push(live[j]);
                  }
                  listenerMap(doc).set(entryKey, kept);
                }
              }
              entry.listener(ev);
              if (ev.immediateStopped) break;
            }
          }
          return ev.dispatchFlags();
        },
        capture ? 1 : 0,
      );
    }
    list.push({ listener, once, passive, signal });
  }

  removeEventListener(
    type: string,
    listener?: EventListener,
    options?: boolean | AddEventListenerOptions,
  ): void {
    const capture = typeof options === "boolean"
      ? options
      : options !== undefined && options.capture === true;
    const map = listenerMap(this.doc);
    const key = listenerKey(this.handle, type, capture);
    const list = map.get(key);
    if (list === undefined) return;
    if (listener === undefined) {
      map.delete(key);
      blitzNodeRemoveEventListenerEx(this.handle, type, capture ? 1 : 0);
      return;
    }
    const kept: ListenerEntry[] = [];
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (entry.listener !== listener) kept.push(entry);
    }
    if (kept.length === 0) {
      map.delete(key);
      blitzNodeRemoveEventListenerEx(this.handle, type, capture ? 1 : 0);
    } else {
      map.set(key, kept);
    }
  }

  click(): void {
    blitzDocumentSynthesizeClick(this.doc, this.handle);
  }

  get type(): string {
    return this.getAttribute("type") ?? "";
  }
  set type(v: string) {
    this.setAttribute("type", v);
  }

  /** Submit a form directly, without firing a `submit` event. */
  submit(): void {
    if (this.tagName !== "FORM") return;
    blitzDocumentSubmitForm(this.doc, this.handle, 0);
  }
  /** Submit a form with `submit` event + `preventDefault()` support. */
  requestSubmit(submitter?: BlitzElement): void {
    if (this.tagName !== "FORM") return;
    blitzDocumentDispatchEvent(this.doc, this.handle, "submit", submitter?.handle ?? 0);
  }
  /** Reset a form's controls and selected files with a cancelable `reset` event. */
  reset(): void {
    if (this.tagName !== "FORM") return;
    blitzDocumentDispatchEvent(this.doc, this.handle, "reset", 0);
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

/** NodeFilter bit masks and filter results. */
export const SHOW_ALL = 0xffffffff;
export const SHOW_ELEMENT = 0x1;
export const SHOW_TEXT = 0x4;
export const SHOW_COMMENT = 0x80;
export const FILTER_ACCEPT = 1;
export const FILTER_REJECT = 2;
export const FILTER_SKIP = 3;

/** Standard `NodeFilter` constants namespace. */
export class NodeFilter {
  static readonly SHOW_ALL = SHOW_ALL;
  static readonly SHOW_ELEMENT = SHOW_ELEMENT;
  static readonly SHOW_TEXT = SHOW_TEXT;
  static readonly SHOW_COMMENT = SHOW_COMMENT;
  static readonly FILTER_ACCEPT = FILTER_ACCEPT;
  static readonly FILTER_REJECT = FILTER_REJECT;
  static readonly FILTER_SKIP = FILTER_SKIP;
}

/** Standard `window.getComputedStyle` entry point. */
export function getComputedStyle(element: BlitzElement): ComputedStyle {
  return new ComputedStyle(element.handle);
}

/// Window features parsed from `window.open`'s third argument.

export type NodeFilterFn = (node: BlitzNode) => number;

function accepts(node: BlitzNode, whatToShow: number, filter: NodeFilterFn | null): number {
  const show = 1 << (node.nodeType - 1);
  if ((whatToShow & show) === 0) return FILTER_SKIP;
  if (filter !== null) return filter(node);
  return FILTER_ACCEPT;
}

/** Live DOM position range. */
export class Range {
  startContainer: BlitzNode;
  startOffset: number = 0;
  endContainer: BlitzNode;
  endOffset: number = 0;

  constructor(root: BlitzNode) {
    this.startContainer = root;
    this.endContainer = root;
  }

  get collapsed(): boolean {
    return this.startContainer === this.endContainer && this.startOffset === this.endOffset;
  }

  get commonAncestorContainer(): BlitzNode {
    let node: BlitzNode | null = this.startContainer;
    while (node !== null) {
      if (node.contains(this.endContainer)) return node;
      node = node.parentNode;
    }
    return this.startContainer;
  }

  setStart(node: BlitzNode, offset: number): void {
    this.startContainer = node;
    this.startOffset = offset;
  }
  setEnd(node: BlitzNode, offset: number): void {
    this.endContainer = node;
    this.endOffset = offset;
  }
  setStartBefore(node: BlitzNode): void {
    const parent = node.parentNode;
    if (parent === null) return;
    const index = childIndex(parent, node);
    this.setStart(parent, index);
  }
  setStartAfter(node: BlitzNode): void {
    const parent = node.parentNode;
    if (parent === null) return;
    this.setStart(parent, childIndex(parent, node) + 1);
  }
  setEndBefore(node: BlitzNode): void {
    const parent = node.parentNode;
    if (parent === null) return;
    this.setEnd(parent, childIndex(parent, node));
  }
  setEndAfter(node: BlitzNode): void {
    const parent = node.parentNode;
    if (parent === null) return;
    this.setEnd(parent, childIndex(parent, node) + 1);
  }
  selectNode(node: BlitzNode): void {
    this.setStartBefore(node);
    this.setEndAfter(node);
  }
  selectNodeContents(node: BlitzNode): void {
    this.setStart(node, 0);
    this.setEnd(node, node.childNodes.length);
  }
  collapse(toStart: boolean = false): void {
    if (toStart) {
      this.endContainer = this.startContainer;
      this.endOffset = this.startOffset;
    } else {
      this.startContainer = this.endContainer;
      this.startOffset = this.endOffset;
    }
  }
  cloneRange(): Range {
    const copy = new Range(this.startContainer);
    copy.startContainer = this.startContainer;
    copy.startOffset = this.startOffset;
    copy.endContainer = this.endContainer;
    copy.endOffset = this.endOffset;
    return copy;
  }
  toString(): string {
    if (this.startContainer === this.endContainer && this.startContainer.nodeType === TEXT_NODE) {
      const text = this.startContainer.textContent;
      const from = clamp(this.startOffset, 0, text.length);
      const to = clamp(this.endOffset, from, text.length);
      return text.substring(from, to);
    }
    return this.startContainer.textContent.substring(this.startOffset);
  }
  deleteContents(): void {
    if (this.startContainer === this.endContainer && this.startContainer.nodeType === TEXT_NODE) {
      const text = this.startContainer.textContent;
      const from = clamp(this.startOffset, 0, text.length);
      const to = clamp(this.endOffset, from, text.length);
      this.startContainer.textContent = text.substring(0, from) + text.substring(to);
      this.endOffset = from;
      return;
    }
    const parent = this.commonAncestorContainer;
    const children = parent.childNodes.slice();
    const from = clamp(this.startOffset, 0, children.length);
    const to = clamp(this.endOffset, from, children.length);
    for (let i = to - 1; i >= from; i--) parent.removeChild(children[i]);
  }
  extractContents(): BlitzDocumentFragment {
    const frag = new BlitzDocumentFragment(this.startContainer.doc);
    if (this.startContainer === this.endContainer && this.startContainer.nodeType === TEXT_NODE) {
      const text = this.startContainer.textContent;
      const from = clamp(this.startOffset, 0, text.length);
      const to = clamp(this.endOffset, from, text.length);
      frag.appendChild(new BlitzText(0, this.startContainer.doc));
      frag.firstChild!.textContent = text.substring(from, to);
      this.startContainer.textContent = text.substring(0, from) + text.substring(to);
      this.endOffset = from;
      return frag;
    }
    const parent = this.commonAncestorContainer;
    const children = parent.childNodes.slice();
    const from = clamp(this.startOffset, 0, children.length);
    const to = clamp(this.endOffset, from, children.length);
    for (let i = from; i < to; i++) frag.appendChild(parent.removeChild(children[i]));
    return frag;
  }
  insertNode(node: BlitzNode): void {
    const parent = this.startContainer;
    if (parent.nodeType === TEXT_NODE) {
      const text = parent.textContent;
      const offset = clamp(this.startOffset, 0, text.length);
      const tail = text.substring(offset);
      parent.textContent = text.substring(0, offset);
      parent.parentNode?.insertBefore(node, parent.nextSibling);
      if (tail !== "") parent.textContent = parent.textContent + tail;
    } else {
      const children = parent.childNodes;
      const ref = this.startOffset < children.length ? children[this.startOffset] : null;
      parent.insertBefore(node, ref);
    }
  }
  getBoundingClientRect(): DOMRect {
    if (this.startContainer instanceof BlitzElement) {
      const rect = this.startContainer.getBoundingClientRect();
      return new DOMRect(rect.x, rect.y, 0, rect.height);
    }
    return new DOMRect(0, 0, 0, 0);
  }
  detach(): void {}
}

/** Current text selection for a document. */
export class Selection {
  private ranges: Range[] = [];
  private root: BlitzNode;

  constructor(root: BlitzNode) {
    this.root = root;
  }

  get rangeCount(): number { return this.ranges.length; }
  get isCollapsed(): boolean {
    return this.ranges.length === 0 || this.ranges[0].collapsed;
  }
  get type(): string {
    return this.ranges.length === 0 ? "None" : (this.ranges[0].collapsed ? "Caret" : "Range");
  }
  get anchorNode(): BlitzNode | null {
    return this.ranges.length === 0 ? null : this.ranges[0].startContainer;
  }
  get anchorOffset(): number {
    return this.ranges.length === 0 ? 0 : this.ranges[0].startOffset;
  }
  get focusNode(): BlitzNode | null {
    return this.ranges.length === 0 ? null : this.ranges[0].endContainer;
  }
  get focusOffset(): number {
    return this.ranges.length === 0 ? 0 : this.ranges[0].endOffset;
  }
  getRangeAt(index: number): Range {
    if (index < 0 || index >= this.ranges.length) throw new Error("IndexSizeError");
    return this.ranges[index];
  }
  addRange(range: Range): void {
    this.ranges = [range];
  }
  removeRange(range: Range): void {
    const kept: Range[] = [];
    for (let i = 0; i < this.ranges.length; i++) {
      if (this.ranges[i] !== range) kept.push(this.ranges[i]);
    }
    this.ranges = kept;
  }
  removeAllRanges(): void {
    this.ranges = [];
  }
  empty(): void {
    this.removeAllRanges();
  }
  collapse(node: BlitzNode | null, offset: number = 0): void {
    if (node === null) {
      this.removeAllRanges();
      return;
    }
    const range = new Range(node);
    range.setStart(node, offset);
    range.collapse(true);
    this.ranges = [range];
  }
  collapseToStart(): void {
    if (this.ranges.length === 0) return;
    this.ranges[0].collapse(true);
  }
  collapseToEnd(): void {
    if (this.ranges.length === 0) return;
    this.ranges[0].collapse(false);
  }
  selectAllChildren(node: BlitzNode): void {
    const range = new Range(node);
    range.selectNodeContents(node);
    this.ranges = [range];
  }
  setBaseAndExtent(anchorNode: BlitzNode, anchorOffset: number, focusNode: BlitzNode, focusOffset: number): void {
    const range = new Range(anchorNode);
    range.setStart(anchorNode, anchorOffset);
    range.setEnd(focusNode, focusOffset);
    this.ranges = [range];
  }
  containsNode(node: BlitzNode): boolean {
    return this.ranges.length > 0 && this.ranges[0].commonAncestorContainer.contains(node);
  }
  toString(): string {
    return this.ranges.length === 0 ? "" : this.ranges[0].toString();
  }
}

/** Depth-first filterable tree walker. */
export class TreeWalker {
  readonly root: BlitzNode;
  readonly whatToShow: number;
  readonly filter: NodeFilterFn | null;
  currentNode: BlitzNode;

  constructor(root: BlitzNode, whatToShow: number = SHOW_ALL, filter: NodeFilterFn | null = null) {
    this.root = root;
    this.whatToShow = whatToShow;
    this.filter = filter;
    this.currentNode = root;
  }

  private accept(node: BlitzNode): number {
    if (node === this.root && this.currentNode === this.root) return FILTER_ACCEPT;
    return accepts(node, this.whatToShow, this.filter);
  }

  parentNode(): BlitzNode | null {
    let node = this.currentNode.parentNode;
    while (node !== null && node !== this.root.parentNode) {
      const result = this.accept(node);
      if (result === FILTER_ACCEPT) {
        this.currentNode = node;
        return node;
      }
      if (node === this.root) return null;
      node = node.parentNode;
    }
    return null;
  }
  firstChild(): BlitzNode | null {
    let node = this.currentNode.firstChild;
    while (node !== null) {
      const result = accepts(node, this.whatToShow, this.filter);
      if (result === FILTER_ACCEPT) { this.currentNode = node; return node; }
      if (result === FILTER_REJECT) return null;
      node = node.nextSibling;
    }
    return null;
  }
  lastChild(): BlitzNode | null {
    let node = this.currentNode.lastChild;
    while (node !== null) {
      const result = accepts(node, this.whatToShow, this.filter);
      if (result === FILTER_ACCEPT) { this.currentNode = node; return node; }
      if (result === FILTER_REJECT) return null;
      node = node.previousSibling;
    }
    return null;
  }
  nextSibling(): BlitzNode | null {
    let node = this.currentNode.nextSibling;
    while (node !== null) {
      const result = accepts(node, this.whatToShow, this.filter);
      if (result === FILTER_ACCEPT) { this.currentNode = node; return node; }
      if (result === FILTER_REJECT) return null;
      node = node.nextSibling;
    }
    return null;
  }
  previousSibling(): BlitzNode | null {
    let node = this.currentNode.previousSibling;
    while (node !== null) {
      const result = accepts(node, this.whatToShow, this.filter);
      if (result === FILTER_ACCEPT) { this.currentNode = node; return node; }
      if (result === FILTER_REJECT) return null;
      node = node.previousSibling;
    }
    return null;
  }
  nextNode(): BlitzNode | null {
    let node: BlitzNode | null = this.currentNode;
    while (node !== null) {
      const child: BlitzNode | null = node.firstChild;
      if (child !== null) {
        const result = accepts(child, this.whatToShow, this.filter);
        if (result === FILTER_ACCEPT) { this.currentNode = child; return child; }
        if (result === FILTER_SKIP) { node = child; continue; }
      }
      let next: BlitzNode | null = node.nextSibling;
      while (next === null) {
        if (node === this.root) return null;
        const parent: BlitzNode | null = node.parentNode;
        if (parent === null || parent === this.root.parentNode) return null;
        node = parent;
        next = node.nextSibling;
      }
      const result = accepts(next, this.whatToShow, this.filter);
      if (result === FILTER_ACCEPT) { this.currentNode = next; return next; }
      if (result === FILTER_REJECT) continue;
      node = next;
    }
    return null;
  }
  previousNode(): BlitzNode | null {
    let node: BlitzNode | null = this.currentNode;
    while (node !== null && node !== this.root) {
      let prev: BlitzNode | null = node.previousSibling;
      while (prev !== null) {
        const deep: BlitzNode | null = lastVisible(prev, this.whatToShow, this.filter);
        if (deep !== null) { this.currentNode = deep; return deep; }
        const result = accepts(prev, this.whatToShow, this.filter);
        if (result === FILTER_ACCEPT) { this.currentNode = prev; return prev; }
        prev = prev.previousSibling;
      }
      const parent: BlitzNode | null = node.parentNode;
      if (parent === null || parent === this.root.parentNode || parent === this.root) return null;
      node = parent;
      const result = accepts(node, this.whatToShow, this.filter);
      if (result === FILTER_ACCEPT) { this.currentNode = node; return node; }
    }
    return null;
  }
}

function lastVisible(node: BlitzNode, whatToShow: number, filter: NodeFilterFn | null): BlitzNode | null {
  const children = node.childNodes;
  for (let i = children.length - 1; i >= 0; i--) {
    const result = accepts(children[i], whatToShow, filter);
    if (result === FILTER_REJECT) continue;
    const descendant = lastVisible(children[i], whatToShow, filter);
    if (descendant !== null) return descendant;
    if (result === FILTER_ACCEPT) return children[i];
  }
  return null;
}

/** Forward/backward node iterator over a DOM subtree. */
export class NodeIterator {
  readonly root: BlitzNode;
  readonly whatToShow: number;
  readonly filter: NodeFilterFn | null;
  referenceNode: BlitzNode;
  pointerBeforeReferenceNode: boolean = true;
  private walker: TreeWalker;

  constructor(root: BlitzNode, whatToShow: number = SHOW_ALL, filter: NodeFilterFn | null = null) {
    this.root = root;
    this.whatToShow = whatToShow;
    this.filter = filter;
    this.referenceNode = root;
    this.walker = new TreeWalker(root, whatToShow, filter);
  }
  nextNode(): BlitzNode | null {
    const node = this.walker.nextNode();
    if (node !== null) { this.referenceNode = node; this.pointerBeforeReferenceNode = false; }
    return node;
  }
  previousNode(): BlitzNode | null {
    const node = this.walker.previousNode();
    if (node !== null) { this.referenceNode = node; this.pointerBeforeReferenceNode = false; }
    return node;
  }
  detach(): void {}
}

function childIndex(parent: BlitzNode, child: BlitzNode): number {
  const children = parent.childNodes;
  for (let i = 0; i < children.length; i++) {
    if (children[i] === child) return i;
  }
  return 0;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : (value > max ? max : value);
}
/** Minimal `document.fonts` surface. */
export class FontFaceSet {
  readonly status: string = "loaded";
  readonly size: number = 0;
  get ready(): Promise<FontFaceSet> { return Promise.resolve(this); }
  check(_font: string, _text?: string): boolean { return true; }
  load(_font: string, _text?: string): Promise<FontFaceSet[]> { return Promise.resolve([]); }
  add(_font: unknown): void {}
  delete(_font: unknown): boolean { return false; }
  clear(): void {}
}

/** Minimal `document.implementation` surface. */
export class DOMImplementation {
  createHTMLDocument(title: string = ""): BlitzDocument {
    const escaped = title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return createDocument({ html: "<!doctype html><html><head><title>" + escaped + "</title></head><body></body></html>" });
  }
  hasFeature(): boolean { return true; }
}

/** Parse HTML source into an independent Blitz document. */
export class DOMParser {
  parseFromString(source: string, _type: string = "text/html"): BlitzDocument {
    return createDocument({ html: source });
  }
}

/** Serialize a DOM subtree back to an HTML string. */
export class XMLSerializer {
  serializeToString(node: BlitzNode | null): string {
    if (node === null) return "";
    if (node instanceof BlitzText) {
      return node.data.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    if (node instanceof BlitzComment) return "<!--" + node.data + "-->";
    if (node instanceof BlitzElement) {
      const tag = node.tagName.toLowerCase();
      const children = node.childNodes;
      let inner = "";
      for (let i = 0; i < children.length; i++) inner += this.serializeToString(children[i]);
      return "<" + tag + ">" + inner + "</" + tag + ">";
    }
    const children = node.childNodes;
    let inner = "";
    for (let i = 0; i < children.length; i++) inner += this.serializeToString(children[i]);
    return inner;
  }
}

/** `new Image()` convenience wrapper around `document.createElement("img")`. */
export class Image {
  private element: BlitzElement;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(width?: number, height?: number) {
    this.element = document.createElement("img");
    if (width !== undefined) this.element.setAttribute("width", String(width));
    if (height !== undefined) this.element.setAttribute("height", String(height));
  }
  get src(): string { return this.element.getAttribute("src") ?? ""; }
  set src(v: string) { this.element.setAttribute("src", v); }
  get width(): number { return this.element.width; }
  set width(v: number) { this.element.width = v; }
  get height(): number { return this.element.height; }
  set height(v: number) { this.element.height = v; }
  get complete(): boolean { return true; }
  get naturalWidth(): number { return this.element.width; }
  get naturalHeight(): number { return this.element.height; }
  get node(): BlitzElement { return this.element; }
}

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
  win.topOffset = feat.top;
  win.viewportWidth = feat.width;
  win.viewportHeight = feat.height;
  openWindows.push(win);
  win.focus();
  return win;
}

type TimerHandle = ReturnType<typeof setTimeout>;
let timerSeq = 0;
const timeoutHandles = new Map<number, TimerHandle>();
const intervalHandles = new Map<number, TimerHandle>();

/** Structural view of the runtime's built-in `MessagePort` (no scriptc lowering for the lib type). */
export interface MessagePortLike {
  onmessage: ((event: DomMessageEvent) => void) | null;
  onmessageerror: ((event: DomMessageEvent) => void) | null;
  postMessage(message: unknown, transfer?: unknown): void;
  addEventListener(
    type: string,
    listener: (event: BlitzEvent) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeEventListener(type: string, listener?: (event: BlitzEvent) => void): void;
  start(): void;
  close(): void;
}

export interface MessageChannelLike {
  readonly port1: MessagePortLike;
  readonly port2: MessagePortLike;
}

export type MessageChannelConstructor = new () => MessageChannelLike;

// scriptc provides `MessageChannel` as a runtime built-in, but the generated
// @blitzts/dom package does not declare it as a global TS binding. A local
// ambient declaration keeps strict consumer typechecks happy while erasing to
// the same global identifier at runtime.
declare const MessageChannel: MessageChannelConstructor;

export class BlitzWindow {
  doc: number;
  engine: number;
  readonly performance: Performance;
  readonly Blob: typeof Blob = Blob;
  readonly Event: typeof DomEvent = DomEvent;
  readonly CustomEvent: typeof DomCustomEvent = DomCustomEvent;
  readonly ErrorEvent: typeof DomErrorEvent = DomErrorEvent;
  readonly MouseEvent: typeof DomMouseEvent = DomMouseEvent;
  readonly KeyboardEvent: typeof DomKeyboardEvent = DomKeyboardEvent;
  readonly PointerEvent: typeof DomPointerEvent = DomPointerEvent;
  readonly WheelEvent: typeof DomWheelEvent = DomWheelEvent;
  readonly FocusEvent: typeof DomFocusEvent = DomFocusEvent;
  readonly InputEvent: typeof DomInputEvent = DomInputEvent;
  // `MessagePort` has no scriptc lowering yet, so `window.MessageChannel` is
  // typed structurally to keep the slot static; ports are reached via
  // `channel.port1/2` and follow the runtime's built-in Web API.
  readonly MessageChannel: MessageChannelConstructor =
    MessageChannel as unknown as MessageChannelConstructor;
  readonly UIEvent: typeof DomUIEvent = DomUIEvent;
  readonly DragEvent: typeof DomDragEvent = DomDragEvent;
  readonly CompositionEvent: typeof DomCompositionEvent = DomCompositionEvent;
  readonly ClipboardEvent: typeof DomClipboardEvent = DomClipboardEvent;
  readonly StorageEvent: typeof DomStorageEvent = DomStorageEvent;
  readonly CSS: typeof CSS = CSS;
  readonly DOMParser: typeof DOMParser = DOMParser;
  readonly matchMedia: typeof matchMedia = matchMedia;
  readonly navigator: Navigator = navigator;
  readonly localStorage: Storage = localStorage;
  readonly sessionStorage: Storage = sessionStorage;
  location: BlitzLocation;
  history: BlitzHistory;
  document: BlitzDocument;
  name: string = "";
  opener: BlitzWindow | null = null;
  closed: boolean = false;
  popup: boolean = false;
  left: number = 0;
  /** Window placement coordinate (popups); Web `window.top` is the top-level window below. */
  topOffset: number = 0;
  viewportWidth: number = 800;
  viewportHeight: number = 600;
  ownedEngine: number = 0;
  focused: boolean = false;
  /** Web `window.top` / `window.self` / `window.parent`: the top-level browsing context. */
  get top(): BlitzWindow { return this; }
  get self(): BlitzWindow { return this; }
  get parent(): BlitzWindow { return this; }
  setTimeout(callback: () => void, delay: number = 0): number {
    timerSeq++;
    const handle = setTimeout(callback, delay);
    timeoutHandles.set(timerSeq, handle);
    return timerSeq;
  }
  clearTimeout(id: number): void {
    const handle = timeoutHandles.get(id);
    if (handle !== undefined) {
      clearTimeout(handle);
      timeoutHandles.delete(id);
    }
  }
  setInterval(callback: () => void, delay: number = 0): number {
    timerSeq++;
    const handle = setInterval(callback, delay);
    intervalHandles.set(timerSeq, handle);
    return timerSeq;
  }
  clearInterval(id: number): void {
    const handle = intervalHandles.get(id);
    if (handle !== undefined) {
      clearInterval(handle);
      intervalHandles.delete(id);
    }
  }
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
      event.target = window;
      event.pathSuffix = [window];
      event.composed = true;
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
      event.target = window;
      event.pathSuffix = [window];
      event.composed = true;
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
  addEventListener(
    type: string,
    listener: EventListener,
    options?: boolean | AddEventListenerOptions,
  ): void {
    const capture = typeof options === "boolean"
      ? options
      : options !== undefined && options.capture === true;
    const once = typeof options !== "boolean" && options !== undefined && options.once === true;
    const signal = signalOf(options);
    if (isAborted(signal)) return;
    const map = windowListenerMap(this.doc);
    const key = windowListenerKey(type, capture);
    let list = map.get(key);
    if (list === undefined) {
      list = [];
      map.set(key, list);
    }
    list.push({ listener, once, signal });
  }
  removeEventListener(
    type: string,
    listener?: EventListener,
    options?: boolean | AddEventListenerOptions,
  ): void {
    const capture = typeof options === "boolean"
      ? options
      : options !== undefined && options.capture === true;
    const map = windowListenerMap(this.doc);
    const key = windowListenerKey(type, capture);
    const list = map.get(key);
    if (list === undefined) return;
    if (listener === undefined) {
      map.delete(key);
      return;
    }
    const kept: WindowListenerEntry[] = [];
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (entry.listener !== listener) kept.push(entry);
    }
    if (kept.length === 0) map.delete(key);
    else map.set(key, kept);
  }
  dispatchEvent(event: BlitzEvent): boolean {
    if (event.target === null) {
      event.target = window;
      event.currentTarget = window;
      event.pathSuffix = [window];
    }
    const captures = [true, false];
    for (let p = 0; p < captures.length; p++) {
      const capture = captures[p];
      const key = windowListenerKey(event.type, capture);
      const map = windowListenerMap(this.doc);
      const rawList = map.get(key);
      if (rawList === undefined) continue;
      const list = pruneWindowListeners(rawList);
      map.set(key, list);
      const copy = list.slice();
      for (let i = 0; i < copy.length; i++) {
        const entry = copy[i];
        if (entry.once) this.removeEventListener(event.type, entry.listener, capture);
        event.currentTarget = window;
        event.eventPhase = capture ? EVENT_PHASE_CAPTURING : EVENT_PHASE_BUBBLING;
        entry.listener(event);
        if (event.immediateStopped) return !event.defaultPrevented;
      }
    }
    return !event.defaultPrevented;
  }
  /** Adapt a host-built `Event` (e.g. `new CustomEvent`) to the Blitz listener chain. */
  dispatchWebEvent(event: Event): boolean {
    const wrapped = new BlitzEvent(event.type, null, null, 0, 0, 0, 0);
    wrapped.bubbles = event.bubbles;
    wrapped.cancelable = event.cancelable;
    const webEvent = event as unknown as { readonly composed?: boolean };
    if (webEvent.composed === true) wrapped.composed = true;
    wrapped.isTrusted = event.isTrusted;
    if (event instanceof CustomEvent) wrapped.detail = event.detail;
    const ok = this.dispatchEvent(wrapped);
    if (wrapped.defaultPrevented) event.preventDefault();
    return ok;
  }
  getSelection(): Selection { return this.document.getSelection(); }
  fetch(input: string | Request, init?: RequestInit): Promise<Response> {
    return domFetch(input, init);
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
  /** Optional initial OS window title override (defaults to HTML `<title>` / `document.title`). */
  title?: string;
  /** Optional initial OS window icon override: PNG/ICO data URI or base64 (defaults to `<link rel="icon">`). */
  icon?: string;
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
const injectedShadowScopes = new Set<string>();

/** Inject one scoped stylesheet per component tag into the live document. */
function injectShadowStylesheet(scope: string, css: string): void {
  if (injectedShadowScopes.has(scope) || css.trim().length === 0) return;
  const head = document.querySelector("head");
  if (head === null) return;
  injectedShadowScopes.add(scope);
  const style = document.createElement("style");
  style.textContent = css;
  head.appendChild(style);
}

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

function parentElementOf(node: BlitzNode): BlitzElement | null {
  let cur = node.parentNode;
  while (cur !== null) {
    if (cur instanceof BlitzElement) return cur;
    cur = cur.parentNode;
  }
  return null;
}

/** Expose a live element handle to the selector engine without coupling modules. */
function selectorTargetOf(el: BlitzElement): SelectorTarget {
  return {
    tagName: () => el.tagName,
    id: () => el.id,
    classContains: (token: string) => el.classList.contains(token),
    getAttribute: (name: string) => el.getAttribute(name),
    parent: () => {
      const parent = parentElementOf(el);
      return parent === null ? null : selectorTargetOf(parent);
    },
    prevSibling: () => {
      const prev = el.previousElementSibling;
      return prev === null ? null : selectorTargetOf(prev);
    },
    nextSibling: () => {
      const next = el.nextElementSibling;
      return next === null ? null : selectorTargetOf(next);
    },
    childCount: () => el.childNodes.length,
  };
}

function matchesSelector(el: BlitzElement, selector: string): boolean {
  return matchSelector(selector, selectorTargetOf(el));
}

/** Depth-first document-order collection of matching descendant elements. */
function collectMatches(root: BlitzNode, selector: string, result: BlitzElement[]): void {
  const children = root.childNodes;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (child instanceof BlitzElement) {
      if (matchesSelector(child, selector)) result.push(child);
      collectMatches(child, selector, result);
    }
  }
}

export class BlitzDocument {
  readonly handle: number;
  readonly engine: number;
  readonly window: BlitzWindow;
  readonly hidden: boolean = false;
  readonly visibilityState: string = "visible";
  readonly fonts: FontFaceSet = new FontFaceSet();
  readonly implementation: DOMImplementation = new DOMImplementation();
  private selection: Selection | null = null;
  constructor(handle: number, engine: number, url: string = DEFAULT_BASE_URL, ownerWindow?: BlitzWindow) {
    this.handle = handle;
    this.engine = engine;
    registerDocumentEngine(handle, engine);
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

  get documentElement(): BlitzElement {
    const root = wrap(blitzDocumentRoot(this.handle), this.handle);
    if (root instanceof BlitzElement && root.tagName === "HTML") return root;
    return this.findChildElement(root, "HTML") ?? this.createElement("html");
  }
  get head(): BlitzElement {
    return this.findChildElement(this.documentElement, "HEAD") ?? this.createElement("head");
  }
  get body(): BlitzElement {
    return this.findChildElement(this.documentElement, "BODY") ?? this.createElement("body");
  }
  get fullscreenElement(): BlitzElement | null {
    return this.hasFocus() ? this.documentElement : null;
  }
  hasFocus(): boolean {
    return true;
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
    const el = adoptCustomElement(tagName.toLowerCase(), handle, this.handle);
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
    return handle === 0 ? null : wrap(handle, this.handle) as BlitzElement;
  }

  /** Find the first element matching compound selectors (`tag`, `#id`, `.class`, `[attr]`, comma-separated). */
  querySelector(selector: string): BlitzElement | null {
    const all = this.querySelectorAll(selector);
    return all.length > 0 ? all[0] : null;
  }
  querySelectorAll(selector: string): BlitzElement[] {
    const result: BlitzElement[] = [];
    const root = wrap(blitzDocumentRoot(this.handle), this.handle);
    if (root !== null) collectMatches(root, selector, result);
    return result;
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
  /** Dispatch a wheel event in CSS pixels to drive scrolling and wheel listeners. */
  dispatchWheel(x: number, y: number, deltaX: number, deltaY: number, modifiers: number = 0): void {
    blitzDocumentDispatchWheel(this.handle, x, y, deltaX, deltaY, modifiers);
  }
  /** Commit text to the focused input, generating `input`/`change` events. */
  dispatchTextInput(text: string): void {
    blitzDocumentDispatchTextInput(this.handle, text);
  }
  /** Dispatch a key-down/up event (code is a Unicode code point or key code). */
  dispatchKey(code: number, pressed: boolean, modifiers: number = 0): void {
    if (pressed) blitzDocumentDispatchKeyDown(this.handle, code, modifiers);
    else blitzDocumentDispatchKeyUp(this.handle, code, modifiers);
  }
  /** Move focus to the next/previous focusable element and return it. */
  focusNext(reverse: boolean = false): BlitzElement | null {
    const handle = blitzDocumentFocusNext(this.handle, reverse ? 1 : 0);
    return handle === 0 ? null : wrap(handle, this.handle) as BlitzElement;
  }
  createRange(): Range {
    const root = this.documentElement ?? this.body;
    if (root === null) throw new Error("document has no root element");
    return new Range(root);
  }
  createTreeWalker(root: BlitzNode, whatToShow: number = SHOW_ALL, filter: NodeFilterFn | null = null): TreeWalker {
    return new TreeWalker(root, whatToShow, filter);
  }
  createNodeIterator(root: BlitzNode, whatToShow: number = SHOW_ALL, filter: NodeFilterFn | null = null): NodeIterator {
    return new NodeIterator(root, whatToShow, filter);
  }
  getSelection(): Selection {
    if (this.selection === null) {
      const root = this.documentElement ?? this.body;
      if (root === null) throw new Error("document has no root element");
      this.selection = new Selection(root);
    }
    return this.selection;
  }
  elementFromPoint(x: number, y: number): BlitzElement | null {
    const handle = blitzDocumentElementFromPoint(this.handle, x, y);
    if (handle === 0) return null;
    const node = wrapNode(handle, this.handle);
    return node instanceof BlitzElement ? node : null;
  }
  createElementNS(namespaceURI: string | null, qualifiedName: string): BlitzElement {
    const ns = namespaceURI ?? "";
    const handle = blitzNodeCreateElementNS(this.handle, ns, qualifiedName);
    if (handle === 0) return this.createElement(qualifiedName);
    const el = adoptCustomElement(qualifiedName.toLowerCase(), handle, this.handle);
    putNode(el);
    return el;
  }
  execCommand(commandId: string, _showUI?: boolean, value?: string): boolean {
    const command = commandId.toLowerCase();
    if (command === "inserttext" || command === "insertplaintext") {
      if (value !== undefined) blitzDocumentDispatchTextInput(this.handle, value);
      return true;
    }
    if (command === "copy" || command === "cut" || command === "paste") return true;
    return false;
  }
  queryCommandSupported(commandId: string): boolean {
    const command = commandId.toLowerCase();
    return command === "inserttext" || command === "insertplaintext"
      || command === "copy" || command === "cut" || command === "paste";
  }
  get activeElement(): BlitzElement | null {
    const handle = blitzDocumentGetActiveElement(this.handle);
    return handle === 0 ? null : wrap(handle, this.handle) as BlitzElement;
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
    scopeGlobalStyles(options.css !== undefined ? options.css : ""),
  );
  ensureResourceCallback(eng);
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
  if (nativeWindowHandle !== 0) {
    blitzWindowClose(nativeWindowHandle);
    nativeWindowHandle = 0;
  }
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
    injectedShadowScopes.clear();
  }
  windowTitleOverride = options.title !== undefined ? options.title : "";
  windowIconOverride = options.icon !== undefined ? options.icon : "";
  nativeCss = options.css !== undefined ? options.css : "";
  lastChromeKey = "";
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
  installGlobals();
  upgradeDocument(doc);
  return doc;
}

/**
 * Bind the standard Web globals on `globalThis`. FFI manifests only export
 * functions, so scriptc cannot inject object globals from `ffi.json`; a single
 * entry-side call exposes `window`, `document`, `location`, `history`,
 * `localStorage` and the DOM constructors/functions to every module (including
 * unmodified third-party TS sources) without per-file imports.
 */
export function installGlobals(): void {
  // Cast through `unknown` so `dom.ts` compiles standalone (without the
  // `declare global` block that lives in `globals.ts`).
  const g = globalThis as unknown as Record<string, unknown>;
  g.customElements = customElements;
  g.HTMLElement = BlitzElement;
  g.window = window;
  g.document = document;
  g.location = window.location;
  g.history = window.history;
  g.localStorage = localStorage;
  g.sessionStorage = sessionStorage;
  g.CSS = CSS;
  g.DOMParser = DOMParser;
  g.DOMRect = DOMRect;
  g.Image = Image;
  g.IntersectionObserver = IntersectionObserver;
  g.MouseEvent = DomMouseEvent;
  g.MutationObserver = MutationObserver;
  g.NodeFilter = NodeFilter;
  g.Range = Range;
  g.ResizeObserver = ResizeObserver;
  g.Selection = Selection;
  g.WheelEvent = DomWheelEvent;
  g.KeyboardEvent = DomKeyboardEvent;
  g.FocusEvent = DomFocusEvent;
  g.PointerEvent = DomPointerEvent;
  g.ClipboardEvent = DomClipboardEvent;
  g.StorageEvent = DomStorageEvent;
  g.ErrorEvent = DomErrorEvent;
  g.CompositionEvent = DomCompositionEvent;
  g.DragEvent = DomDragEvent;
  g.InputEvent = DomInputEvent;
  g.UIEvent = DomUIEvent;
  g.FileReader = FileReader;
  g.DOMStringMap = DOMStringMap;
  g.XMLSerializer = XMLSerializer;
  g.NodeIterator = NodeIterator;
  g.TreeWalker = TreeWalker;
  g.cancelAnimationFrame = cancelAnimationFrame;
  g.getComputedStyle = getComputedStyle;
  g.matchMedia = matchMedia;
  g.requestAnimationFrame = requestAnimationFrame;
}

let nativeWindowHandle = 0;
let windowTitleOverride = "";
let windowIconOverride = "";
let nativeCss = "";
let lastChromeKey = "";

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeBase64(text: string): Uint8Array | null {
  let clean = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch === "=" || ch === "\n" || ch === "\r" || ch === " " || ch === "\t") continue;
    clean += ch;
  }
  if (clean.length < 4 || clean.length % 4 !== 0) return null;
  const out = new Uint8Array((clean.length / 4) * 3);
  let pos = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = BASE64_ALPHABET.indexOf(clean.charAt(i));
    const b = BASE64_ALPHABET.indexOf(clean.charAt(i + 1));
    const c = BASE64_ALPHABET.indexOf(clean.charAt(i + 2));
    const d = BASE64_ALPHABET.indexOf(clean.charAt(i + 3));
    if (a < 0 || b < 0 || c < 0 || d < 0) return null;
    out[pos++] = (a << 2) | (b >> 4);
    out[pos++] = ((b & 15) << 4) | (c >> 2);
    out[pos++] = ((c & 3) << 6) | d;
  }
  const last = text.charAt(text.length - 1);
  const prev = text.charAt(text.length - 2);
  const pad = last === "=" ? (prev === "=" ? 2 : 1) : 0;
  return pad === 0 ? out : out.subarray(0, out.length - pad);
}

function iconBytesFromHref(href: string): Uint8Array | null {
  const trimmed = href.trim();
  if (findIgnoreCase(trimmed, "data:") === 0) {
    const comma = findIgnoreCase(trimmed, ",");
    if (comma < 0) return null;
    const meta = trimmed.substring(0, comma).toLowerCase();
    if (findIgnoreCase(meta, ";base64") < 0) return null;
    return decodeBase64(trimmed.substring(comma + 1));
  }
  return decodeBase64(trimmed);
}

/** Web-standard favicon lookup: `link rel="icon"`, `shortcut icon`, `apple-touch-icon`. */
function windowIconHref(doc: BlitzDocument): string {
  const head = doc.head;
  if (head === null) return "";
  const children = head.childNodes;
  let best = "";
  let bestRank = 0;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (!(child instanceof BlitzElement) || child.tagName !== "LINK") continue;
    const rel = splitWhitespace((child.getAttribute("rel") ?? "").toLowerCase());
    let rank = 0;
    if (containsToken(rel, "icon")) rank = 3;
    else if (containsToken(rel, "shortcut") && containsToken(rel, "icon")) rank = 2;
    else if (containsToken(rel, "apple-touch-icon")) rank = 1;
    if (rank > bestRank) {
      const href = child.getAttribute("href") ?? "";
      if (href.length > 0) {
        best = href;
        bestRank = rank;
      }
    }
  }
  return best;
}

function containsToken(tokens: string[], token: string): boolean {
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === token) return true;
  }
  return false;
}

const HEX_DIGITS = "0123456789abcdef";

function hexDigit(ch: string): number {
  return HEX_DIGITS.indexOf(ch.toLowerCase());
}

function stripWhitespace(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch !== " " && ch !== "\n" && ch !== "\r" && ch !== "\t") out += ch;
  }
  return out;
}

/** Parse standard CSS colors accepted by `<meta name="theme-color">`. */
function parseCssColor(value: string): number {
  const text = value.trim().toLowerCase();
  if (text.charAt(0) === "#") {
    if (text.length === 4) {
      const r = hexDigit(text.charAt(1));
      const g = hexDigit(text.charAt(2));
      const b = hexDigit(text.charAt(3));
      if (r < 0 || g < 0 || b < 0) return -1;
      return (r * 17) << 16 | (g * 17) << 8 | b * 17;
    }
    if (text.length === 7) {
      const r = hexDigit(text.charAt(1)) * 16 + hexDigit(text.charAt(2));
      const g = hexDigit(text.charAt(3)) * 16 + hexDigit(text.charAt(4));
      const b = hexDigit(text.charAt(5)) * 16 + hexDigit(text.charAt(6));
      if (r < 0 || g < 0 || b < 0) return -1;
      return r << 16 | g << 8 | b;
    }
    return -1;
  }
  if (text.substring(0, 4) === "rgb(" && text.charAt(text.length - 1) === ")") {
    const parts = text.substring(4, text.length - 1).split(",");
    if (parts.length !== 3) return -1;
    const r = parseInt(parts[0].trim(), 10);
    const g = parseInt(parts[1].trim(), 10);
    const b = parseInt(parts[2].trim(), 10);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return -1;
    return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
  }
  return -1;
}

function headMeta(doc: BlitzDocument, name: string): BlitzElement[] {
  const found: BlitzElement[] = [];
  const head = doc.head;
  if (head === null) return found;
  const children = head.childNodes;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (child instanceof BlitzElement && child.tagName === "META" &&
        (child.getAttribute("name") ?? "").toLowerCase() === name) {
      found.push(child);
    }
  }
  return found;
}

/** `<meta name="color-scheme">` -> -1 auto, 0 light, 1 dark. */
function windowColorScheme(doc: BlitzDocument): number {
  const metas = headMeta(doc, "color-scheme");
  for (let i = 0; i < metas.length; i++) {
    const parts = splitWhitespace((metas[i].getAttribute("content") ?? "").toLowerCase());
    for (let j = 0; j < parts.length; j++) {
      if (parts[j] === "dark" || parts[j] === "light") return parts[j] === "dark" ? 1 : 0;
    }
  }
  if (findIgnoreCase(stripWhitespace(nativeCss), "color-scheme:dark") >= 0) return 1;
  if (findIgnoreCase(stripWhitespace(nativeCss), "color-scheme:light") >= 0) return 0;
  return -1;
}

/** `<meta name="theme-color">` with optional `media` prefers-color-scheme. */
function windowThemeColor(doc: BlitzDocument, dark: boolean): number {
  const metas = headMeta(doc, "theme-color");
  let fallback = -1;
  for (let i = 0; i < metas.length; i++) {
    const meta = metas[i];
    const rgb = parseCssColor(meta.getAttribute("content") ?? "");
    if (rgb < 0) continue;
    const media = (meta.getAttribute("media") ?? "").toLowerCase();
    const isDark = findIgnoreCase(media, "dark") >= 0;
    const isLight = findIgnoreCase(media, "light") >= 0;
    if (dark && isDark) return rgb;
    if (!dark && isLight) return rgb;
    if (!isDark && !isLight && fallback < 0) fallback = rgb;
  }
  return fallback;
}

function hasDragRegion(node: BlitzNode): boolean {
  if (node instanceof BlitzElement) {
    const region = (node.getAttribute("app-region") ?? node.getAttribute("data-app-region") ?? "").toLowerCase();
    if (region === "drag") return true;
    const children = node.childNodes;
    for (let i = 0; i < children.length; i++) {
      if (hasDragRegion(children[i])) return true;
    }
  }
  return false;
}

/** An HTML/CSS custom titlebar (`app-region: drag`) replaces OS decorations. */
function usesCustomTitlebar(doc: BlitzDocument): boolean {
  if (findIgnoreCase(stripWhitespace(nativeCss), "app-region:drag") >= 0) return true;
  const root = doc.documentElement;
  return root !== null && hasDragRegion(root);
}

/** Keep native chrome in sync with Web-standard HTML metadata and CSS. */
function syncWindowChrome(): void {
  if (nativeWindowHandle === 0) return;
  const scheme = windowColorScheme(document);
  const dark = scheme === 1;
  const caption = windowThemeColor(document, dark);
  const custom = usesCustomTitlebar(document);
  const key = "" + scheme + "|" + caption + "|" + (custom ? 1 : 0);
  if (key === lastChromeKey) return;
  lastChromeKey = key;
  blitzWindowSetTheme(nativeWindowHandle, caption < 0 ? 0xFFFFFFFF : caption, scheme);
  blitzWindowSetFrame(nativeWindowHandle, custom ? 3 : 2);
}

/**
 * Drive custom titlebar controls from an HTML/CSS titlebar.
 * Actions: `close`, `minimize`, `maximize`, `drag`.
 */
export function windowControls(action: string): void {
  if (nativeWindowHandle === 0) return;
  let code = 0;
  if (action === "minimize") code = 1;
  else if (action === "maximize") code = 2;
  else if (action === "drag") code = 3;
  blitzWindowAction(nativeWindowHandle, code);
}

/**
 * Open a native OS window for the active document and keep its frame in sync
 * with DOM/React updates through scriptc's timer loop. The initial chrome
 * follows Web standards: `<title>` / `document.title` for the title bar,
 * `<link rel="icon">` for the window icon, `<meta name="theme-color">` and
 * `<meta name="color-scheme">` for the caption color and theme, plus
 * `app-region: drag` for an optional HTML/CSS custom titlebar with rounded
 * native corners. Returns the window handle, or 0 if the host cannot create
 * a window.
 */
export function showWindow(title?: string, icon?: string): number {
  if (nativeWindowHandle !== 0) return nativeWindowHandle;
  const overrideTitle = title !== undefined ? title : windowTitleOverride;
  const overrideIcon = icon !== undefined ? icon : windowIconOverride;
  const name = overrideTitle !== "" ? overrideTitle : (document.title || "Blitz");
  nativeWindowHandle = blitzWindowOpen(name, window.innerWidth, window.innerHeight);
  if (nativeWindowHandle === 0) return 0;
  const applyIcon = (href: string): void => {
    if (href === "") return;
    const bytes = iconBytesFromHref(href);
    if (bytes !== null) blitzWindowSetIcon(nativeWindowHandle, bytes);
  };
  let lastIconHref = overrideIcon !== "" ? overrideIcon : windowIconHref(document);
  applyIcon(lastIconHref);
  syncWindowChrome();
  let lastTitle = name;
  const tick = () => {
    if (nativeWindowHandle === 0) return;
    syncWindowChrome();
    const currentTitle = overrideTitle !== "" ? overrideTitle : (document.title || "Blitz");
    if (currentTitle !== lastTitle) {
      lastTitle = currentTitle;
      blitzWindowSetTitle(nativeWindowHandle, currentTitle);
    }
    const currentIcon = overrideIcon !== "" ? overrideIcon : windowIconHref(document);
    if (currentIcon !== lastIconHref) {
      lastIconHref = currentIcon;
      applyIcon(currentIcon);
    }
    document.resolve(blitzNow());
    if (blitzWindowPresent(nativeWindowHandle, document.handle) === 0) {
      if (blitzWindowPoll(nativeWindowHandle) === 0) {
        nativeWindowHandle = 0;
        return;
      }
    }
    setTimeout(tick, 16);
  };
  tick();
  return nativeWindowHandle;
}

export { parseUrl };

// Default browser-like globals are ready on import. Call init({ html }) to reset.
init();
