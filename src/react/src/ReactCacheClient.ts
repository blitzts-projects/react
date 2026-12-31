import { CacheCall } from 'react-reconciler/src/ReactInternalTypes';
import { disableClientCache } from 'shared/ReactFeatureFlags';
import ReactSharedInternals from 'shared/ReactSharedInternals';
import { setIsCallingCachedFunctionInDEV } from './ReactHooks';
function noopCache<A extends unknown[], T>(fn: (...args) => T): (...args) => T {
  return function () {
    return fn.apply(null, arguments);
  };
}
function resolveCacheCall(): CacheCall | void {
  let dispatcher = ReactSharedInternals.A;
  if (dispatcher === null && ReactSharedInternals.asyncContext !== null) {
    dispatcher = ReactSharedInternals.asyncContext.getDispatcher();
  }
  return dispatcher === null ? ReactSharedInternals.C ?? undefined : dispatcher.cache;
}
function clientCache<A extends unknown[], T>(fn: (...args) => T): (...args) => T {
  return function () {
    const call = resolveCacheCall();
    if (call === undefined) {
      return fn.apply(null, arguments);
    }
    const prevDispatcher = ReactSharedInternals.H;
    ReactSharedInternals.H = null;
    let prevIsCallingInDEV = false;
    try {
      return call(fn, arguments) as unknown;
    } finally {
      ReactSharedInternals.H = prevDispatcher;
    }
  };
}
export const cache: typeof noopCache = disableClientCache ? noopCache : clientCache;
export function cacheSignal(): null | AbortSignal {
  return null;
}