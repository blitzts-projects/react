//! Push-driven observers and responsive media queries over the Blitz DOM C ABI.
//!
//! Rust `blitz_document_resolve` emits one notification per watched document
//! after style/layout and event dispatch. Layout-driven observers register a
//! check in `layout-hub.ts`; they never poll via `requestAnimationFrame` and
//! perform zero layout queries while no document is resolving. MutationObserver
//! is event-driven through `mutations.ts` and batches records in a microtask.

import {
  BlitzElement,
  BlitzEvent,
  BlitzNode,
  DOMRect,
  document,
  hasAncestor,
  window,
  wrapNode,
} from "./dom.ts";
import {
  LAYOUT_REASON_FRAME,
  LAYOUT_REASON_RESIZE,
  LAYOUT_REASON_SCROLL,
  LAYOUT_REASON_VIEWPORT,
  addLayoutChecker,
  observeNodeResize,
  observerMetrics,
  removeLayoutChecker,
  type LayoutChecker,
  type ObserverMetrics,
} from "./layout-hub.ts";
import {
  MUTATION_ATTRIBUTES,
  MUTATION_CHARACTER_DATA,
  MUTATION_CHILD_LIST,
  addMutationHook,
  removeMutationHook,
  type MutationRecord as RawMutationRecord,
} from "./mutations.ts";

export {
  LAYOUT_REASON_FRAME,
  LAYOUT_REASON_RESIZE,
  LAYOUT_REASON_SCROLL,
  LAYOUT_REASON_VIEWPORT,
  MUTATION_ATTRIBUTES,
  MUTATION_CHARACTER_DATA,
  MUTATION_CHILD_LIST,
  observerMetrics,
  type ObserverMetrics,
};

export interface ResizeObserverEntry {
  target: BlitzElement;
  contentRect: DOMRect;
}

export type ResizeObserverCallback = (
  entries: ResizeObserverEntry[],
  observer: ResizeObserver,
) => void;

export class ResizeObserver {
  private callback: ResizeObserverCallback;
  private targets: BlitzElement[];
  private sizes: Map<BlitzElement, string>;
  private watchedDocs: Set<number>;
  private disposed: boolean;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    this.targets = [];
    this.sizes = new Map<BlitzElement, string>();
    this.watchedDocs = new Set<number>();
    this.disposed = false;
  }

  observe(target: BlitzElement): void {
    if (this.disposed) return;
    for (let i = 0; i < this.targets.length; i++) {
      if (this.targets[i] === target) return;
    }
    this.targets.push(target);
    observeNodeResize(target.handle, true);
    if (!this.watchedDocs.has(target.doc)) {
      this.watchedDocs.add(target.doc);
      addLayoutChecker(target.doc, this.check, LAYOUT_REASON_RESIZE);
      this.check(target.doc, LAYOUT_REASON_RESIZE);
    }
  }

  unobserve(target: BlitzElement): void {
    const kept: BlitzElement[] = [];
    for (let i = 0; i < this.targets.length; i++) {
      if (this.targets[i] !== target) kept.push(this.targets[i]);
    }
    this.targets = kept;
    this.sizes.delete(target);
    observeNodeResize(target.handle, false);
    this.syncWatchedDocs();
  }

  disconnect(): void {
    this.disposed = true;
    for (let i = 0; i < this.targets.length; i++) {
      observeNodeResize(this.targets[i].handle, false);
    }
    this.targets = [];
    this.sizes.clear();
    this.watchedDocs.forEach((doc) => removeLayoutChecker(doc, this.check));
    this.watchedDocs.clear();
  }

  private syncWatchedDocs(): void {
    const needed = new Set<number>();
    for (let i = 0; i < this.targets.length; i++) needed.add(this.targets[i].doc);
    this.watchedDocs.forEach((doc) => {
      if (!needed.has(doc)) {
        removeLayoutChecker(doc, this.check);
        this.watchedDocs.delete(doc);
      }
    });
  }

  private rectKey(rect: DOMRect): string {
    return rect.width.toString() + "x" + rect.height.toString();
  }

  private check: LayoutChecker = (doc: number, reason: number) => {
    if (this.disposed || reason === 0) return;
    const entries: ResizeObserverEntry[] = [];
    for (let i = 0; i < this.targets.length; i++) {
      const target = this.targets[i];
      if (target.doc !== doc) continue;
      observerMetrics.rectQueries++;
      const rect = target.getBoundingClientRect();
      const key = this.rectKey(rect);
      const previous = this.sizes.get(target);
      if (previous !== key) {
        this.sizes.set(target, key);
        entries.push({ target, contentRect: rect });
      }
    }
    if (entries.length > 0) this.callback(entries, this);
  };
}

