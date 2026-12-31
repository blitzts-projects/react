import { AsyncDispatcher } from 'react-reconciler/src/ReactInternalTypes';
import { enableFlightLedgers } from 'shared/ReactFeatureFlags';
import { CacheRoot } from 'shared/ReactCacheNode';
import { getCacheNode, readCacheEntry, UNTERMINATED } from 'shared/ReactCacheNode';
import { supportsRequestStorage } from '../ReactFlightServerConfig';
import { resolveRequest, getCache, addToLedger, recordCacheHit, runWithCacheUnit } from '../ReactFlightServer';
import { resolveOwner } from './ReactFlightCurrentOwner';
import { replayCachedThenables, runWithCacheEntry } from '../ReactFlightHooks';
function getCacheForType<T>(resourceType: () => T): T {
  const request = resolveRequest();
  if (request === null) {
    return resourceType();
  }
  const cache = getCache(request);
  let entry: T | void = cache.get(resourceType) as unknown;
  if (entry === undefined) {
    entry = resourceType();
    cache.set(resourceType, entry);
  }
  return entry;
}
function createCacheRoot(): CacheRoot {
  return new WeakMap();
}
export const DefaultAsyncDispatcher: AsyncDispatcher = {
  cache(fn: unknown, args: unknown[]): unknown {
    const node = getCacheNode(getCacheForType(createCacheRoot), fn, args);
    if (node.s !== UNTERMINATED) {
      replayCachedThenables(node);
      if (enableFlightLedgers && node.u !== null) {
        recordCacheHit(node.u);
      }
      return readCacheEntry(node);
    }
    return runWithCacheEntry(node, () => {
      if (enableFlightLedgers && supportsRequestStorage) {
        return runWithCacheUnit(node, fn, args);
      }
      return fn.apply(null, args);
    });
  },
  getCacheForType,
  cacheSignal(): null | AbortSignal {
    const request = resolveRequest();
    if (request) {
      return request.cacheController.signal;
    }
    return null;
  }
} as unknown;
if (enableFlightLedgers) {
  DefaultAsyncDispatcher.addToLedger = addToLedger;
}