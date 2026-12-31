import { Dispatcher } from 'react-reconciler/src/ReactInternalTypes';
import { ReactContext, StartTransitionOptions, Thenable, Usable, ReactRecoverable, ReactCustomFormAction, Awaited } from 'shared/ReactTypes';
import { ResumableState } from './ReactFizzConfig';
import { Request, Task, KeyNode } from './ReactFizzServer';
import { ThenableState } from './ReactFizzThenable';
import { TransitionStatus } from './ReactFizzConfig';
import { readContext as readContextImpl } from './ReactFizzNewContext';
import { getTreeId } from './ReactFizzTreeContext';
import { createThenableState, trackUsedThenable, readPreviousThenable } from './ReactFizzThenable';
import { makeId, NotPendingTransition, supportsClientAPIs } from './ReactFizzConfig';
import { createFastHash } from './ReactServerStreamConfig';
import is from 'shared/objectIs';
import hasOwnProperty from 'shared/hasOwnProperty';
import { REACT_CONTEXT_TYPE, REACT_RECOVERABLE_TYPE, REACT_MEMO_CACHE_SENTINEL } from 'shared/ReactSymbols';
import { checkAttributeStringCoercion } from 'shared/CheckStringCoercion';
import { getFormState } from './ReactFizzServer';
import noop from 'shared/noop';
type BasicStateAction<S> = ((arg0: S) => S) | S;
type Dispatch<A> = (arg0: A) => void;
type Update<A> = {
  action: A;
  next: Update<A> | null;
};
type UpdateQueue<A> = {
  last: Update<A> | null;
  dispatch: unknown;
};
type Hook = {
  memoizedState: unknown;
  queue: UpdateQueue<unknown> | null;
  next: Hook | null;
};
let currentlyRenderingComponent: unknown | null = null;
let currentlyRenderingTask: Task | null = null;
let currentlyRenderingRequest: Request | null = null;
let currentlyRenderingKeyPath: KeyNode | null = null;
let firstWorkInProgressHook: Hook | null = null;
let workInProgressHook: Hook | null = null;
let isReRender: boolean = false;
let didScheduleRenderPhaseUpdate: boolean = false;
let localIdCounter: number = 0;
let actionStateCounter: number = 0;
let actionStateMatchingIndex: number = -1;
let thenableIndexCounter: number = 0;
let thenableState: ThenableState | null = null;
const browserReasonInitializationFallback = 'The reason for browser-only rendering could not be determined because its ' + 'initializer threw.';
export function createRecoverableError(recoverable: ReactRecoverable): Error {
  const reason = recoverable._reason;
  let initializedReason;
  if (typeof reason === 'function') {
    try {
      initializedReason = reason();
    } catch {
      initializedReason = browserReasonInitializationFallback;
    }
  } else {
    initializedReason = reason;
  }
  const error = new Error('Browser-only rendering was requested by `browser()`.', reason === undefined ? undefined : {
    cause: initializedReason
  });
  Object.defineProperty(error, REACT_RECOVERABLE_TYPE, {
    value: true
  });
  return error;
}
export function isRecoverableError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  return (error as unknown)[REACT_RECOVERABLE_TYPE] === true;
}
export function cloneRecoverableErrorAsFatal(recoverableError: Error): Error {
  const fatalRecoverableError = new Error('The server render could not complete because client rendering was ' + "requested outside a Suspense boundary. See this error's cause for " + 'additional details.', hasOwnProperty.call(recoverableError, 'cause') ? {
    cause: (recoverableError as unknown).cause
  } : undefined);
  const stack = recoverableError.stack;
  if (stack !== undefined) {
    const frameStart = stack.indexOf('\n');
    fatalRecoverableError.stack = fatalRecoverableError.name + ': ' + fatalRecoverableError.message + (frameStart === -1 ? '' : stack.slice(frameStart));
  } else {
    (fatalRecoverableError as unknown).stack = undefined;
  }
  return fatalRecoverableError;
}
let renderPhaseUpdates: Map<UpdateQueue<unknown>, Update<unknown>> | null = null;
let numberOfReRenders: number = 0;
const RE_RENDER_LIMIT = 25;
let isInHookUserCodeInDev = false;
let currentHookNameInDev: string | null | undefined;
function resolveCurrentlyRenderingComponent(): unknown {
  if (currentlyRenderingComponent === null) {
    throw new Error('Invalid hook call. Hooks can only be called inside of the body of a function component. This could happen for' + ' one of the following reasons:\n' + '1. You might have mismatching versions of React and the renderer (such as React DOM)\n' + '2. You might be breaking the Rules of Hooks\n' + '3. You might have more than one copy of React in the same app\n' + 'See https://react.dev/link/invalid-hook-call for tips about how to debug and fix this problem.');
  }
  return currentlyRenderingComponent;
}
function areHookInputsEqual(nextDeps: Array<unknown>, prevDeps: Array<unknown> | null) {
  if (prevDeps === null) {
    return false;
  }
  for (let i = 0; i < prevDeps.length && i < nextDeps.length; i++) {
    if (is(nextDeps[i], prevDeps[i])) {
      continue;
    }
    return false;
  }
  return true;
}
function createHook(): Hook {
  if (numberOfReRenders > 0) {
    throw new Error('Rendered more hooks than during the previous render');
  }
  return {
    memoizedState: null,
    queue: null,
    next: null
  };
}
function createWorkInProgressHook(): Hook {
  if (workInProgressHook === null) {
    if (firstWorkInProgressHook === null) {
      isReRender = false;
      firstWorkInProgressHook = workInProgressHook = createHook();
    } else {
      isReRender = true;
      workInProgressHook = firstWorkInProgressHook;
    }
  } else {
    if (workInProgressHook.next === null) {
      isReRender = false;
      workInProgressHook = workInProgressHook.next = createHook();
    } else {
      isReRender = true;
      workInProgressHook = workInProgressHook.next;
    }
  }
  return workInProgressHook;
}
export function prepareToUseHooks(request: Request, task: Task, keyPath: KeyNode | null, componentIdentity: unknown, prevThenableState: ThenableState | null): void {
  currentlyRenderingComponent = componentIdentity;
  currentlyRenderingTask = task;
  currentlyRenderingRequest = request;
  currentlyRenderingKeyPath = keyPath;
  localIdCounter = 0;
  actionStateCounter = 0;
  actionStateMatchingIndex = -1;
  thenableIndexCounter = 0;
  thenableState = prevThenableState;
}
export function prepareToUseThenableState(prevThenableState: ThenableState | null): void {
  thenableIndexCounter = 0;
  thenableState = prevThenableState;
}
export function finishHooks(Component: unknown, props: unknown, children: unknown, refOrContext: unknown): unknown {
  while (didScheduleRenderPhaseUpdate) {
    didScheduleRenderPhaseUpdate = false;
    localIdCounter = 0;
    actionStateCounter = 0;
    actionStateMatchingIndex = -1;
    thenableIndexCounter = 0;
    numberOfReRenders += 1;
    workInProgressHook = null;
    children = Component(props, refOrContext);
  }
  resetHooksState();
  return children;
}
export function getThenableStateAfterSuspending(): null | ThenableState {
  const state = thenableState;
  thenableState = null;
  return state;
}
export function checkDidRenderIdHook(): boolean {
  const didRenderIdHook = localIdCounter !== 0;
  return didRenderIdHook;
}
export function getActionStateCount(): number {
  return actionStateCounter;
}
export function getActionStateMatchingIndex(): number {
  return actionStateMatchingIndex;
}
export function resetHooksState(): void {
  currentlyRenderingComponent = null;
  currentlyRenderingTask = null;
  currentlyRenderingRequest = null;
  currentlyRenderingKeyPath = null;
  didScheduleRenderPhaseUpdate = false;
  firstWorkInProgressHook = null;
  numberOfReRenders = 0;
  renderPhaseUpdates = null;
  workInProgressHook = null;
}
function readContext<T>(context: ReactContext<T>): T {
  return readContextImpl(context);
}
function useContext<T>(context: ReactContext<T>): T {
  resolveCurrentlyRenderingComponent();
  return readContextImpl(context);
}
function basicStateReducer<S>(state: S, action: BasicStateAction<S>): S {
  return typeof action === 'function' ? action(state) : action;
}
export function useState<S>(initialState: (() => S) | S): [S, Dispatch<BasicStateAction<S>>] {
  return useReducer(basicStateReducer, initialState as unknown);
}
export function useReducer<S, I, A>(reducer: (arg0: S, arg1: A) => S, initialArg: I, init?: (arg0: I) => S): [S, Dispatch<A>] {
  currentlyRenderingComponent = resolveCurrentlyRenderingComponent();
  workInProgressHook = createWorkInProgressHook();
  if (isReRender) {
    const queue: UpdateQueue<A> = workInProgressHook.queue as unknown;
    const dispatch: Dispatch<A> = queue.dispatch as unknown;
    if (renderPhaseUpdates !== null) {
      const firstRenderPhaseUpdate = renderPhaseUpdates.get(queue);
      if (firstRenderPhaseUpdate !== undefined) {
        renderPhaseUpdates.delete(queue);
        let newState = workInProgressHook.memoizedState;
        let update: Update<unknown> = firstRenderPhaseUpdate;
        do {
          const action = update.action;
          newState = reducer(newState, action);
          update = update.next;
        } while (update !== null);
        workInProgressHook.memoizedState = newState;
        return [newState, dispatch];
      }
    }
    return [workInProgressHook.memoizedState, dispatch];
  } else {
    let initialState;
    if (reducer === basicStateReducer) {
      initialState = typeof initialArg === 'function' ? (initialArg as unknown as () => S)() : initialArg as unknown as S;
    } else {
      initialState = init !== undefined ? init(initialArg) : initialArg as unknown as S;
    }
    workInProgressHook.memoizedState = initialState;
    const queue: UpdateQueue<A> = workInProgressHook.queue = {
      last: null,
      dispatch: null
    };
    const dispatch: Dispatch<A> = queue.dispatch = dispatchAction.bind(null, currentlyRenderingComponent, queue) as unknown;
    return [workInProgressHook.memoizedState, dispatch];
  }
}
function useMemo<T>(nextCreate: () => T, deps: Array<unknown> | void | null): T {
  currentlyRenderingComponent = resolveCurrentlyRenderingComponent();
  workInProgressHook = createWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;
  if (workInProgressHook !== null) {
    const prevState = workInProgressHook.memoizedState;
    if (prevState !== null) {
      if (nextDeps !== null) {
        const prevDeps = prevState[1];
        if (areHookInputsEqual(nextDeps, prevDeps)) {
          return prevState[0];
        }
      }
    }
  }
  const nextValue = nextCreate();
  workInProgressHook.memoizedState = [nextValue, nextDeps];
  return nextValue;
}
function useRef<T>(initialValue: T): {
  current: T;
} {
  currentlyRenderingComponent = resolveCurrentlyRenderingComponent();
  workInProgressHook = createWorkInProgressHook();
  const previousRef = workInProgressHook.memoizedState;
  if (previousRef === null) {
    const ref = {
      current: initialValue
    };
    workInProgressHook.memoizedState = ref;
    return ref;
  } else {
    return previousRef;
  }
}
function dispatchAction<A>(componentIdentity: unknown, queue: UpdateQueue<A>, action: A): void {
  if (numberOfReRenders >= RE_RENDER_LIMIT) {
    throw new Error('Too many re-renders. React limits the number of renders to prevent ' + 'an infinite loop.');
  }
  if (componentIdentity === currentlyRenderingComponent) {
    didScheduleRenderPhaseUpdate = true;
    const update: Update<A> = {
      action,
      next: null
    };
    if (renderPhaseUpdates === null) {
      renderPhaseUpdates = new Map();
    }
    const firstRenderPhaseUpdate = renderPhaseUpdates.get(queue);
    if (firstRenderPhaseUpdate === undefined) {
      renderPhaseUpdates.set(queue, update);
    } else {
      let lastRenderPhaseUpdate = firstRenderPhaseUpdate;
      while (lastRenderPhaseUpdate.next !== null) {
        lastRenderPhaseUpdate = lastRenderPhaseUpdate.next;
      }
      lastRenderPhaseUpdate.next = update;
    }
  } else {}
}
export function useCallback<T>(callback: T, deps: Array<unknown> | void | null): T {
  return useMemo(() => callback, deps);
}
function throwOnUseEffectEventCall() {
  throw new Error("A function wrapped in useEffectEvent can't be called during rendering.");
}
export function useEffectEvent<Args, Return, F extends (...args) => Return>(callback: F): F {
  return throwOnUseEffectEventCall;
}
function useSyncExternalStore<T>(subscribe: (arg0: () => void) => () => void, getSnapshot: () => T, getServerSnapshot?: () => T): T {
  if (getServerSnapshot === undefined) {
    throw new Error('Missing getServerSnapshot, which is required for ' + 'server-rendered content. Will revert to client rendering.');
  }
  return getServerSnapshot();
}
function useDeferredValue<T>(value: T, initialValue?: T): T {
  resolveCurrentlyRenderingComponent();
  return initialValue !== undefined ? initialValue : value;
}
function unsupportedStartTransition() {
  throw new Error('startTransition cannot be called during server rendering.');
}
function useTransition(): [boolean, (callback: () => void, options?: StartTransitionOptions) => void] {
  resolveCurrentlyRenderingComponent();
  return [false, unsupportedStartTransition];
}
function useHostTransitionStatus(): TransitionStatus {
  resolveCurrentlyRenderingComponent();
  return NotPendingTransition;
}
function unsupportedSetOptimisticState() {
  throw new Error('Cannot update optimistic state while rendering.');
}
function useOptimistic<S, A>(passthrough: S, reducer: ((arg0: S, arg1: A) => S) | null | undefined): [S, (arg0: A) => void] {
  resolveCurrentlyRenderingComponent();
  return [passthrough, unsupportedSetOptimisticState];
}
function createPostbackActionStateKey(permalink: string | void, componentKeyPath: KeyNode | null, hookIndex: number): string {
  if (permalink !== undefined) {
    return 'p' + permalink;
  } else {
    const keyPath: KeyNode = [componentKeyPath, null, hookIndex];
    const keyPathHash = createFastHash(JSON.stringify(keyPath));
    return 'k' + keyPathHash;
  }
}
function useActionState<S, P>(action: (arg0: Awaited<S>, arg1: P) => S, initialState: Awaited<S>, permalink?: string): [Awaited<S>, (arg0: P) => void, boolean] {
  resolveCurrentlyRenderingComponent();
  const actionStateHookIndex = actionStateCounter++;
  const request: Request = currentlyRenderingRequest as unknown;
  const formAction = action.$$FORM_ACTION;
  if (typeof formAction === 'function') {
    let nextPostbackStateKey = null;
    let state = initialState;
    const componentKeyPath = currentlyRenderingKeyPath as unknown;
    const postbackActionState = getFormState(request);
    const isSignatureEqual = action.$$IS_SIGNATURE_EQUAL;
    if (postbackActionState !== null && typeof isSignatureEqual === 'function') {
      const postbackKey = postbackActionState[1];
      const postbackReferenceId = postbackActionState[2];
      const postbackBoundArity = postbackActionState[3];
      if (isSignatureEqual.call(action, postbackReferenceId, postbackBoundArity)) {
        nextPostbackStateKey = createPostbackActionStateKey(permalink, componentKeyPath, actionStateHookIndex);
        if (postbackKey === nextPostbackStateKey) {
          actionStateMatchingIndex = actionStateHookIndex;
          state = postbackActionState[0];
        }
      }
    }
    const boundAction = action.bind(null, state);
    const dispatch = (payload: P): void => {
      boundAction(payload);
    };
    if (typeof boundAction.$$FORM_ACTION === 'function') {
      dispatch.$$FORM_ACTION = (prefix: string) => {
        const metadata: ReactCustomFormAction = boundAction.$$FORM_ACTION(prefix);
        if (permalink !== undefined) {
          permalink += '';
          metadata.action = permalink;
        }
        const formData = metadata.data;
        if (formData) {
          if (nextPostbackStateKey === null) {
            nextPostbackStateKey = createPostbackActionStateKey(permalink, componentKeyPath, actionStateHookIndex);
          }
          formData.append('$ACTION_KEY', nextPostbackStateKey);
        }
        return metadata;
      };
    }
    return [state, dispatch, false];
  } else {
    const boundAction = action.bind(null, initialState);
    const dispatch = (payload: P): void => {
      boundAction(payload);
    };
    return [initialState, dispatch, false];
  }
}
function useId(): string {
  const task: Task = currentlyRenderingTask as unknown;
  const treeId = getTreeId(task.treeContext);
  const resumableState = currentResumableState;
  if (resumableState === null) {
    throw new Error('Invalid hook call. Hooks can only be called inside of the body of a function component.');
  }
  const localId = localIdCounter++;
  return makeId(resumableState, treeId, localId);
}
function use<T>(usable: Usable<T>): T {
  if (usable !== null && typeof usable === 'object') {
    if (typeof usable.then === 'function') {
      const thenable: Thenable<T> = usable as unknown;
      return unwrapThenable(thenable);
    } else if (usable.$$typeof === REACT_RECOVERABLE_TYPE) {
      const recoverable: ReactRecoverable = usable as unknown;
      throw createRecoverableError(recoverable);
    } else if (usable.$$typeof === REACT_CONTEXT_TYPE) {
      const context: ReactContext<T> = usable as unknown;
      return readContext(context);
    }
  }
  throw new Error('An unsupported type was passed to use(): ' + String(usable));
}
export function unwrapThenable<T>(thenable: Thenable<T>): T {
  const index = thenableIndexCounter;
  thenableIndexCounter += 1;
  if (thenableState === null) {
    thenableState = createThenableState();
  }
  return trackUsedThenable(thenableState, thenable, index);
}
export function readPreviousThenableFromState<T>(): T | void {
  const index = thenableIndexCounter;
  thenableIndexCounter += 1;
  if (thenableState === null) {
    return undefined;
  }
  return readPreviousThenable(thenableState, index);
}
function useMemoCache(size: number): Array<unknown> {
  const data = new Array<unknown>(size);
  for (let i = 0; i < size; i++) {
    data[i] = REACT_MEMO_CACHE_SENTINEL;
  }
  return data;
}
function clientHookNotSupported() {
  throw new Error('Cannot use state or effect Hooks in renderToHTML because ' + 'this component will never be hydrated.');
}
export const HooksDispatcher: Dispatcher = supportsClientAPIs ? {
  readContext,
  use,
  useContext,
  useMemo,
  useReducer,
  useRef,
  useState,
  useInsertionEffect: noop,
  useLayoutEffect: noop,
  useCallback,
  useImperativeHandle: noop,
  useEffect: noop,
  useDebugValue: noop,
  useDeferredValue,
  useTransition,
  useId,
  useSyncExternalStore,
  useOptimistic,
  useActionState,
  useFormState: useActionState,
  useHostTransitionStatus,
  useMemoCache,
  useEffectEvent
} : {
  readContext,
  use,
  useCallback,
  useContext,
  useEffect: clientHookNotSupported,
  useImperativeHandle: clientHookNotSupported,
  useInsertionEffect: clientHookNotSupported,
  useLayoutEffect: clientHookNotSupported,
  useMemo,
  useReducer: clientHookNotSupported,
  useRef: clientHookNotSupported,
  useState: clientHookNotSupported,
  useDebugValue: noop,
  useDeferredValue: clientHookNotSupported,
  useTransition: clientHookNotSupported,
  useSyncExternalStore: clientHookNotSupported,
  useId,
  useHostTransitionStatus,
  useFormState: useActionState,
  useActionState,
  useOptimistic,
  useMemoCache,
  useEffectEvent
};
export let currentResumableState: null | ResumableState = null as unknown;
export function setCurrentResumableState(resumableState: null | ResumableState): void {
  currentResumableState = resumableState;
}