export interface IntersectionObserverInit {
  root: BlitzElement | null;
  threshold: number;
}

export interface IntersectionObserverEntry {
  target: BlitzElement;
  isIntersecting: boolean;
  intersectionRatio: number;
  boundingClientRect: DOMRect;
}

export type IntersectionObserverCallback = (
  entries: IntersectionObserverEntry[],
  observer: IntersectionObserver,
) => void;

export class IntersectionObserver {
  private callback: IntersectionObserverCallback;
  private root: BlitzElement | null;
  private threshold: number;
  private targets: BlitzElement[];
  private states: Map<BlitzElement, boolean>;
  private watchedDocs: Set<number>;
  private disposed: boolean;

  constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit = {
    root: null,
    threshold: 0,
  }) {
    this.callback = callback;
    this.root = options.root;
    this.threshold = options.threshold;
    this.targets = [];
    this.states = new Map<BlitzElement, boolean>();
    this.watchedDocs = new Set<number>();
    this.disposed = false;
  }

  observe(target: BlitzElement): void {
    if (this.disposed) return;
    for (let i = 0; i < this.targets.length; i++) {
      if (this.targets[i] === target) return;
    }
    this.targets.push(target);
    if (!this.watchedDocs.has(target.doc)) {
      this.watchedDocs.add(target.doc);
      addLayoutChecker(
        target.doc,
        this.check,
        LAYOUT_REASON_FRAME | LAYOUT_REASON_RESIZE | LAYOUT_REASON_VIEWPORT | LAYOUT_REASON_SCROLL,
      );
      this.check(target.doc, LAYOUT_REASON_RESIZE);
    }
  }

  unobserve(target: BlitzElement): void {
    const kept: BlitzElement[] = [];
    for (let i = 0; i < this.targets.length; i++) {
      if (this.targets[i] !== target) kept.push(this.targets[i]);
    }
    this.targets = kept;
    this.states.delete(target);
    this.syncWatchedDocs();
  }

  disconnect(): void {
    this.disposed = true;
    this.targets = [];
    this.states.clear();
    this.watchedDocs.forEach((doc) => removeLayoutChecker(doc, this.check));
    this.watchedDocs.clear();
  }

  private syncWatchedDocs(): void {
    const needed = new Set<number>();
    for (let i = 0; i < this.targets.length; i++) needed.add(this.targets[i].doc);
    this.watchedDocs.forEach((doc) => {
      if (!needed.has(doc)) {
        removeLayoutChecker(doc, this.check);
        this.watchedDocs.delete(doc);
      }
    });
  }

  private viewportRect(): DOMRect {
    if (this.root !== null) {
      observerMetrics.rectQueries++;
      return this.root.getBoundingClientRect();
    }
    return new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  }

  private ratio(targetRect: DOMRect, rootRect: DOMRect): number {
    const area = targetRect.width * targetRect.height;
    if (area <= 0) return 0;
    const left = targetRect.left > rootRect.left ? targetRect.left : rootRect.left;
    const top = targetRect.top > rootRect.top ? targetRect.top : rootRect.top;
    const right = targetRect.right < rootRect.right ? targetRect.right : rootRect.right;
    const bottom = targetRect.bottom < rootRect.bottom ? targetRect.bottom : rootRect.bottom;
    const w = right - left;
    const h = bottom - top;
    if (w <= 0 || h <= 0) return 0;
    const overlap = w * h;
    return overlap > area ? 1 : overlap / area;
  }

  private check: LayoutChecker = (doc: number, reason: number) => {
    if (this.disposed || reason === 0) return;
    const rootRect = this.viewportRect();
    const entries: IntersectionObserverEntry[] = [];
    for (let i = 0; i < this.targets.length; i++) {
      const target = this.targets[i];
      if (target.doc !== doc) continue;
      observerMetrics.rectQueries++;
      const rect = target.getBoundingClientRect();
      const ratio = this.ratio(rect, rootRect);
      const intersecting = ratio >= this.threshold;
      const previous = this.states.get(target);
      if (previous !== intersecting) {
        this.states.set(target, intersecting);
        entries.push({
          target,
          isIntersecting: intersecting,
          intersectionRatio: ratio,
          boundingClientRect: rect,
        });
      }
    }
    if (entries.length > 0) this.callback(entries, this);
  };
}

