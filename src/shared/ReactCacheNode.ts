import { Thenable } from './ReactTypes';
export const UNTERMINATED = 0;
export const TERMINATED = 1;
export const ERRORED = 2;
export type CacheRoot = WeakMap<unknown, CacheNode>;
export type CacheNode = {
  s: 0 | 1 | 2;
  v: unknown;
  o: null | WeakMap<unknown, CacheNode>;
  p: null | Map<unknown, CacheNode>;
  u: unknown;
};
function createCacheNode(): CacheNode {
  return {
    s: UNTERMINATED,
    v: undefined,
    o: null,
    p: null,
    u: null
  };
}
function isObjectKey(arg: unknown): boolean {
  return typeof arg === 'function' || typeof arg === 'object' && arg !== null;
}
export function findCacheEntry(storage: CacheRoot, fn: unknown, args: unknown[]): CacheNode | void {
  let node = storage.get(fn);
  for (let i = 0; node !== undefined && i < args.length; i++) {
    const arg = args[i];
    const children = isObjectKey(arg) ? node.o : node.p;
    node = children === null ? undefined : children.get(arg as unknown);
  }
  return node !== undefined && node.s !== UNTERMINATED ? node : undefined;
}
export function getCacheNode(storage: CacheRoot, fn: unknown, args: unknown[]): CacheNode {
  const root = storage.get(fn);
  let node: CacheNode;
  if (root === undefined) {
    node = createCacheNode();
    storage.set(fn, node);
  } else {
    node = root;
  }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const children = isObjectKey(arg) ? node.o || (node.o = new WeakMap()) : node.p || (node.p = new Map());
    let child = children.get(arg as unknown);
    if (child === undefined) {
      child = createCacheNode();
      children.set(arg as unknown, child);
    }
    node = child;
  }
  return node;
}
export function readCacheEntry(node: CacheNode): unknown {
  if (node.s === ERRORED) {
    throw node.v;
  }
  return node.v;
}
export function cacheValue(node: CacheNode, value: unknown): unknown {
  node.s = TERMINATED;
  node.v = value;
  return value;
}
export function cacheError(node: CacheNode, error: unknown): void {
  node.s = ERRORED;
  node.v = error;
  if (error !== null && (typeof error === 'object' || typeof error === 'function') && typeof error.then === 'function') {
    const expire = () => {
      if (node.s === ERRORED && node.v === error) {
        node.s = UNTERMINATED;
        node.v = undefined;
      }
    };
    const thenable: Thenable<unknown> = error as unknown;
    thenable.then(expire, expire);
  }
}