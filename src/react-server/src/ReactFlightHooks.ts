import { CacheNode } from 'shared/ReactCacheNode';
import { cacheError, cacheValue } from 'shared/ReactCacheNode';
import { Dispatcher } from 'react-reconciler/src/ReactInternalTypes';
import { Request } from './ReactFlightServer';
import { Thenable, Usable, ReactComponentInfo } from 'shared/ReactTypes';
import { ThenableState } from './ReactFlightThenable';
import { REACT_MEMO_CACHE_SENTINEL, REACT_CONTEXT_TYPE } from 'shared/ReactSymbols';
import { createThenableState, trackUsedThenable, SuspenseException, peekSuspendedThenable } from './ReactFlightThenable';
import { isClientReference } from './ReactFlightServerConfig';
let currentRequest: null | Request = null;
let thenableIndexCounter = 0;
let thenableState = null;
let currentComponentDebugInfo = null;
export function switchHooksRequest(request: null | Request): null | Request {
  const previousRequest = currentRequest;
  currentRequest = request;
  return previousRequest;
}
export function prepareToUseHooksForComponent(prevThenableState: ThenableState | null, componentDebugInfo: null | ReactComponentInfo) {
  thenableIndexCounter = 0;
  thenableState = prevThenableState;
}
export function replayCachedThenables(entry: CacheNode): void {
  const state = thenableState;
  if (state !== null && state._cacheEnds !== undefined) {
    const end = state._cacheEnds.get(entry);
    if (end !== undefined && end > thenableIndexCounter) {
      thenableIndexCounter = end;
    }
  }
}
export function runWithCacheEntry(entry: CacheNode, callback: () => unknown): unknown {
  const start = thenableIndexCounter;
  try {
    return cacheValue(entry, callback());
  } catch (error) {
    cacheError(entry, error === SuspenseException ? peekSuspendedThenable() : error);
    throw error;
  } finally {
    const state = thenableState;
    if (state !== null && thenableIndexCounter > start) {
      const ends = state._cacheEnds || (state._cacheEnds = new WeakMap());
      ends.set(entry, thenableIndexCounter);
    }
  }
}
export function getThenableStateAfterSuspending(): ThenableState {
  const state = thenableState || createThenableState();
  thenableState = null;
  return state;
}
export function getTrackedThenablesAfterRendering(): null | Array<Thenable<unknown>> {
  return thenableState;
}
export const HooksDispatcher: Dispatcher = {
  readContext: unsupportedContext as unknown,
  use,
  useCallback<T>(callback: T): T {
    return callback;
  },
  useContext: unsupportedContext as unknown,
  useEffect: unsupportedHook as unknown,
  useImperativeHandle: unsupportedHook as unknown,
  useLayoutEffect: unsupportedHook as unknown,
  useInsertionEffect: unsupportedHook as unknown,
  useMemo<T>(nextCreate: () => T): T {
    return nextCreate();
  },
  useReducer: unsupportedHook as unknown,
  useRef: unsupportedHook as unknown,
  useState: unsupportedHook as unknown,
  useDebugValue(): void {},
  useDeferredValue: unsupportedHook as unknown,
  useTransition: unsupportedHook as unknown,
  useSyncExternalStore: unsupportedHook as unknown,
  useId,
  useHostTransitionStatus: unsupportedHook as unknown,
  useFormState: unsupportedHook as unknown,
  useActionState: unsupportedHook as unknown,
  useOptimistic: unsupportedHook as unknown,
  useMemoCache(size: number): Array<unknown> {
    const data = new Array<unknown>(size);
    for (let i = 0; i < size; i++) {
      data[i] = REACT_MEMO_CACHE_SENTINEL;
    }
    return data;
  },
  useEffectEvent: unsupportedHook as unknown
};
function unsupportedHook(): void {
  throw new Error('This Hook is not supported in Server Components.');
}
function unsupportedContext(): void {
  throw new Error('Cannot read a Client Context from a Server Component.');
}
function useId(): string {
  if (currentRequest === null) {
    throw new Error('useId can only be used while React is rendering');
  }
  const id = currentRequest.identifierCount++;
  return '_' + currentRequest.identifierPrefix + 'S_' + id.toString(32) + '_';
}
function use<T>(usable: Usable<T>): T {
  if (usable !== null && typeof usable === 'object' || typeof usable === 'function') {
    if (typeof usable.then === 'function') {
      const thenable: Thenable<T> = usable as unknown;
      const index = thenableIndexCounter;
      thenableIndexCounter += 1;
      if (thenableState === null) {
        thenableState = createThenableState();
      }
      return trackUsedThenable(thenableState, thenable, index);
    } else if (usable.$$typeof === REACT_CONTEXT_TYPE) {
      unsupportedContext();
    }
  }
  if (isClientReference(usable)) {
    const clientReference: unknown = usable;
    if (clientReference.value != null && clientReference.value.$$typeof === REACT_CONTEXT_TYPE) {
      throw new Error('Cannot read a Client Context from a Server Component.');
    } else {
      throw new Error('Cannot use() an already resolved Client Reference.');
    }
  } else {
    throw new Error('An unsupported type was passed to use(): ' + String(usable));
  }
}