export interface MutationRecord {
  type: string;
  target: BlitzNode;
  attributeName: string;
}

export type MutationCallback = (records: MutationRecord[], observer: MutationObserver) => void;

export interface MutationObserverInit {
  childList?: boolean;
  attributes?: boolean;
  characterData?: boolean;
  subtree?: boolean;
  attributeFilter?: string[];
}

interface MutationSubscription {
  target: BlitzNode;
  childList: boolean;
  attributes: boolean;
  characterData: boolean;
  subtree: boolean;
  attributeFilter: string[] | null;
}

/// One shared hook for every MutationObserver instance, registered only while
/// at least one observer is active.
const activeMutationObservers = new Set<MutationObserver>();
let mutationHookId = 0;

function ensureMutationDispatcher(): void {
  if (mutationHookId !== 0) return;
  mutationHookId = addMutationHook((raw: RawMutationRecord) => {
    activeMutationObservers.forEach((obs) => obs.onRawMutation(raw));
  });
}

function releaseMutationDispatcher(): void {
  if (activeMutationObservers.size > 0 || mutationHookId === 0) return;
  removeMutationHook(mutationHookId);
  mutationHookId = 0;
}

export class MutationObserver {
  private callback: MutationCallback;
  private records: MutationRecord[];
  private subscriptions: MutationSubscription[];
  private scheduled: boolean;
  private disposed: boolean;

  constructor(callback: MutationCallback) {
    this.callback = callback;
    this.records = [];
    this.subscriptions = [];
    this.scheduled = false;
    this.disposed = false;
    activeMutationObservers.add(this);
    ensureMutationDispatcher();
  }

  observe(target: BlitzNode, options: MutationObserverInit | null = null): void {
    if (this.disposed) return;
    for (let i = 0; i < this.subscriptions.length; i++) {
      const sub = this.subscriptions[i];
      if (sub.target.handle === target.handle && sub.target.doc === target.doc) {
        this.subscriptions.splice(i, 1);
        break;
      }
    }
    const childList = options === null || options.childList === undefined ? true : options.childList;
    const attributes = options === null || options.attributes === undefined ? true : options.attributes;
    const characterData = options === null || options.characterData === undefined ? true : options.characterData;
    const subtree = options === null || options.subtree === undefined ? false : options.subtree;
    const attributeFilter = options === null || options.attributeFilter === undefined
      ? null : options.attributeFilter;
    this.subscriptions.push({
      target,
      childList,
      attributes,
      characterData,
      subtree,
      attributeFilter,
    });
  }

  takeRecords(): MutationRecord[] {
    const batch = this.records;
    this.records = [];
    return batch;
  }

  private accepts(raw: RawMutationRecord, sub: MutationSubscription): boolean {
    if (raw.target.doc !== sub.target.doc) return false;
    const same = raw.target.handle === sub.target.handle;
    if (!same && !(sub.subtree && hasAncestor(raw.target.handle, sub.target.handle))) return false;
    if (raw.type === MUTATION_CHILD_LIST) return sub.childList;
    if (raw.type === MUTATION_ATTRIBUTES) {
      if (!sub.attributes) return false;
      if (sub.attributeFilter === null) return true;
      return sub.attributeFilter.indexOf(raw.attributeName) >= 0;
    }
    if (raw.type === MUTATION_CHARACTER_DATA) return sub.characterData;
    return false;
  }

