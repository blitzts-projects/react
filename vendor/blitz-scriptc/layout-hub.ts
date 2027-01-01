//! Shared event-driven layout notification hub.
//!
//! Blitz's `observe_resize` tracks real layout size changes per node. Rust
//! `blitz_document_resolve` pushes one notification per watched document only
//! when a resize, viewport change or scroll happened. Observers register their
//! checks here with a reason mask, so idle frames execute zero callbacks and
//! zero layout queries.

export const LAYOUT_REASON_RESIZE = 1;
export const LAYOUT_REASON_VIEWPORT = 2;
export const LAYOUT_REASON_SCROLL = 4;
export const LAYOUT_REASON_FRAME = 8;

export interface ObserverMetrics {
  /// Number of layout notifications pushed by Rust.
  layoutNotifications: number;
  /// Number of checker invocations across all observers.
  layoutChecks: number;
  /// Number of `getBoundingClientRect` queries performed by observers.
  rectQueries: number;
  /// Number of mutation records dispatched to MutationObserver instances.
  mutationDispatches: number;
}

export const observerMetrics: ObserverMetrics = {
  layoutNotifications: 0,
  layoutChecks: 0,
  rectQueries: 0,
  mutationDispatches: 0,
};

export type LayoutChecker = (doc: number, reason: number) => void;

interface CheckerEntry {
  fn: LayoutChecker;
  mask: number;
}

const docEngines = new Map<number, number>();
const checkersByDoc = new Map<number, Set<CheckerEntry>>();
const registeredEngines = new Set<number>();

/// Associate a document handle with its owning engine handle.
export function registerDocumentEngine(doc: number, engine: number): void {
  docEngines.set(doc, engine);
}

export function engineForDoc(doc: number): number {
  const engine = docEngines.get(doc);
  return engine === undefined ? 0 : engine;
}

function ensureEngineCallback(engine: number): void {
  if (registeredEngines.has(engine)) return;
  registeredEngines.add(engine);
  blitzSetLayoutCallback(engine, (doc, reason) => {
    observerMetrics.layoutNotifications++;
    const set = checkersByDoc.get(doc);
    if (set === undefined || set.size === 0) return;
    const list: CheckerEntry[] = [];
    set.forEach((entry) => list.push(entry));
    for (let i = 0; i < list.length; i++) {
      if ((list[i].mask & reason) === 0) continue;
      observerMetrics.layoutChecks++;
      list[i].fn(doc, reason);
    }
  });
}

function syncWatchMask(doc: number): void {
  const set = checkersByDoc.get(doc);
  let mask = 0;
  if (set !== undefined) {
    set.forEach((entry) => { mask |= entry.mask; });
  }
  blitzDocumentWatchLayout(doc, mask);
}

export function addLayoutChecker(doc: number, fn: LayoutChecker, mask: number): void {
  ensureEngineCallback(engineForDoc(doc));
  let set = checkersByDoc.get(doc);
  if (set === undefined) {
    set = new Set<CheckerEntry>();
    checkersByDoc.set(doc, set);
  }
  set.add({ fn, mask });
  syncWatchMask(doc);
}

export function removeLayoutChecker(doc: number, fn: LayoutChecker): void {
  const set = checkersByDoc.get(doc);
  if (set === undefined) return;
  set.forEach((entry) => {
    if (entry.fn === fn) set.delete(entry);
  });
  if (set.size === 0) checkersByDoc.delete(doc);
  syncWatchMask(doc);
}

/// Enable or disable Blitz's native per-node resize tracking.
export function observeNodeResize(node: number, enabled: boolean): void {
  blitzNodeObserveResize(node, enabled);
}

/// Clean up all observer registrations when a document is closed.
export function forgetDocument(doc: number): void {
  checkersByDoc.delete(doc);
  docEngines.delete(doc);
}
