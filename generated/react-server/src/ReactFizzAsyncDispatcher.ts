import { AsyncDispatcher } from 'react-reconciler/src/ReactInternalTypes';
import { ComponentStackNode } from './ReactFizzComponentStack';
import { disableClientCache } from 'shared/ReactFeatureFlags';
import { resolveRequestCache } from './ReactFizzServer';
import { getCacheNode, readCacheEntry, cacheValue, cacheError, UNTERMINATED } from 'shared/ReactCacheNode';
import { currentTaskInDEV } from './ReactFizzCurrentTask';
export const DefaultAsyncDispatcher: AsyncDispatcher = {} as unknown;
if (!disableClientCache) {
  DefaultAsyncDispatcher.cache = (fn, args) => {
    const cache = resolveRequestCache();
    if (cache === null) {
      return fn.apply(null, args);
    }
    const node = getCacheNode(cache, fn, args);
    if (node.s !== UNTERMINATED) {
      return readCacheEntry(node);
    }
    try {
      return cacheValue(node, fn.apply(null, args));
    } catch (error) {
      cacheError(node, error);
      throw error;
    }
  };
}