  onRawMutation(raw: RawMutationRecord): void {
    if (this.disposed || this.subscriptions.length === 0) return;
    let matched = false;
    for (let i = 0; i < this.subscriptions.length; i++) {
      if (this.accepts(raw, this.subscriptions[i])) {
        matched = true;
        break;
      }
    }
    if (!matched) return;
    const target = wrapNode(raw.target.handle, raw.target.doc);
    if (target === null) return;
    observerMetrics.mutationDispatches++;
    this.records.push({ type: raw.type, target, attributeName: raw.attributeName });
    if (!this.scheduled) {
      this.scheduled = true;
      queueMicrotask(() => {
        this.scheduled = false;
        const batch = this.records;
        this.records = [];
        if (batch.length > 0) this.callback(batch, this);
      });
    }
  }

  disconnect(): void {
    this.disposed = true;
    this.records = [];
    this.subscriptions = [];
    activeMutationObservers.delete(this);
    releaseMutationDispatcher();
  }
}

export interface MediaQueryList {
  readonly media: string;
  readonly matches: boolean;
  addEventListener(type: string, listener: (event: BlitzEvent) => void): void;
  removeEventListener(type: string, listener: (event: BlitzEvent) => void): void;
  disconnect(): void;
}

function parseMediaQuery(media: string): [boolean, number] {
  // Supports "(min-width: Npx)", "(max-width: Npx)", "(orientation: landscape|portrait)".
  if (media.indexOf("min-width") >= 0) {
    const start = media.indexOf(":");
    const end = media.indexOf("px", start);
    if (start >= 0 && end > start) {
      const value = parseInt(media.slice(start + 1, end), 10);
      return [true, value];
    }
  }
  if (media.indexOf("max-width") >= 0) {
    const start = media.indexOf(":");
    const end = media.indexOf("px", start);
    if (start >= 0 && end > start) {
      const value = parseInt(media.slice(start + 1, end), 10);
      return [false, value];
    }
  }
  return [true, 0];
}

export class BlitzMediaQueryList implements MediaQueryList {
  media: string;
  matches: boolean;
  private listeners: ((event: BlitzEvent) => void)[];
  private greater: boolean;
  private threshold: number;
  private doc: number;
  private disposed: boolean;

  constructor(media: string) {
    this.media = media;
    this.listeners = [];
    const [greater, threshold] = parseMediaQuery(media);
    this.greater = greater;
    this.threshold = threshold;
    this.matches = this.evaluate();
    this.doc = document.handle;
    this.disposed = false;
    addLayoutChecker(this.doc, this.check, LAYOUT_REASON_VIEWPORT);
  }

  private evaluate(): boolean {
    if (this.media.indexOf("orientation: landscape") >= 0) {
      return window.innerWidth >= window.innerHeight;
    }
    if (this.media.indexOf("orientation: portrait") >= 0) {
      return window.innerWidth < window.innerHeight;
    }
    return this.greater
      ? window.innerWidth >= this.threshold
      : window.innerWidth <= this.threshold;
  }

  private check: LayoutChecker = (_doc: number, reason: number) => {
    if (this.disposed || reason === 0) return;
    const next = this.evaluate();
    if (next !== this.matches) {
      this.matches = next;
      const ev = new BlitzEvent("change", null, null, 0, 0, 0, 0);
      const snapshot = this.listeners.slice();
      for (let i = 0; i < snapshot.length; i++) snapshot[i](ev);
    }
  };

  addEventListener(type: string, listener: (event: BlitzEvent) => void): void {
    if (type !== "change") return;
    this.listeners.push(listener);
  }

  removeEventListener(type: string, listener: (event: BlitzEvent) => void): void {
    if (type !== "change") return;
    const kept: ((event: BlitzEvent) => void)[] = [];
    for (let i = 0; i < this.listeners.length; i++) {
      if (this.listeners[i] !== listener) kept.push(this.listeners[i]);
    }
    this.listeners = kept;
  }

  disconnect(): void {
    this.disposed = true;
    this.listeners = [];
    removeLayoutChecker(this.doc, this.check);
  }
}

export function matchMedia(media: string): MediaQueryList {
  return new BlitzMediaQueryList(media);
}
