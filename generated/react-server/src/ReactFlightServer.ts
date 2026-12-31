import { Chunk, BinaryChunk, Destination } from './ReactServerStreamConfig';
import { TemporaryReferenceSet } from './ReactFlightServerTemporaryReferences';
import { enableTaint, enableProfilerTimer, enableComponentPerformanceTrack, enableFlightWeakThenables, enableFlightTee, enableFlightObjectReferences, enableFlightLedgers } from 'shared/ReactFeatureFlags';
import { scheduleWork, scheduleMicrotask, flushBuffered, beginWriting, writeChunk, writeChunkAndReturn, stringToChunk, typedArrayToBinaryChunk, byteLengthOfChunk, byteLengthOfBinaryChunk, completeWriting, close, closeWithError } from './ReactServerStreamConfig';
export type { Destination, Chunk } from './ReactServerStreamConfig';
import { ClientManifest, ClientReferenceMetadata, ClientReference, ClientReferenceKey, ServerReference, ServerReferenceId, Hints, HintCode, HintModel, FormatContext } from './ReactFlightServerConfig';
import { ThenableState } from './ReactFlightThenable';
import { Wakeable, Thenable, PendingThenable, FulfilledThenable, RejectedThenable, ReactDebugInfo, ReactDebugInfoEntry, ReactComponentInfo, ReactIOInfo, ReactAsyncInfo, ReactStackTrace, ReactCallSite, ReactFunctionLocation, ReactErrorInfo, ReactErrorInfoDev, ReactKey } from 'shared/ReactTypes';
import { FlightTee, FlightTeeDispatcher } from 'shared/ReactFlightTee';
import { FLIGHT_TEE_VERSION } from 'shared/ReactFlightTee';
import { ReactElement } from 'shared/ReactElementType';
import { LazyComponent } from 'react/src/ReactLazy';
import { AsyncSequence, IONode, PromiseNode, UnresolvedPromiseNode } from './ReactFlightAsyncSequence';
import { resolveClientReferenceMetadata, getServerReferenceId, getServerReferenceBoundArguments, getServerReferenceLocation, getClientReferenceKey, isClientReference, isServerReference, supportsRequestStorage, requestStorage, captureRequestContext, createHints, createRootFormatContext, getChildFormatContext, initAsyncDebugInfo, markAsyncSequenceRootTask, getCurrentAsyncSequence, getAsyncSequenceFromPromise, parseStackTrace, parseStackTracePrivate, supportsComponentStorage, componentStorage, unbadgeConsole } from './ReactFlightServerConfig';
import { resolveTemporaryReference, isOpaqueTemporaryReference } from './ReactFlightServerTemporaryReferences';
import { HooksDispatcher, switchHooksRequest, prepareToUseHooksForComponent, getThenableStateAfterSuspending, getTrackedThenablesAfterRendering } from './ReactFlightHooks';
import { DefaultAsyncDispatcher } from './flight/ReactFlightAsyncDispatcher';
import { resolveOwner, setCurrentOwner } from './flight/ReactFlightCurrentOwner';
import { getOwnerStackByComponentInfoInDev } from 'shared/ReactComponentInfoStack';
import { resetOwnerStackLimit } from 'shared/ReactOwnerStackReset';
import noop from 'shared/noop';
import { callComponentInDEV, callLazyInitInDEV, callIteratorInDEV } from './ReactFlightCallUserSpace';
import { getIteratorFn, REACT_ELEMENT_TYPE, REACT_LEGACY_ELEMENT_TYPE, REACT_FORWARD_REF_TYPE, REACT_FRAGMENT_TYPE, REACT_LAZY_TYPE, REACT_MEMO_TYPE, ASYNC_ITERATOR, REACT_OPTIMISTIC_KEY, REACT_LEDGER_TOTAL_TYPE, REACT_LEDGER_DATA_TYPE } from 'shared/ReactSymbols';
import { Ledger, LedgerCell, LedgerTotal, LedgerDataObject, LedgerTotalRecord, LedgerEntryWireForm, LedgerDelta, LedgerDeltaRow, DecodedLedgerTotal } from 'react-server/src/ReactFlightLedgers';
import { BIT_LEDGER, MASK_LEDGER, MIN_LEDGER, MAX_LEDGER, createLedgerCell, readLedgerTotal } from 'react-server/src/ReactFlightLedgers';
import { describeObjectForErrorMessage, isGetter, isSimpleObject, jsxPropsParents, jsxChildrenParents, objectName } from 'shared/ReactSerializationErrors';
import ReactSharedInternals from './ReactSharedInternalsServer';
import isArray from 'shared/isArray';
import getPrototypeOf from 'shared/getPrototypeOf';
import hasOwnProperty from 'shared/hasOwnProperty';
import binaryToComparableString from 'shared/binaryToComparableString';
import { SuspenseException, getSuspendedThenable } from './ReactFlightThenable';
import { IO_NODE, PROMISE_NODE, AWAIT_NODE, UNRESOLVED_AWAIT_NODE, UNRESOLVED_PROMISE_NODE } from './ReactFlightAsyncSequence';
const doNotLimit: WeakSet<Reference> = null as unknown;
function defaultFilterStackFrame(filename: string, functionName: string): boolean {
  return filename !== '' && !filename.startsWith('node:') && !filename.includes('node_modules');
}
function devirtualizeURL(url: string): string {
  if (url.startsWith('about://React/')) {
    const envIdx = url.indexOf('/', 'about://React/'.length);
    const suffixIdx = url.lastIndexOf('?');
    if (envIdx > -1 && suffixIdx > -1) {
      return decodeURI(url.slice(envIdx + 1, suffixIdx));
    }
  }
  return url;
}
function isPromiseCreationInternal(url: string, functionName: string): boolean {
  if (url === 'node:internal/async_hooks') {
    return true;
  }
  if (url !== '') {
    return false;
  }
  switch (functionName) {
    case 'new Promise':
    case 'Function.withResolvers':
    case 'Promise.withResolvers':
    case 'Function.reject':
    case 'Promise.reject':
    case 'Function.resolve':
    case 'Promise.resolve':
    case 'Function.all':
    case 'Promise.all':
    case 'Function.allSettled':
    case 'Promise.allSettled':
    case 'Function.race':
    case 'Promise.race':
    case 'Function.try':
    case 'Promise.try':
      return true;
    default:
      return false;
  }
}
function stripLeadingPromiseCreationFrames(stack: ReactStackTrace): ReactStackTrace {
  for (let i = 0; i < stack.length; i++) {
    const callsite = stack[i];
    const functionName = callsite[0];
    const url = callsite[1];
    if (!isPromiseCreationInternal(url, functionName)) {
      if (i > 0) {
        return stack.slice(i);
      } else {
        return stack;
      }
    }
  }
  return [];
}
function findCalledFunctionNameFromStackTrace(request: Request, stack: ReactStackTrace): string {
  let bestMatch = '';
  const filterStackFrame = request.filterStackFrame;
  for (let i = 0; i < stack.length; i++) {
    const callsite = stack[i];
    const functionName = callsite[0];
    const url = devirtualizeURL(callsite[1]);
    const lineNumber = callsite[2];
    const columnNumber = callsite[3];
    if (filterStackFrame(url, functionName, lineNumber, columnNumber) && url !== '') {
      if (bestMatch === '') {
        return functionName;
      }
      return bestMatch;
    } else {
      bestMatch = functionName;
    }
  }
  return '';
}
function filterStackTrace(request: Request, stack: ReactStackTrace): ReactStackTrace {
  const filterStackFrame = request.filterStackFrame;
  const filteredStack: ReactStackTrace = [];
  for (let i = 0; i < stack.length; i++) {
    const callsite = stack[i];
    const functionName = callsite[0];
    const url = devirtualizeURL(callsite[1]);
    const lineNumber = callsite[2];
    const columnNumber = callsite[3];
    if (filterStackFrame(url, functionName, lineNumber, columnNumber)) {
      const clone: ReactCallSite = callsite.slice(0) as unknown;
      clone[1] = url;
      filteredStack.push(clone);
    }
  }
  return filteredStack;
}
function hasUnfilteredFrame(request: Request, stack: ReactStackTrace): boolean {
  const filterStackFrame = request.filterStackFrame;
  for (let i = 0; i < stack.length; i++) {
    const callsite = stack[i];
    const functionName = callsite[0];
    const url = devirtualizeURL(callsite[1]);
    const lineNumber = callsite[2];
    const columnNumber = callsite[3];
    const isAsync = callsite[6];
    if (!isAsync && filterStackFrame(url, functionName, lineNumber, columnNumber) && url !== '') {
      return true;
    }
  }
  return false;
}
function isPromiseAwaitInternal(url: string, functionName: string): boolean {
  if (url === 'node:internal/async_hooks') {
    return true;
  }
  if (url !== '') {
    return false;
  }
  switch (functionName) {
    case 'Promise.then':
    case 'Promise.catch':
    case 'Promise.finally':
    case 'Function.reject':
    case 'Promise.reject':
    case 'Function.resolve':
    case 'Promise.resolve':
    case 'Function.all':
    case 'Promise.all':
    case 'Function.allSettled':
    case 'Promise.allSettled':
    case 'Function.any':
    case 'Promise.any':
    case 'Function.race':
    case 'Promise.race':
    case 'Function.try':
    case 'Promise.try':
    case 'Function.withResolvers':
    case 'Promise.withResolvers':
      return true;
    default:
      return false;
  }
}
export function isAwaitInUserspace(request: Request, stack: ReactStackTrace): boolean {
  let firstFrame = 0;
  while (stack.length > firstFrame && isPromiseAwaitInternal(stack[firstFrame][1], stack[firstFrame][0])) {
    firstFrame++;
  }
  if (stack.length > firstFrame) {
    const filterStackFrame = request.filterStackFrame;
    const callsite = stack[firstFrame];
    const functionName = callsite[0];
    const url = devirtualizeURL(callsite[1]);
    const lineNumber = callsite[2];
    const columnNumber = callsite[3];
    return filterStackFrame(url, functionName, lineNumber, columnNumber) && url !== '';
  }
  return false;
}
initAsyncDebugInfo();
let requestEmittingConsoleToTee: null | Request = null;
function patchConsole(consoleInst: typeof console, methodName: string) {
  const descriptor = Object.getOwnPropertyDescriptor(consoleInst, methodName);
  if (descriptor && (descriptor.configurable || descriptor.writable) && typeof descriptor.value === 'function') {
    const originalMethod = descriptor.value;
    const originalName = Object.getOwnPropertyDescriptor(originalMethod, 'name');
    const wrapperMethod = function () {
      const request = resolveRequest();
      if (methodName === 'assert' && arguments[0]) {} else if (enableFlightTee && request !== null && request === requestEmittingConsoleToTee) {} else if (request !== null && hasPendingTask(request)) {
        const stack = filterStackTrace(request, parseStackTracePrivate(new Error('react-stack-top-frame'), 1) || []);
        request.pendingDebugChunks++;
        const owner: null | ReactComponentInfo = resolveOwner();
        const args = Array.from(arguments);
        let env = unbadgeConsole(methodName, args);
        if (env === null) {
          env = (0, request.environmentName)();
        }
        emitConsoleChunk(request, methodName, owner, env, stack, args);
      }
      return originalMethod.apply(this, arguments);
    };
    if (originalName) {
      Object.defineProperty(wrapperMethod, 'name', originalName);
    }
    Object.defineProperty(consoleInst, methodName, {
      value: wrapperMethod
    });
  }
}
function getCurrentStackInDEV(): string {
  return '';
}
const ObjectPrototype = Object.prototype;
const stringify = JSON.stringify;
type ReactJSONValue = string | boolean | number | null | ReactClientValue[] | ReactClientObject;
export type ReactClientValue = React$Element<unknown> | LazyComponent<ReactClientValue, unknown> | ClientReference<unknown> | ServerReference<unknown> | React$Element<string> | React$Element<ClientReference<unknown> & unknown> | ReactComponentInfo | ReactErrorInfo | string | boolean | number | symbol | null | void | bigint | ReadableStream | $AsyncIterable<ReactClientValue, ReactClientValue, void> | $AsyncIterator<ReactClientValue, ReactClientValue, void> | ReactClientValue[] | Iterator<ReactClientValue> | Array<ReactClientValue> | Map<ReactClientValue, ReactClientValue> | Set<ReactClientValue> | FormData | $ArrayBufferView | ArrayBuffer | Date | ReactClientObject | Promise<ReactClientValue>;
type ReactClientObject = {
  [key: string]: ReactClientValue;
};
const PENDING = 0;
const COMPLETED = 1;
const ABORTED = 3;
const ERRORED = 4;
const RENDERING = 5;
type Task = {
  id: number;
  status: 0 | 1 | 3 | 4 | 5;
  model: ReactClientValue;
  ping: () => void;
  keyPath: ReactKey;
  implicitSlot: boolean;
  formatContext: FormatContext;
  thenableState: ThenableState | null;
  unit: null | Unit;
  timed: boolean;
  time: number;
  environmentName: string;
  debugOwner: null | ReactComponentInfo;
  debugStack: null | Error;
  debugTask: null | ConsoleTask;
};
type Unit = {
  request: Request;
  id: number;
  creator: null | Unit;
  totals: null | Array<number>;
  declared: boolean;
  dirtyDeltas: null | Map<Ledger<never>, LedgerCell>;
  dirtyReferences: null | number | Set<number>;
};
type ForwardedTotal = {
  source: LedgerTotalRecord;
  carrier: Unit;
  emitted: LedgerCell;
  emittedEntries: number;
};
type RequestLedgers = {
  dirtyUnits: Array<Unit>;
  declarations: null | Map<Ledger<never> | LedgerTotal, number>;
  forwardedTotals: null | Array<ForwardedTotal>;
};
interface Reference {}
type WrittenObjectEntry = {
  id: number;
  reference: string;
};
type ReactClientReference = Reference & ReactClientValue;
type DeferredDebugStore = {
  retained: Map<number, ReactClientReference | string>;
  existing: Map<ReactClientReference | string, number>;
};
const __PROTO__ = '__proto__';
const OPENING = 10;
const OPEN = 11;
const ABORTING = 12;
const CLOSING = 13;
const CLOSED = 14;
const RENDER = 20;
const PRERENDER = 21;
const NEXT_TWO_CHUNKS_ARE_ATOMIC: symbol = Symbol();
export type Request = {
  status: 10 | 11 | 12 | 13 | 14;
  type: 20 | 21;
  flushScheduled: boolean;
  fatalError: unknown;
  destination: null | Destination;
  bundlerConfig: ClientManifest;
  cache: Map<unknown, unknown>;
  cacheController: AbortController;
  nextChunkId: number;
  pendingChunks: number;
  hints: Hints;
  abortableTasks: Set<Task>;
  pingedTasks: Array<Task>;
  completedImportChunks: Array<Chunk>;
  completedHintChunks: Array<Chunk>;
  completedLedgerChunks: Array<Chunk>;
  completedRegularChunks: Array<Chunk | BinaryChunk | typeof NEXT_TWO_CHUNKS_ARE_ATOMIC>;
  completedErrorChunks: Array<Chunk>;
  completedRegularChunkPairs: number;
  writtenSymbols: Map<symbol, number>;
  writtenClientReferences: Map<ClientReferenceKey, number>;
  writtenServerReferences: Map<ServerReference<unknown>, number>;
  writtenObjects: WeakMap<Reference, WrittenObjectEntry>;
  writtenImportStrings: Map<string, string>;
  writtenImportStringsSize: number;
  temporaryReferences: void | TemporaryReferenceSet;
  identifierPrefix: string;
  identifierCount: number;
  taintCleanupQueue: Array<string | bigint>;
  ledgers: null | RequestLedgers;
  rootUnit: null | Unit;
  onError: (error: unknown) => string | null | undefined;
  onAllReady: () => void;
  onFatalError: (arg0: unknown) => void;
  requestContext: null | RequestContext;
  tee: null | FlightTee;
  teeDispatcher: null | FlightTeeDispatcher;
  timeOrigin: number;
  abortTime: number;
  pendingDebugChunks: number;
  completedDebugChunks: Array<Chunk | BinaryChunk | typeof NEXT_TWO_CHUNKS_ARE_ATOMIC>;
  completedDebugChunkPairs: number;
  debugDestination: null | Destination;
  environmentName: () => string;
  filterStackFrame: (url: string, functionName: string, lineNumber: number, columnNumber: number) => boolean;
  didWarnForKey: null | WeakSet<ReactComponentInfo>;
  writtenDebugObjects: WeakMap<Reference, string>;
  deferredDebugObjects: null | DeferredDebugStore;
};
const {
  TaintRegistryObjects,
  TaintRegistryValues,
  TaintRegistryByteLengths,
  TaintRegistryPendingRequests
} = ReactSharedInternals;
function throwTaintViolation(message: string) {
  throw new Error(message);
}
function throwIfTaintedObject(value: unknown) {
  const tainted = TaintRegistryObjects.get(value);
  if (tainted !== undefined) {
    throwTaintViolation(tainted);
  }
}
function throwIfTaintedValue(value: string | bigint) {
  const tainted = TaintRegistryValues.get(value);
  if (tainted !== undefined) {
    throwTaintViolation(tainted.message);
  }
}
function cleanupTaintQueue(request: Request): void {
  const cleanupQueue = request.taintCleanupQueue;
  TaintRegistryPendingRequests.delete(cleanupQueue);
  for (let i = 0; i < cleanupQueue.length; i++) {
    const entryValue = cleanupQueue[i];
    const entry = TaintRegistryValues.get(entryValue);
    if (entry !== undefined) {
      if (entry.count === 1) {
        TaintRegistryValues.delete(entryValue);
      } else {
        entry.count--;
      }
    }
  }
  cleanupQueue.length = 0;
}
export type RequestContext = <R>(callback: (request: Request) => R, request: Request) => R;
function defaultErrorHandler(error: unknown) {
  console['error'](error);
}
function RequestInstance(type: 20 | 21, model: ReactClientValue, bundlerConfig: ClientManifest, onError: void | ((error: unknown) => string | null | undefined), onAllReady: () => void, onFatalError: (error: unknown) => void, identifierPrefix?: string, temporaryReferences: void | TemporaryReferenceSet, debugStartTime: void | number, environmentName: void | string | (() => string), filterStackFrame: void | ((url: string, functionName: string) => boolean), keepDebugAlive: boolean) {
  if (ReactSharedInternals.A !== null && ReactSharedInternals.A !== DefaultAsyncDispatcher) {
    throw new Error('Currently React only supports one RSC renderer at a time.');
  }
  ReactSharedInternals.A = DefaultAsyncDispatcher;
  const abortSet: Set<Task> = new Set();
  const pingedTasks: Array<Task> = [];
  const cleanupQueue: Array<string | bigint> = [];
  if (enableTaint) {
    TaintRegistryPendingRequests.add(cleanupQueue);
  }
  const hints = createHints();
  this.type = type;
  this.status = OPENING;
  this.flushScheduled = false;
  this.fatalError = null;
  this.destination = null;
  this.bundlerConfig = bundlerConfig;
  this.cache = new Map();
  this.cacheController = new AbortController();
  this.nextChunkId = 0;
  this.pendingChunks = 0;
  this.hints = hints;
  this.abortableTasks = abortSet;
  this.pingedTasks = pingedTasks;
  this.completedImportChunks = [] as Array<Chunk>;
  this.completedHintChunks = [] as Array<Chunk>;
  if (enableFlightLedgers) {
    this.completedLedgerChunks = [] as Array<Chunk>;
  }
  this.completedRegularChunks = [] as Array<Chunk | BinaryChunk | typeof NEXT_TWO_CHUNKS_ARE_ATOMIC>;
  this.completedErrorChunks = [] as Array<Chunk>;
  this.completedRegularChunkPairs = 0;
  this.writtenSymbols = new Map();
  this.writtenClientReferences = new Map();
  this.writtenServerReferences = new Map();
  this.writtenObjects = new WeakMap();
  this.writtenImportStrings = new Map();
  this.writtenImportStringsSize = 0;
  this.temporaryReferences = temporaryReferences;
  this.identifierPrefix = identifierPrefix || '';
  this.identifierCount = 1;
  this.taintCleanupQueue = cleanupQueue;
  this.ledgers = null;
  this.rootUnit = null;
  this.onError = onError === undefined ? defaultErrorHandler : onError;
  this.onAllReady = onAllReady;
  this.onFatalError = onFatalError;
  this.requestContext = null;
  this.tee = null;
  this.teeDispatcher = null;
  let timeOrigin: number;
  if (enableProfilerTimer) {
    if (typeof debugStartTime === 'number') {
      timeOrigin = this.timeOrigin = debugStartTime - performance.timeOrigin;
    } else {
      timeOrigin = this.timeOrigin = performance.now();
    }
    emitTimeOriginChunk(this, timeOrigin + performance.timeOrigin);
    this.abortTime = -0.0;
  } else {
    timeOrigin = 0;
  }
  const rootTask = createTask(this, model, null, false, createRootFormatContext(), abortSet, timeOrigin, null, null, null);
  pingedTasks.push(rootTask);
}
export function attachTee(request: Request, tee: FlightTee): void {
  if (!enableFlightTee) {
    return;
  }
  if (tee._version !== FLIGHT_TEE_VERSION) {
    throw new Error('The tee was created by a different version of React than the one ' + 'rendering. The Flight Client and Server must be the same version.');
  }
  const teeDispatcher = tee._dispatcher;
  if (!teeDispatcher.c(tee)) {
    throw new Error('The tee is already being written to by another render. A tee can ' + 'only be passed to one render.');
  }
  request.tee = tee;
  request.teeDispatcher = teeDispatcher;
}
function teeWireRow(request: Request, row: string): void {
  if (!enableFlightTee) {
    return;
  }
  const tee = request.tee;
  const teeDispatcher = request.teeDispatcher;
  if (tee !== null && teeDispatcher !== null) {
    teeDispatcher.w(tee, row);
  }
}
function closeTeeIfComplete(request: Request): void {
  if (!enableFlightTee) {
    return;
  }
  const tee = request.tee;
  const teeDispatcher = request.teeDispatcher;
  if (tee === null || teeDispatcher === null) {
    return;
  }
  const queued = request.completedImportChunks.length + request.completedRegularChunks.length - request.completedRegularChunkPairs + request.completedErrorChunks.length;
  if (request.pendingChunks !== queued) {
    return;
  }
  request.tee = null;
  request.teeDispatcher = null;
  teeDispatcher.C(tee);
}
export function createRequest(model: ReactClientValue, bundlerConfig: ClientManifest, onError: void | ((error: unknown) => string | null | undefined), identifierPrefix: void | string, temporaryReferences: void | TemporaryReferenceSet, debugStartTime: void | number, environmentName: void | string | (() => string), filterStackFrame: void | ((url: string, functionName: string) => boolean), keepDebugAlive: boolean): Request {
  return new RequestInstance(RENDER, model, bundlerConfig, onError, noop, noop, identifierPrefix, temporaryReferences, debugStartTime, environmentName, filterStackFrame, keepDebugAlive);
}
export function createPrerenderRequest(model: ReactClientValue, bundlerConfig: ClientManifest, onAllReady: () => void, onFatalError: () => void, onError: void | ((error: unknown) => string | null | undefined), identifierPrefix: void | string, temporaryReferences: void | TemporaryReferenceSet, debugStartTime: void | number, environmentName: void | string | (() => string), filterStackFrame: void | ((url: string, functionName: string) => boolean), keepDebugAlive: boolean): Request {
  return new RequestInstance(PRERENDER, model, bundlerConfig, onError, onAllReady, onFatalError, identifierPrefix, temporaryReferences, debugStartTime, environmentName, filterStackFrame, keepDebugAlive);
}
let currentRequest: null | Request = null;
function hasPendingTask(request: Request): boolean {
  return request.abortableTasks.size > 0;
}
export function resolveRequest(): null | Request {
  if (currentRequest) return currentRequest;
  if (supportsRequestStorage) {
    if (enableFlightLedgers) {
      const store = unitStorage.getStore();
      if (store !== undefined) {
        return store.request;
      }
    } else {
      const store = requestStorage.getStore();
      if (store) return store;
    }
  }
  return null;
}
function runWithRequest<A, R>(request: Request, callback: (arg0: Request, arg1: A) => R, argument: A): R {
  const previousDispatcher = ReactSharedInternals.H;
  const previousRequest = currentRequest;
  const previousHooksRequest = switchHooksRequest(request);
  ReactSharedInternals.H = HooksDispatcher;
  currentRequest = request;
  try {
    return callback(request, argument);
  } finally {
    ReactSharedInternals.H = previousDispatcher;
    currentRequest = previousRequest;
    switchHooksRequest(previousHooksRequest);
  }
}
const unitStorage: AsyncLocalStorage<Unit | void> = requestStorage as unknown;
const captureUnitContext: (unit: Unit) => RequestContext = captureRequestContext as unknown;
let currentUnit: null | Unit = null;
function resolveRunningUnit(): null | Unit {
  if (currentUnit !== null) {
    return currentUnit;
  }
  if (supportsRequestStorage) {
    const store = unitStorage.getStore();
    if (store !== undefined) {
      return store;
    }
  }
  return null;
}
function currentUnitForRequest(request: Request): null | Unit {
  const unit = resolveRunningUnit();
  if (unit !== null && unit.request === request) {
    return unit;
  }
  return request.rootUnit;
}
function ensureRequestLedgers(request: Request): RequestLedgers {
  const ledgers = request.ledgers;
  if (ledgers !== null) {
    return ledgers;
  }
  return request.ledgers = createRequestLedgers();
}
function accumulateLedgerEntry(cell: LedgerCell, entry: unknown): boolean {
  switch (cell.kind) {
    case BIT_LEDGER:
      {
        if (cell.state) {
          return false;
        }
        cell.state = true;
        return true;
      }
    case MASK_LEDGER:
      {
        if (typeof entry !== 'number') {
          return false;
        }
        const state = cell.state;
        const next = (state | entry) >>> 0;
        if (next === state) {
          return false;
        }
        cell.state = next;
        return true;
      }
    case MIN_LEDGER:
      {
        if (typeof entry !== 'number') {
          return false;
        }
        const state = cell.state;
        if (state !== null && state <= entry) {
          return false;
        }
        cell.state = entry;
        return true;
      }
    case MAX_LEDGER:
      {
        if (typeof entry !== 'number') {
          return false;
        }
        const state = cell.state;
        if (state !== null && state >= entry) {
          return false;
        }
        cell.state = entry;
        return true;
      }
    default:
      {
        const state = cell.state;
        if (state.has(entry)) {
          return false;
        }
        state.add(entry);
        return true;
      }
  }
}
function createUnit(request: Request, creator: null | Unit, id: number): Unit {
  return {
    request,
    id,
    creator,
    totals: null,
    declared: false,
    dirtyDeltas: null,
    dirtyReferences: null
  };
}
function recordUnitReference(unit: null | Unit, row: number): void {
  if (unit === null) {
    return;
  }
  if (row === unit.id) {
    return;
  }
  const ledgers = ensureRequestLedgers(unit.request);
  const pending = unit.dirtyReferences;
  if (pending === null) {
    if (unit.dirtyDeltas === null) {
      ledgers.dirtyUnits.push(unit);
    }
    unit.dirtyReferences = row;
  } else if (typeof pending === 'number') {
    if (pending === row) {
      return;
    }
    const references: Set<number> = new Set();
    references.add(pending);
    references.add(row);
    unit.dirtyReferences = references;
  } else {
    if (pending.has(row)) {
      return;
    }
    pending.add(row);
  }
}
function writeLedgerEntry(unit: Unit, type: Ledger<never>, entry: unknown): void {
  const ledgers = ensureRequestLedgers(unit.request);
  let dirty = unit.dirtyDeltas;
  let cell = dirty === null ? undefined : dirty.get(type);
  if (cell === undefined) {
    cell = createLedgerCell(type);
    if (!accumulateLedgerEntry(cell, entry)) {
      return;
    }
    if (dirty === null) {
      if (unit.dirtyReferences === null) {
        ledgers.dirtyUnits.push(unit);
      }
      unit.dirtyDeltas = dirty = new Map();
    }
    dirty.set(type, cell);
    return;
  }
  accumulateLedgerEntry(cell, entry);
}
export function addToLedger(type: Ledger<never>, entry: unknown): void {
  const unit = resolveRunningUnit();
  if (unit === null || !hasPendingTask(unit.request)) {
    return;
  }
  if (enableTaint && (typeof entry === 'string' || typeof entry === 'bigint')) {
    throwIfTaintedValue(entry);
  }
  writeLedgerEntry(unit, type, entry);
}
function createRequestLedgers(): RequestLedgers {
  return {
    dirtyUnits: [],
    declarations: null,
    forwardedTotals: null
  };
}
function outlineLedgerData(request: Request, task: Task, data: LedgerDataObject<ReactClientValue>): ReactJSONValue {
  const ledgers = ensureRequestLedgers(request);
  const totals = [];
  for (let i = 0; i < data.totals.length; i++) {
    totals.push(ensureLedgerTotalDeclared(request, ledgers, data.totals[i]));
  }
  const input = data.input;
  if (input !== null && typeof input === 'object' && task.keyPath === null && !task.implicitSlot) {
    const existingEntry = request.writtenObjects.get(input);
    if (existingEntry !== undefined) {
      const reuseUnit = createUnit(request, currentUnitForRequest(request), request.nextChunkId++);
      reuseUnit.totals = totals;
      recordUnitReference(reuseUnit, existingEntry.id);
      return existingEntry.reference;
    }
  }
  const newTask = createTask(request, input, task.keyPath, task.implicitSlot, task.formatContext, request.abortableTasks, enableProfilerTimer ? task.time : 0, null, null, null);
  const unit = newTask.unit;
  if (unit !== null) {
    unit.totals = totals;
  }
  retryTask(request, newTask);
  if (newTask.status === COMPLETED) {
    return serializeByValueID(newTask.id);
  }
  const wasReactNode = typeof input === 'object' && input !== null && ((input as unknown).$$typeof === REACT_ELEMENT_TYPE || (input as unknown).$$typeof === REACT_LAZY_TYPE);
  if (wasReactNode) {
    return serializeLazyID(newTask.id);
  }
  return serializeByValueID(newTask.id);
}
function readEntryUnit(u: unknown): Unit {
  return u as unknown;
}
export function recordCacheHit(unit: unknown): void {
  const entryUnit = readEntryUnit(unit);
  const running = resolveRunningUnit();
  if (running === null) {
    return;
  }
  if (running.request !== entryUnit.request) {
    return;
  }
  recordUnitReference(running, entryUnit.id);
}
export function runWithCacheUnit<T>(cacheEntry: {
  u: unknown;
}, fn: (...args) => T, args: unknown[]): T {
  const outer = resolveRunningUnit();
  if (outer === null) {
    return applyCachedFunction(fn, args);
  }
  const request = outer.request;
  let entryUnit: Unit;
  if (cacheEntry.u === null) {
    cacheEntry.u = entryUnit = createUnit(request, outer, request.nextChunkId++);
  } else {
    entryUnit = readEntryUnit(cacheEntry.u);
    recordUnitReference(outer, entryUnit.id);
  }
  const prevUnit = currentUnit;
  currentUnit = entryUnit;
  try {
    return unitStorage.run(entryUnit, applyCachedFunction, fn, args);
  } finally {
    currentUnit = prevUnit;
  }
}
function applyCachedFunction<T>(fn: (...args) => T, args: unknown[]): T {
  return fn.apply(null, args);
}
function isTypedArray(value: unknown): boolean {
  if (value instanceof ArrayBuffer) {
    return true;
  }
  if (value instanceof Int8Array) {
    return true;
  }
  if (value instanceof Uint8Array) {
    return true;
  }
  if (value instanceof Uint8ClampedArray) {
    return true;
  }
  if (value instanceof Int16Array) {
    return true;
  }
  if (value instanceof Uint16Array) {
    return true;
  }
  if (value instanceof Int32Array) {
    return true;
  }
  if (value instanceof Uint32Array) {
    return true;
  }
  if (value instanceof Float32Array) {
    return true;
  }
  if (value instanceof Float64Array) {
    return true;
  }
  if (value instanceof BigInt64Array) {
    return true;
  }
  if (value instanceof BigUint64Array) {
    return true;
  }
  if (value instanceof DataView) {
    return true;
  }
  return false;
}
function serializeDebugThenable(request: Request, counter: {
  objectLimit: number;
}, thenable: Thenable<unknown>): string {
  request.pendingDebugChunks++;
  const id = request.nextChunkId++;
  const ref = serializePromiseID(id);
  request.writtenDebugObjects.set(thenable, ref);
  switch (thenable.status) {
    case 'fulfilled':
      {
        emitOutlinedDebugModelChunk(request, id, counter, thenable.value);
        return ref;
      }
    case 'rejected':
      {
        const x = thenable.reason;
        const digest = '';
        emitErrorChunk(request, id, digest, x, true, null);
        return ref;
      }
  }
  if (request.status === ABORTING) {
    emitDebugHaltChunk(request, id);
    return ref;
  }
  const deferredDebugObjects = request.deferredDebugObjects;
  if (deferredDebugObjects !== null) {
    deferredDebugObjects.retained.set(id, thenable as unknown);
    const deferredRef = '$Y@' + id.toString(16);
    request.writtenDebugObjects.set(thenable, deferredRef);
    return deferredRef;
  }
  let cancelled = false;
  thenable.then(value => {
    if (cancelled) {
      return;
    }
    cancelled = true;
    if (request.status === ABORTING) {
      emitDebugHaltChunk(request, id);
      completeWork(request);
      enqueueFlush(request);
      return;
    }
    if (isArray(value) && value.length > 200 || isTypedArray(value) && value.byteLength > 1000) {
      emitDebugHaltChunk(request, id);
      completeWork(request);
      enqueueFlush(request);
      return;
    }
    emitOutlinedDebugModelChunk(request, id, counter, value);
    completeWork(request);
    enqueueFlush(request);
  }, reason => {
    if (cancelled) {
      return;
    }
    cancelled = true;
    if (request.status === ABORTING) {
      emitDebugHaltChunk(request, id);
      completeWork(request);
      enqueueFlush(request);
      return;
    }
    const digest = '';
    emitErrorChunk(request, id, digest, reason, true, null);
    completeWork(request);
    enqueueFlush(request);
  });
  Promise.resolve().then(() => {
    if (cancelled) {
      return;
    }
    cancelled = true;
    emitDebugHaltChunk(request, id);
    completeWork(request);
    enqueueFlush(request);
    request = null as unknown;
    counter = null as unknown;
  });
  return ref;
}
function emitRequestedDebugThenable(request: Request, id: number, counter: {
  objectLimit: number;
}, thenable: Thenable<unknown>): void {
  thenable.then(value => {
    if (request.status === ABORTING) {
      emitDebugHaltChunk(request, id);
      completeWork(request);
      enqueueFlush(request);
      return;
    }
    emitOutlinedDebugModelChunk(request, id, counter, value);
    completeWork(request);
    enqueueFlush(request);
  }, reason => {
    if (request.status === ABORTING) {
      emitDebugHaltChunk(request, id);
      completeWork(request);
      enqueueFlush(request);
      return;
    }
    const digest = '';
    emitErrorChunk(request, id, digest, reason, true, null);
    completeWork(request);
    enqueueFlush(request);
  });
}
function createThenableTask(request: Request, task: Task, thenable: Thenable<unknown>): Task {
  return createTask(request, thenable as unknown, task.keyPath, task.implicitSlot, task.formatContext, request.abortableTasks, enableProfilerTimer ? task.time : 0, null, null, null);
}
function serializeThenable(request: Request, task: Task, thenable: Thenable<unknown>): number {
  switch (thenable.status) {
    case 'fulfilled':
      {
        const newTask = createThenableTask(request, task, thenable);
        forwardDebugInfoFromThenable(request, newTask, thenable, null, null);
        newTask.model = thenable.value;
        pingTask(request, newTask);
        return newTask.id;
      }
    case 'rejected':
      {
        const newTask = createThenableTask(request, task, thenable);
        forwardDebugInfoFromThenable(request, newTask, thenable, null, null);
        const x = thenable.reason;
        erroredTask(request, newTask, x);
        return newTask.id;
      }
    case 'pending_weak':
      {
        if (enableFlightWeakThenables) {
          const id = request.nextChunkId++;
          const keyPath = task.keyPath;
          const implicitSlot = task.implicitSlot;
          const formatContext = task.formatContext;
          const lastTimestamp = enableProfilerTimer ? task.time : 0;
          const debugOwner = null;
          const debugStack = null;
          const debugTask = null;
          const creatorUnit = resolveCreatorUnit(request);
          let settled = false;
          thenable.then((value: unknown) => {
            if (settled || request.status > OPEN || !hasPendingTask(request)) {
              return;
            }
            settled = true;
            const newTask = createTaskWithID(request, id, value, keyPath, implicitSlot, formatContext, request.abortableTasks, lastTimestamp, debugOwner, debugStack, debugTask, creatorUnit);
            forwardDebugInfoFromCurrentContext(request, newTask, thenable);
            pingTask(request, newTask);
          }, (reason: unknown) => {
            if (settled || request.status > OPEN || !hasPendingTask(request)) {
              return;
            }
            settled = true;
            const newTask = createTaskWithID(request, id, thenable as unknown, keyPath, implicitSlot, formatContext, request.abortableTasks, lastTimestamp, debugOwner, debugStack, debugTask, creatorUnit);
            if (enableProfilerTimer) {
              newTask.timed = true;
            }
            erroredTask(request, newTask, reason);
            completeWork(request);
            enqueueFlush(request);
          });
          return id;
        }
      }
    default:
      {
        const newTask = createThenableTask(request, task, thenable);
        if (request.status === ABORTING) {
          request.abortableTasks.delete(newTask);
          if (request.type === PRERENDER) {
            haltTask(newTask, request);
            finishHaltedTask(newTask, request);
          } else {
            const errorId: number = request.fatalError as unknown;
            abortTask(newTask, request, errorId);
            finishAbortedTask(newTask, request, errorId);
          }
          return newTask.id;
        }
        if (typeof thenable.status !== 'string') {
          const pendingThenable: PendingThenable<unknown> = thenable as unknown;
          pendingThenable.status = 'pending';
          pendingThenable.then(fulfilledValue => {
            if (thenable.status === 'pending') {
              const fulfilledThenable: FulfilledThenable<unknown> = thenable as unknown;
              fulfilledThenable.status = 'fulfilled';
              fulfilledThenable.value = fulfilledValue;
            }
          }, (error: unknown) => {
            if (thenable.status === 'pending') {
              const rejectedThenable: RejectedThenable<unknown> = thenable as unknown;
              rejectedThenable.status = 'rejected';
              rejectedThenable.reason = error;
            }
          });
        }
        thenable.then(value => {
          forwardDebugInfoFromCurrentContext(request, newTask, thenable);
          newTask.model = value;
          pingTask(request, newTask);
        }, reason => {
          if (newTask.status === PENDING) {
            if (enableProfilerTimer) {
              newTask.timed = true;
            }
            erroredTask(request, newTask, reason);
            completeWork(request);
            enqueueFlush(request);
          }
        });
        return newTask.id;
      }
  }
}
function serializeReadableStream(request: Request, task: Task, stream: ReadableStream): string {
  let supportsBYOB: void | boolean = stream.supportsBYOB;
  if (supportsBYOB === undefined) {
    try {
      stream.getReader({
        mode: 'byob'
      }).releaseLock();
      supportsBYOB = true;
    } catch (x) {
      supportsBYOB = false;
    }
  }
  const isByteStream: boolean = supportsBYOB;
  const reader = stream.getReader();
  const streamTask = createTask(request, task.model, task.keyPath, task.implicitSlot, task.formatContext, request.abortableTasks, enableProfilerTimer ? task.time : 0, null, null, null);
  request.pendingChunks++;
  const startStreamRow = streamTask.id.toString(16) + ':' + (isByteStream ? 'r' : 'R') + '\n';
  queueRegularRow(request, startStreamRow);
  function progress(entry: {
    done: boolean;
    value: ReactClientValue;
  }) {
    if (streamTask.status !== PENDING) {
      return;
    }
    if (entry.done) {
      streamTask.status = COMPLETED;
      const endStreamRow = streamTask.id.toString(16) + ':C\n';
      queueRegularRow(request, endStreamRow);
      request.abortableTasks.delete(streamTask);
      request.cacheController.signal.removeEventListener('abort', abortStream);
      completeWork(request);
      enqueueFlush(request);
      callOnAllReadyIfReady(request);
    } else {
      try {
        request.pendingChunks++;
        streamTask.model = entry.value;
        if (isByteStream) {
          const chunk: Uint8Array = streamTask.model as unknown;
          emitTypedArrayChunk(request, streamTask.id, 'b', chunk, false);
        } else {
          tryStreamTask(request, streamTask);
        }
        completeWork(request);
        enqueueFlush(request);
        reader.read().then(progress, error);
      } catch (x) {
        error(x);
      }
    }
  }
  function error(reason: unknown) {
    if (streamTask.status !== PENDING) {
      return;
    }
    request.cacheController.signal.removeEventListener('abort', abortStream);
    erroredTask(request, streamTask, reason);
    completeWork(request);
    enqueueFlush(request);
    reader.cancel(reason).then(error, error);
  }
  function abortStream() {
    if (streamTask.status !== PENDING) {
      return;
    }
    const signal = request.cacheController.signal;
    signal.removeEventListener('abort', abortStream);
    const reason = signal.reason;
    if (request.type === PRERENDER) {
      request.abortableTasks.delete(streamTask);
      haltTask(streamTask, request);
      finishHaltedTask(streamTask, request);
    } else {
      erroredTask(request, streamTask, reason);
      completeWork(request);
      enqueueFlush(request);
    }
    reader.cancel(reason).then(error, error);
  }
  if (request.cacheController.signal.aborted) {
    abortStream();
  } else {
    request.cacheController.signal.addEventListener('abort', abortStream);
    reader.read().then(progress, error);
  }
  return serializeByValueID(streamTask.id);
}
function serializeAsyncIterable(request: Request, task: Task, iterable: $AsyncIterable<ReactClientValue, ReactClientValue, void>, iterator: $AsyncIterator<ReactClientValue, ReactClientValue, void>): string {
  const isIterator = iterable === iterator;
  const streamTask = createTask(request, task.model, task.keyPath, task.implicitSlot, task.formatContext, request.abortableTasks, enableProfilerTimer ? task.time : 0, null, null, null);
  request.pendingChunks++;
  const startStreamRow = streamTask.id.toString(16) + ':' + (isIterator ? 'x' : 'X') + '\n';
  queueRegularRow(request, startStreamRow);
  function progress(entry: {
    done: false;
    value: ReactClientValue;
  } | {
    done: true;
    value: ReactClientValue;
  }) {
    if (streamTask.status !== PENDING) {
      return;
    }
    if (entry.done) {
      streamTask.status = COMPLETED;
      let endStreamRow;
      if (entry.value === undefined) {
        endStreamRow = streamTask.id.toString(16) + ':C\n';
      } else {
        try {
          const chunkId = outlineModel(request, entry.value);
          endStreamRow = streamTask.id.toString(16) + ':C' + stringify(serializeByValueID(chunkId)) + '\n';
        } catch (x) {
          error(x);
          return;
        }
      }
      queueRegularRow(request, endStreamRow);
      request.abortableTasks.delete(streamTask);
      request.cacheController.signal.removeEventListener('abort', abortIterable);
      completeWork(request);
      enqueueFlush(request);
      callOnAllReadyIfReady(request);
    } else {
      try {
        streamTask.model = entry.value;
        request.pendingChunks++;
        tryStreamTask(request, streamTask);
        completeWork(request);
        enqueueFlush(request);
        {
          iterator.next().then(progress, error);
        }
      } catch (x) {
        error(x);
        return;
      }
    }
  }
  function error(reason: unknown) {
    if (streamTask.status !== PENDING) {
      return;
    }
    request.cacheController.signal.removeEventListener('abort', abortIterable);
    erroredTask(request, streamTask, reason);
    completeWork(request);
    enqueueFlush(request);
    if (typeof (iterator as unknown).throw === 'function') {
      iterator.throw(reason).then(noop, noop);
    }
  }
  function abortIterable() {
    if (streamTask.status !== PENDING) {
      return;
    }
    const signal = request.cacheController.signal;
    signal.removeEventListener('abort', abortIterable);
    const reason = signal.reason;
    if (request.type === PRERENDER) {
      request.abortableTasks.delete(streamTask);
      haltTask(streamTask, request);
      finishHaltedTask(streamTask, request);
    } else {
      erroredTask(request, streamTask, signal.reason);
      completeWork(request);
      enqueueFlush(request);
    }
    if (typeof (iterator as unknown).throw === 'function') {
      iterator.throw(reason).then(noop, noop);
    }
  }
  if (request.cacheController.signal.aborted) {
    abortIterable();
  } else {
    request.cacheController.signal.addEventListener('abort', abortIterable);
    {
      iterator.next().then(progress, error);
    }
  }
  return serializeByValueID(streamTask.id);
}
export function emitHint<Code extends HintCode>(request: Request, code: Code, model: HintModel<Code>): void {
  if (!hasPendingTask(request)) {
    return;
  }
  emitHintChunk(request, code, model);
  completeWork(request);
  enqueueFlush(request);
}
export function getHints(request: Request): Hints {
  return request.hints;
}
export function getCache(request: Request): Map<unknown, unknown> {
  return request.cache;
}
function readThenable<T>(thenable: Thenable<T>): T {
  if (thenable.status === 'fulfilled') {
    return thenable.value;
  } else if (thenable.status === 'rejected') {
    throw thenable.reason;
  }
  throw thenable;
}
function createLazyWrapperAroundWakeable(request: Request, task: Task, wakeable: Wakeable) {
  const thenable: Thenable<unknown> = wakeable as unknown;
  switch (thenable.status) {
    case 'fulfilled':
      {
        forwardDebugInfoFromThenable(request, task, thenable, null, null);
        return thenable.value;
      }
    case 'rejected':
      forwardDebugInfoFromThenable(request, task, thenable, null, null);
      break;
    default:
      {
        if (typeof thenable.status === 'string') {
          break;
        }
        const pendingThenable: PendingThenable<unknown> = thenable as unknown;
        pendingThenable.status = 'pending';
        pendingThenable.then(fulfilledValue => {
          forwardDebugInfoFromCurrentContext(request, task, thenable);
          if (thenable.status === 'pending') {
            const fulfilledThenable: FulfilledThenable<unknown> = thenable as unknown;
            fulfilledThenable.status = 'fulfilled';
            fulfilledThenable.value = fulfilledValue;
          }
        }, (error: unknown) => {
          forwardDebugInfoFromCurrentContext(request, task, thenable);
          if (thenable.status === 'pending') {
            const rejectedThenable: RejectedThenable<unknown> = thenable as unknown;
            rejectedThenable.status = 'rejected';
            rejectedThenable.reason = error;
          }
        });
        break;
      }
  }
  const lazyType: LazyComponent<unknown, Thenable<unknown>> = {
    $$typeof: REACT_LAZY_TYPE,
    _payload: thenable,
    _init: readThenable
  };
  return lazyType;
}
function callWithDebugContextInDEV<A, T>(request: Request, task: Task, callback: (arg0: A) => T, arg: A): T {
  const componentDebugInfo: ReactComponentInfo = {
    name: '',
    env: task.environmentName,
    key: null,
    owner: task.debugOwner
  };
  componentDebugInfo.stack = task.debugStack === null ? null : filterStackTrace(request, parseStackTrace(task.debugStack, 1));
  componentDebugInfo.debugStack = task.debugStack;
  componentDebugInfo.debugTask = task.debugTask;
  const debugTask = task.debugTask;
  setCurrentOwner(componentDebugInfo);
  try {
    if (debugTask) {
      return debugTask.run(callback.bind(null, arg));
    }
    return callback(arg);
  } finally {
    setCurrentOwner(null);
  }
}
const voidHandler = () => {};
function processServerComponentReturnValue(request: Request, task: Task, Component: unknown, result: unknown): unknown {
  if (typeof result !== 'object' || result === null || isClientReference(result)) {
    return result;
  }
  if (typeof result.then === 'function') {
    const thenable: Thenable<unknown> = result;
    return createLazyWrapperAroundWakeable(request, task, result);
  }
  const iteratorFn = getIteratorFn(result);
  if (iteratorFn) {
    const iterableChild = result;
    const multiShot = {
      [Symbol.iterator]: function () {
        const iterator = iteratorFn.call(iterableChild);
        return iterator as unknown;
      }
    };
    return multiShot;
  }
  if (typeof (result as unknown)[ASYNC_ITERATOR] === 'function' && (typeof ReadableStream !== 'function' || !(result instanceof ReadableStream))) {
    const iterableChild = result;
    const multishot = {
      [ASYNC_ITERATOR]: function () {
        const iterator = (iterableChild as unknown)[ASYNC_ITERATOR]();
        return iterator;
      }
    };
    return multishot;
  }
  return result;
}
function renderFunctionComponent<Props>(request: Request, task: Task, key: ReactKey, Component: (p: Props, arg: void) => unknown, props: Props, validated: number): ReactJSONValue {
  const prevThenableState = task.thenableState;
  task.thenableState = null;
  let result;
  let componentDebugInfo: ReactComponentInfo;
  {
    componentDebugInfo = null as unknown;
    prepareToUseHooksForComponent(prevThenableState, null);
    const secondArg = undefined;
    result = Component(props, secondArg);
  }
  if (request.status === ABORTING) {
    if (typeof result === 'object' && result !== null && typeof result.then === 'function' && !isClientReference(result)) {
      result.then(voidHandler, voidHandler);
    }
    throw null;
  }
  if (false) {
    const trackedThenables = getTrackedThenablesAfterRendering();
    if (trackedThenables !== null) {
      const stacks: Array<Error> = null as unknown;
      for (let i = 0; i < trackedThenables.length; i++) {
        const stack = null;
        forwardDebugInfoFromThenable(request, task, trackedThenables[i], null, stack);
      }
    }
  }
  result = processServerComponentReturnValue(request, task, Component, result);
  const prevKeyPath = task.keyPath;
  const prevImplicitSlot = task.implicitSlot;
  if (key !== null) {
    if (key === REACT_OPTIMISTIC_KEY || prevKeyPath === REACT_OPTIMISTIC_KEY) {
      task.keyPath = REACT_OPTIMISTIC_KEY;
    } else {
      task.keyPath = prevKeyPath === null ? key : prevKeyPath + ',' + key;
    }
  } else if (prevKeyPath === null) {
    task.implicitSlot = true;
  }
  const json = renderModelDestructive(request, task, emptyRoot, '', result);
  task.keyPath = prevKeyPath;
  task.implicitSlot = prevImplicitSlot;
  return json;
}
function warnForMissingKey(request: Request, key: ReactKey, componentDebugInfo: ReactComponentInfo, debugTask: null | ConsoleTask): void {}
function renderFragment(request: Request, task: Task, children: ReactClientValue[]): ReactJSONValue {
  if (task.keyPath !== null) {
    const fragment = [REACT_ELEMENT_TYPE, REACT_FRAGMENT_TYPE, task.keyPath, {
      children
    }];
    if (!task.implicitSlot) {
      return fragment;
    }
    return [fragment];
  }
  return children;
}
function renderAsyncFragment(request: Request, task: Task, children: $AsyncIterable<ReactClientValue, ReactClientValue, void>, getAsyncIterator: () => $AsyncIterator<unknown, unknown, unknown>): ReactJSONValue {
  if (task.keyPath !== null) {
    const fragment = [REACT_ELEMENT_TYPE, REACT_FRAGMENT_TYPE, task.keyPath, {
      children
    }];
    if (!task.implicitSlot) {
      return fragment;
    }
    return [fragment];
  }
  const asyncIterator = getAsyncIterator.call(children);
  return serializeAsyncIterable(request, task, children, asyncIterator);
}
function renderClientElement(request: Request, task: Task, type: unknown, key: ReactKey, props: unknown, validated: number): ReactJSONValue {
  const keyPath = task.keyPath;
  if (key === null) {
    key = keyPath;
  } else if (keyPath !== null) {
    if (keyPath === REACT_OPTIMISTIC_KEY || key === REACT_OPTIMISTIC_KEY) {
      key = REACT_OPTIMISTIC_KEY;
    } else {
      key = keyPath + ',' + key;
    }
  }
  let debugOwner = null;
  let debugStack = null;
  const element = [REACT_ELEMENT_TYPE, type, key, props];
  if (task.implicitSlot && key !== null) {
    return [element];
  }
  return element;
}
let canEmitDebugInfo: boolean = false;
let serializedSize = 0;
const MAX_ROW_SIZE = 3200;
const MIN_DEDUPLICATED_IMPORT_STRING_LENGTH = 16;
const MAX_DEDUPLICATED_IMPORT_STRINGS_SIZE = 32768;
function deferTask(request: Request, task: Task): ReactJSONValue {
  const newTask = createTask(request, task.model, task.keyPath, task.implicitSlot, task.formatContext, request.abortableTasks, enableProfilerTimer ? task.time : 0, null, null, null);
  pingTask(request, newTask);
  return serializeLazyID(newTask.id);
}
function outlineTask(request: Request, task: Task): ReactJSONValue {
  const newTask = createTask(request, task.model, task.keyPath, task.implicitSlot, task.formatContext, request.abortableTasks, enableProfilerTimer ? task.time : 0, null, null, null);
  retryTask(request, newTask);
  if (newTask.status === COMPLETED) {
    return serializeByValueID(newTask.id);
  }
  return serializeLazyID(newTask.id);
}
function outlineHaltedTask(request: Request, task: Task, allowLazy: boolean): ReactJSONValue {
  const taskId = request.nextChunkId++;
  if (allowLazy) {
    return serializeLazyID(taskId);
  } else {
    return serializeByValueID(taskId);
  }
}
function renderElement(request: Request, task: Task, type: unknown, key: ReactKey, ref: unknown, props: unknown, validated: number): ReactJSONValue {
  if (ref !== null && ref !== undefined) {
    throw new Error('Refs cannot be used in Server Components, nor passed to Client Components.');
  }
  if (typeof type === 'function' && !isClientReference(type) && !isOpaqueTemporaryReference(type)) {
    return renderFunctionComponent(request, task, key, type, props, validated);
  } else if (type === REACT_FRAGMENT_TYPE && key === null) {
    const prevImplicitSlot = task.implicitSlot;
    if (task.keyPath === null) {
      task.implicitSlot = true;
    }
    const json = renderModelDestructive(request, task, emptyRoot, '', props.children);
    task.implicitSlot = prevImplicitSlot;
    return json;
  } else if (type != null && typeof type === 'object' && !isClientReference(type)) {
    switch (type.$$typeof) {
      case REACT_LAZY_TYPE:
        {
          let wrappedType;
          {
            const payload = type._payload;
            const init = type._init;
            wrappedType = init(payload);
          }
          if (request.status === ABORTING) {
            throw null;
          }
          return renderElement(request, task, wrappedType, key, ref, props, validated);
        }
      case REACT_FORWARD_REF_TYPE:
        {
          return renderFunctionComponent(request, task, key, type.render, props, validated);
        }
      case REACT_MEMO_TYPE:
        {
          return renderElement(request, task, type.type, key, ref, props, validated);
        }
      case REACT_ELEMENT_TYPE:
        {}
    }
  } else if (typeof type === 'string') {
    const parentFormatContext = task.formatContext;
    const newFormatContext = getChildFormatContext(parentFormatContext, type, props);
    if (parentFormatContext !== newFormatContext && props.children != null) {
      outlineModelWithFormatContext(request, props.children, newFormatContext);
    }
  }
  return renderClientElement(request, task, type, key, props, validated);
}
function visitAsyncNode(request: Request, task: Task, node: AsyncSequence, visited: Map<AsyncSequence | ReactDebugInfo, void | null | PromiseNode | IONode>, cutOff: number): void | null | PromiseNode | IONode {
  const chain: Array<AsyncSequence> = [];
  let current: AsyncSequence | null = node;
  while (current !== null) {
    if (visited.has(current)) {
      break;
    }
    chain.push(current);
    current = current.previous;
  }
  let previousIONode: void | null | PromiseNode | IONode = current !== null ? visited.get(current) : null;
  for (let i = chain.length - 1; i >= 0; i--) {
    const n = chain[i];
    visited.set(n, null);
    const result = visitAsyncNodeImpl(request, task, n, visited, cutOff, previousIONode);
    if (result !== null) {
      visited.set(n, result);
    }
    if (result === undefined) {
      return undefined;
    }
    previousIONode = result;
  }
  return previousIONode;
}
function visitAsyncNodeImpl(request: Request, task: Task, node: AsyncSequence, visited: Map<AsyncSequence | ReactDebugInfo, void | null | PromiseNode | IONode>, cutOff: number, previousIONode: void | null | PromiseNode | IONode): void | null | PromiseNode | IONode {
  if (node.end >= 0 && node.end <= request.timeOrigin) {
    return null;
  }
  let found: void | null | PromiseNode | IONode;
  switch (node.tag) {
    case IO_NODE:
      {
        found = node;
        break;
      }
    case UNRESOLVED_PROMISE_NODE:
      {
        found = previousIONode;
        break;
      }
    case PROMISE_NODE:
      {
        const awaited = node.awaited;
        let match: void | null | PromiseNode | IONode = previousIONode;
        const promise = node.promise.deref();
        if (awaited !== null) {
          const ioNode = visitAsyncNode(request, task, awaited, visited, cutOff);
          if (ioNode === undefined) {
            found = undefined;
            break;
          } else if (ioNode !== null) {
            if (ioNode.tag === PROMISE_NODE) {
              match = ioNode;
            } else if (node.stack !== null && hasUnfilteredFrame(request, node.stack) || promise !== undefined && typeof promise.displayName === 'string' && (ioNode.stack === null || !hasUnfilteredFrame(request, ioNode.stack))) {
              match = node;
            } else {
              match = ioNode;
            }
          } else if (request.status === ABORTING) {
            if (node.start < request.abortTime && node.end > request.abortTime) {
              if (node.stack !== null && hasUnfilteredFrame(request, node.stack) || promise !== undefined && typeof promise.displayName === 'string') {
                match = node;
              }
            }
          }
        }
        if (promise !== undefined) {
          const debugInfo = promise._debugInfo;
          if (debugInfo != null && !visited.has(debugInfo)) {
            visited.set(debugInfo, null);
            forwardDebugInfo(request, task, debugInfo);
          }
        }
        found = match;
        break;
      }
    case UNRESOLVED_AWAIT_NODE:
      {
        found = previousIONode;
        break;
      }
    case AWAIT_NODE:
      {
        const awaited = node.awaited;
        let match: void | null | PromiseNode | IONode = previousIONode;
        if (awaited !== null) {
          const ioNode = visitAsyncNode(request, task, awaited, visited, cutOff);
          if (ioNode === undefined) {
            found = undefined;
            break;
          } else if (ioNode !== null) {
            const startTime: number = node.start;
            const endTime: number = node.end;
            if (startTime < cutOff) {
              match = ioNode;
              if (node.stack !== null && isAwaitInUserspace(request, node.stack)) {
                const promise = awaited.promise === null ? undefined : awaited.promise.deref();
                if (promise !== undefined) {
                  serializeIONode(request, ioNode, awaited.promise);
                }
              }
            } else {
              if (node.stack === null || !isAwaitInUserspace(request, node.stack)) {
                match = ioNode;
              } else if (request.status === ABORTING && startTime > request.abortTime) {} else {
                serializeIONode(request, ioNode, awaited.promise);
                visited.set(ioNode, null);
                if (node.owner != null) {
                  outlineComponentInfo(request, node.owner);
                }
                const env = (0, request.environmentName)();
                advanceTaskTime(request, task, startTime);
                request.pendingChunks++;
                emitDebugChunk(request, task.id, {
                  awaited: ioNode as unknown as ReactIOInfo,
                  env: env,
                  owner: node.owner,
                  stack: node.stack === null ? null : filterStackTrace(request, node.stack)
                });
                markOperationEndTime(request, task, endTime);
                if (request.status === ABORTING) {
                  match = undefined;
                }
              }
            }
          }
        }
        const promise = node.promise.deref();
        if (promise !== undefined) {
          const debugInfo = promise._debugInfo;
          if (debugInfo != null && !visited.has(debugInfo)) {
            visited.set(debugInfo, null);
            forwardDebugInfo(request, task, debugInfo);
          }
        }
        found = match;
        break;
      }
    default:
      {
        throw new Error('Unknown AsyncSequence tag. This is a bug in React.');
      }
  }
  return found;
}
function emitAsyncSequence(request: Request, task: Task, node: AsyncSequence, alreadyForwardedDebugInfo: ReactDebugInfo | null | undefined, owner: null | ReactComponentInfo, stack: null | Error): void {
  const visited: Map<AsyncSequence | ReactDebugInfo, void | null | PromiseNode | IONode> = new Map();
  const awaitedNode = visitAsyncNode(request, task, node, visited, task.time);
  if (awaitedNode === undefined) {} else if (awaitedNode !== null) {
    serializeIONode(request, awaitedNode, awaitedNode.promise);
    request.pendingChunks++;
    const env = (0, request.environmentName)();
    const debugInfo: ReactAsyncInfo = {
      awaited: awaitedNode as unknown as ReactIOInfo,
      env: env
    };
    advanceTaskTime(request, task, task.time);
    emitDebugChunk(request, task.id, debugInfo);
    markOperationEndTime(request, task, awaitedNode.end);
  }
}
function pingTask(request: Request, task: Task): void {
  if (enableProfilerTimer) {
    task.timed = true;
  }
  const pingedTasks = request.pingedTasks;
  pingedTasks.push(task);
  if (pingedTasks.length === 1) {
    request.flushScheduled = request.destination !== null;
    if (request.type === PRERENDER || request.status === OPENING) {
      scheduleMicrotask(() => runInRequestContext(request, performWork));
    } else {
      scheduleWork(() => runInRequestContext(request, performWork));
    }
  }
}
function createTask(request: Request, model: ReactClientValue, keyPath: ReactKey, implicitSlot: boolean, formatContext: FormatContext, abortSet: Set<Task>, lastTimestamp: number, debugOwner: null | ReactComponentInfo, debugStack: null | Error, debugTask: null | ConsoleTask): Task {
  return createTaskWithID(request, request.nextChunkId++, model, keyPath, implicitSlot, formatContext, abortSet, lastTimestamp, debugOwner, debugStack, debugTask, resolveCreatorUnit(request));
}
function resolveCreatorUnit(request: Request): null | Unit {
  if (enableFlightLedgers && supportsRequestStorage) {
    return currentUnitForRequest(request);
  }
  return null;
}
function createTaskWithID(request: Request, id: number, model: ReactClientValue, keyPath: ReactKey, implicitSlot: boolean, formatContext: FormatContext, abortSet: Set<Task>, lastTimestamp: number, debugOwner: null | ReactComponentInfo, debugStack: null | Error, debugTask: null | ConsoleTask, creatorUnit: null | Unit): Task {
  request.pendingChunks++;
  if (typeof model === 'object' && model !== null) {
    if (keyPath !== null || implicitSlot) {} else {
      writeToDedupeMap(request, model, id, serializeByValueID(id));
    }
  }
  let unit = null;
  if (enableFlightLedgers && supportsRequestStorage) {
    if (request.rootUnit === null) {
      unit = request.rootUnit = createUnit(request, null, id);
    } else {
      unit = createUnit(request, creatorUnit, id);
    }
  }
  const task: Task = {
    id,
    status: PENDING,
    model,
    keyPath,
    implicitSlot,
    formatContext: formatContext,
    ping: () => pingTask(request, task),
    thenableState: null,
    unit
  } as Omit<Task, "timed" | "time" | "environmentName" | "debugOwner" | "debugStack" | "debugTask"> as unknown;
  if (enableProfilerTimer) {
    task.timed = false;
    task.time = lastTimestamp;
  }
  abortSet.add(task);
  return task;
}
function resolveModel(request: Request, task: Task, parent: {
  [key: string | number]: ReactClientValue;
} | ReactClientValue[], parentPropertyName: string, value: ReactClientValue): ReactJSONValue {
  let jsonValue: ReactClientValue = value;
  if (value !== null && typeof value === 'object' && !(enableFlightObjectReferences && isServerReference(value)) && typeof value.toJSON === 'function') {
    jsonValue = value.toJSON(parentPropertyName);
  }
  const rendered = renderModel(request, task, parent, parentPropertyName, jsonValue);
  if (enableFlightTee && rowTee !== null && rowTeeDispatcher !== null) {
    return resolveRenderedForTee(request, task, value, rendered, rowTee, rowTeeDispatcher);
  }
  if (rendered === null || typeof rendered !== 'object') {
    return rendered;
  }
  if (isArray(rendered)) {
    const resolved: Array<ReactJSONValue> = [];
    for (let i = 0; i < rendered.length; i++) {
      resolved[i] = resolveModel(request, task, rendered, '' + i, rendered[i]);
    }
    return resolved;
  }
  const resolved: {
    [key: string]: ReactJSONValue;
  } = {} as unknown;
  for (const key in rendered) {
    if (hasOwnProperty.call(rendered, key)) {
      const resolvedValue = resolveModel(request, task, rendered, key, rendered[key]);
      if (key === __PROTO__) {
        Object.defineProperty(resolved, key, {
          value: resolvedValue,
          enumerable: true,
          writable: true,
          configurable: true
        });
      } else {
        resolved[key] = resolvedValue;
      }
    }
  }
  return resolved;
}
let rowTee: null | FlightTee = null;
let rowTeeDispatcher: null | FlightTeeDispatcher = null;
let teeValue: unknown = null;
const NEEDS_DECODE = {};
function resolveRenderedForTee(request: Request, task: Task, value: ReactClientValue, rendered: ReactJSONValue, tee: FlightTee, teeDispatcher: FlightTeeDispatcher): ReactJSONValue {
  if (typeof rendered === 'string') {
    if (rendered.length > 0 && rendered[0] === '$') {
      if (typeof value === 'number' || value === undefined) {
        teeValue = value;
      } else if (typeof value === 'string' && rendered.length > 1 && rendered[1] === '$') {
        teeValue = value;
      } else {
        teeValue = NEEDS_DECODE;
      }
    } else {
      teeValue = rendered;
    }
    return rendered;
  }
  if (rendered === null || typeof rendered !== 'object') {
    teeValue = rendered;
    return rendered;
  }
  if (isArray(rendered)) {
    const first = rendered[0];
    if (first === REACT_ELEMENT_TYPE) {
      return resolveElementForTee(request, task, rendered, tee, teeDispatcher);
    }
    return copyArrayForTee(request, task, rendered, first, tee, teeDispatcher);
  }
  return copyObjectForTee(request, task, rendered, tee, teeDispatcher);
}
function resolveElementForTee(request: Request, task: Task, rendered: ReactClientValue[], tee: FlightTee, teeDispatcher: FlightTeeDispatcher): ReactJSONValue {
  teeDispatcher.e(tee);
  const length = rendered.length;
  const resolved: Array<ReactJSONValue> = new Array(length);
  resolved[0] = resolveModel(request, task, rendered, '0', rendered[0]);
  let type: unknown = null;
  let key: unknown = null;
  let props: unknown = null;
  let owner: unknown = null;
  let stack: unknown = null;
  let validated: unknown = 0;
  for (let i = 1; i < length; i++) {
    const slot = '' + i;
    const resolvedChild = resolveModel(request, task, rendered, slot, rendered[i]);
    resolved[i] = resolvedChild;
    let child = teeValue;
    if (child === NEEDS_DECODE) {
      child = teeDispatcher.d(tee, tee._elementFields, slot, resolvedChild as unknown);
    }
    switch (i) {
      case 1:
        type = child;
        break;
      case 2:
        key = child;
        break;
      case 3:
        props = child;
        break;
      case 4:
        owner = child;
        break;
      case 5:
        stack = child;
        break;
      case 6:
        validated = child;
        break;
    }
  }
  teeValue = teeDispatcher.m(tee, type, key, props, owner, stack, validated as unknown);
  return resolved;
}
function copyArrayForTee(request: Request, task: Task, rendered: ReactClientValue[], first: ReactClientValue, tee: FlightTee, teeDispatcher: FlightTeeDispatcher): ReactJSONValue {
  const length = rendered.length;
  const copy: Array<unknown> = new Array(length);
  let resolved: null | Array<ReactJSONValue> = null;
  for (let i = 0; i < length; i++) {
    const resolvedChild = resolveModel(request, task, rendered, '' + i, i === 0 ? first : rendered[i]);
    let teeChild = teeValue;
    if (teeChild === NEEDS_DECODE) {
      teeChild = teeDispatcher.d(tee, copy, '' + i, resolvedChild as unknown);
    }
    copy[i] = teeChild;
    if (resolved !== null) {
      resolved[i] = resolvedChild;
    } else if (resolvedChild !== teeChild) {
      resolved = new Array(length);
      for (let j = 0; j < i; j++) {
        resolved[j] = copy[j];
      }
      resolved[i] = resolvedChild;
    }
  }
  teeValue = copy;
  return resolved === null ? copy : resolved;
}
function copyObjectForTee(request: Request, task: Task, rendered: {
  [key: string]: ReactClientValue;
}, tee: FlightTee, teeDispatcher: FlightTeeDispatcher): ReactJSONValue {
  const keys = Object.keys(rendered);
  const copy: {
    [key: string]: unknown;
  } = {} as unknown;
  let resolved: null | {
    [key: string]: ReactJSONValue;
  } = null;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    let resolvedChild;
    let teeChild;
    if (key === __PROTO__) {
      const prevRowTee = rowTee;
      rowTee = null;
      try {
        resolvedChild = resolveModel(request, task, rendered, key, rendered[key]);
      } finally {
        rowTee = prevRowTee;
      }
      teeChild = NEEDS_DECODE;
    } else {
      resolvedChild = resolveModel(request, task, rendered, key, rendered[key]);
      teeChild = teeValue;
      if (teeChild === NEEDS_DECODE) {
        teeChild = teeDispatcher.d(tee, copy, key, resolvedChild as unknown);
      }
      if (teeChild !== undefined) {
        copy[key] = teeChild;
      }
    }
    if (resolved === null) {
      if (resolvedChild === teeChild) {
        continue;
      }
      resolved = {} as unknown;
      for (let j = 0; j < i; j++) {
        const k = keys[j];
        resolved[k] = copy[k] as unknown;
      }
    }
    setOwnKey(resolved, key, resolvedChild);
  }
  teeValue = copy;
  return resolved === null ? copy as unknown : resolved;
}
function setOwnKey(object: {
  [key: string]: ReactJSONValue;
}, key: string, value: ReactJSONValue): void {
  if (key === __PROTO__) {
    Object.defineProperty(object, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true
    });
  } else {
    object[key] = value;
  }
}
function emitModelRowForTee(request: Request, task: Task, value: ReactClientValue, tee: FlightTee, teeDispatcher: FlightTeeDispatcher): void {
  const row = teeDispatcher.b(tee, task.id);
  if (row === null) {
    emitModelRowForWire(request, task, value);
    return;
  }
  const prevRowTee = rowTee;
  const prevRowTeeDispatcher = rowTeeDispatcher;
  const prevTeeValue = teeValue;
  rowTee = tee;
  rowTeeDispatcher = teeDispatcher;
  let json: string;
  let teeRowValue;
  try {
    const root = {
      '': value
    };
    const resolved = resolveModel(request, task, root, '', value);
    teeRowValue = teeValue;
    if (teeRowValue === NEEDS_DECODE) {
      teeRowValue = teeDispatcher.d(tee, {
        '': resolved
      }, '', resolved as unknown);
    }
    json = stringify(resolved);
  } catch (x) {
    teeDispatcher.a(tee, row);
    throw x;
  } finally {
    rowTee = prevRowTee;
    rowTeeDispatcher = prevRowTeeDispatcher;
    teeValue = prevTeeValue;
  }
  teeDispatcher.f(tee, row, teeRowValue);
  pushModelChunk(request, task.id, json);
}
function writeToDedupeMap(request: Request, value: Reference, id: number, reference: string): WrittenObjectEntry {
  const entry = {
    id,
    reference
  };
  request.writtenObjects.set(value, entry);
  return entry;
}
function serializeByValueID(id: number): string {
  return '$' + id.toString(16);
}
function serializeLazyID(id: number): string {
  return '$L' + id.toString(16);
}
function serializePromiseID(id: number): string {
  return '$@' + id.toString(16);
}
function serializeWeakPromiseID(id: number): string {
  return '$w' + id.toString(16);
}
function serializeServerReferenceID(id: number): string {
  return '$h' + id.toString(16);
}
function serializeServerObjectReferenceID(id: number): string {
  return '$H' + id.toString(16);
}
function serializeSymbolReference(name: string): string {
  return '$S' + name;
}
function serializeDeferredObject(request: Request, value: ReactClientReference | string): string {
  const deferredDebugObjects = request.deferredDebugObjects;
  if (deferredDebugObjects !== null) {
    request.pendingDebugChunks++;
    const id = request.nextChunkId++;
    deferredDebugObjects.existing.set(value, id);
    deferredDebugObjects.retained.set(id, value);
    return '$Y' + id.toString(16);
  }
  return '$Y';
}
function serializeNumber(number: number): string | number {
  if (Number.isFinite(number)) {
    if (number === 0 && 1 / number === -Infinity) {
      return '$-0';
    } else {
      return number;
    }
  } else {
    if (number === Infinity) {
      return '$Infinity';
    } else if (number === -Infinity) {
      return '$-Infinity';
    } else {
      return '$NaN';
    }
  }
}
function serializeUndefined(): string {
  return '$undefined';
}
function serializeDate(date: Date): string {
  return '$D' + date.toJSON();
}
function serializeDateFromDateJSON(dateJSON: string): string {
  return '$D' + dateJSON;
}
function serializeBigInt(n: bigint): string {
  return '$n' + n.toString(10);
}
function serializeRowHeader(tag: string, id: number) {
  return id.toString(16) + ':' + tag;
}
function encodeReferenceRow(id: number, reference: string): string {
  const json = stringify(reference);
  return id.toString(16) + ':' + json + '\n';
}
function serializeClientReference(request: Request, parent: {
  [propertyName: string | number]: ReactClientValue;
} | ReactClientValue[], parentPropertyName: string, clientReference: ClientReference<unknown>): string {
  const clientReferenceKey: ClientReferenceKey = getClientReferenceKey(clientReference);
  const writtenClientReferences = request.writtenClientReferences;
  const existingId = writtenClientReferences.get(clientReferenceKey);
  if (existingId !== undefined) {
    if (parent[0] === REACT_ELEMENT_TYPE && parentPropertyName === '1') {
      return serializeLazyID(existingId);
    }
    return serializeByValueID(existingId);
  }
  try {
    const clientReferenceMetadata: ClientReferenceMetadata = resolveClientReferenceMetadata(request.bundlerConfig, clientReference);
    const json = stringifyImportMetadata(request, clientReferenceMetadata, false);
    request.pendingChunks++;
    const importId = request.nextChunkId++;
    emitImportChunk(request, importId, json, false);
    writtenClientReferences.set(clientReferenceKey, importId);
    if (parent[0] === REACT_ELEMENT_TYPE && parentPropertyName === '1') {
      return serializeLazyID(importId);
    }
    return serializeByValueID(importId);
  } catch (x) {
    request.pendingChunks++;
    const errorId = request.nextChunkId++;
    const digest = logRecoverableError(request, x, null);
    emitErrorChunk(request, errorId, digest, x, false, null);
    return serializeByValueID(errorId);
  }
}
function serializeDebugClientReference(request: Request, parent: {
  [propertyName: string | number]: ReactClientValue;
} | ReactClientValue[], parentPropertyName: string, clientReference: ClientReference<unknown>): string {
  const clientReferenceKey: ClientReferenceKey = getClientReferenceKey(clientReference);
  const writtenClientReferences = request.writtenClientReferences;
  const existingId = writtenClientReferences.get(clientReferenceKey);
  if (existingId !== undefined) {
    if (parent[0] === REACT_ELEMENT_TYPE && parentPropertyName === '1') {
      return serializeLazyID(existingId);
    }
    return serializeByValueID(existingId);
  }
  try {
    const clientReferenceMetadata: ClientReferenceMetadata = resolveClientReferenceMetadata(request.bundlerConfig, clientReference);
    const json = stringifyImportMetadata(request, clientReferenceMetadata, true);
    request.pendingDebugChunks++;
    const importId = request.nextChunkId++;
    emitImportChunk(request, importId, json, true);
    if (parent[0] === REACT_ELEMENT_TYPE && parentPropertyName === '1') {
      return serializeLazyID(importId);
    }
    return serializeByValueID(importId);
  } catch (x) {
    request.pendingDebugChunks++;
    const errorId = request.nextChunkId++;
    const digest = logRecoverableError(request, x, null);
    emitErrorChunk(request, errorId, digest, x, true, null);
    return serializeByValueID(errorId);
  }
}
function outlineModel(request: Request, value: ReactClientValue): number {
  return outlineModelWithFormatContext(request, value, createRootFormatContext());
}
function outlineModelWithFormatContext(request: Request, value: ReactClientValue, formatContext: FormatContext): number {
  const newTask = createTask(request, value, null, false, formatContext, request.abortableTasks, enableProfilerTimer ? performance.now() : 0, null, null, null);
  retryTask(request, newTask);
  return newTask.id;
}
function serializeServerReference(request: Request, serverReference: ServerReference<unknown>): string {
  const isObjectReference = enableFlightObjectReferences && typeof serverReference === 'object';
  const writtenServerReferences = request.writtenServerReferences;
  const existingId = writtenServerReferences.get(serverReference);
  if (existingId !== undefined) {
    return isObjectReference ? serializeServerObjectReferenceID(existingId) : serializeServerReferenceID(existingId);
  }
  const id = getServerReferenceId(request.bundlerConfig, serverReference);
  let serverReferenceMetadata: {
    id: ServerReferenceId;
    bound?: null | Promise<Array<unknown>>;
    name?: string;
    env?: string;
    location?: ReactFunctionLocation;
  };
  if (isObjectReference) {
    serverReferenceMetadata = {
      id
    };
  } else {
    const boundArgs: null | Array<unknown> = getServerReferenceBoundArguments(request.bundlerConfig, serverReference);
    const bound = boundArgs === null ? null : Promise.resolve(boundArgs);
    let location: null | ReactFunctionLocation = null;
    serverReferenceMetadata = {
      id,
      bound
    };
  }
  const metadataId = outlineModel(request, serverReferenceMetadata);
  writtenServerReferences.set(serverReference, metadataId);
  return isObjectReference ? serializeServerObjectReferenceID(metadataId) : serializeServerReferenceID(metadataId);
}
function serializeTemporaryReference(request: Request, reference: string): string {
  return '$T' + reference;
}
function serializeLargeTextString(request: Request, text: string): string {
  request.pendingChunks++;
  const textId = request.nextChunkId++;
  emitTextChunk(request, textId, text, false);
  return serializeByValueID(textId);
}
function serializeDebugLargeTextString(request: Request, text: string): string {
  request.pendingDebugChunks++;
  const textId = request.nextChunkId++;
  emitTextChunk(request, textId, text, true);
  return serializeByValueID(textId);
}
function serializeMap(request: Request, map: Map<ReactClientValue, ReactClientValue>): string {
  const entries = Array.from(map);
  const id = outlineModel(request, entries);
  return '$Q' + id.toString(16);
}
function serializeFormData(request: Request, formData: FormData): string {
  const entries = Array.from(formData.entries());
  const id = outlineModel(request, entries as unknown);
  return '$K' + id.toString(16);
}
function serializeDebugFormData(request: Request, formData: FormData): string {
  const entries = Array.from(formData.entries());
  const id = outlineDebugModel(request, {
    objectLimit: entries.length * 2 + 1
  }, entries as unknown);
  return '$K' + id.toString(16);
}
function serializeSet(request: Request, set: Set<ReactClientValue>): string {
  const entries = Array.from(set);
  const id = outlineModel(request, entries);
  return '$W' + id.toString(16);
}
function serializeDebugMap(request: Request, counter: {
  objectLimit: number;
}, map: Map<ReactClientValue, ReactClientValue>): string {
  const entries = Array.from(map);
  counter.objectLimit++;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    doNotLimit.add(entry);
    const key = entry[0];
    const value = entry[1];
    if (typeof key === 'object' && key !== null) {
      doNotLimit.add(key);
    }
    if (typeof value === 'object' && value !== null) {
      doNotLimit.add(value);
    }
  }
  const id = outlineDebugModel(request, counter, entries);
  return '$Q' + id.toString(16);
}
function serializeDebugSet(request: Request, counter: {
  objectLimit: number;
}, set: Set<ReactClientValue>): string {
  const entries = Array.from(set);
  counter.objectLimit++;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (typeof entry === 'object' && entry !== null) {
      doNotLimit.add(entry);
    }
  }
  const id = outlineDebugModel(request, counter, entries);
  return '$W' + id.toString(16);
}
function serializeIterator(request: Request, iterator: Iterator<ReactClientValue>): string {
  const id = outlineModel(request, Array.from(iterator));
  return '$i' + id.toString(16);
}
function serializeTypedArray(request: Request, tag: string, typedArray: $ArrayBufferView): string {
  request.pendingChunks++;
  const bufferId = request.nextChunkId++;
  emitTypedArrayChunk(request, bufferId, tag, typedArray, false);
  return serializeByValueID(bufferId);
}
function serializeDebugTypedArray(request: Request, tag: string, typedArray: $ArrayBufferView): string {
  if (typedArray.byteLength > 1000 && !doNotLimit.has(typedArray)) {
    return serializeDeferredObject(request, typedArray);
  }
  request.pendingDebugChunks++;
  const bufferId = request.nextChunkId++;
  emitTypedArrayChunk(request, bufferId, tag, typedArray, true);
  return serializeByValueID(bufferId);
}
function serializeDebugBlob(request: Request, blob: Blob): string {
  const model: Array<string | Uint8Array> = [blob.type];
  const reader = blob.stream().getReader();
  request.pendingDebugChunks++;
  const id = request.nextChunkId++;
  function progress(entry: {
    done: false;
    value: Uint8Array;
  } | {
    done: true;
    value: void;
  }): Promise<void> | void {
    if (entry.done) {
      emitOutlinedDebugModelChunk(request, id, {
        objectLimit: model.length + 2
      }, model);
      completeWork(request);
      enqueueFlush(request);
      return;
    }
    model.push(entry.value);
    return reader.read().then(progress).catch(error);
  }
  function error(reason: unknown) {
    const digest = '';
    emitErrorChunk(request, id, digest, reason, true, null);
    completeWork(request);
    enqueueFlush(request);
    reader.cancel(reason).then(noop, noop);
  }
  reader.read().then(progress).catch(error);
  return '$B' + id.toString(16);
}
function serializeBlob(request: Request, blob: Blob): string {
  const model: Array<string | Uint8Array> = [blob.type];
  const newTask = createTask(request, model, null, false, createRootFormatContext(), request.abortableTasks, enableProfilerTimer ? performance.now() : 0, null, null, null);
  const reader = blob.stream().getReader();
  function progress(entry: {
    done: false;
    value: Uint8Array;
  } | {
    done: true;
    value: void;
  }): Promise<void> | void {
    if (newTask.status !== PENDING) {
      return;
    }
    if (entry.done) {
      request.cacheController.signal.removeEventListener('abort', abortBlob);
      pingTask(request, newTask);
      return;
    }
    model.push(entry.value);
    return reader.read().then(progress).catch(error);
  }
  function error(reason: unknown) {
    if (newTask.status !== PENDING) {
      return;
    }
    request.cacheController.signal.removeEventListener('abort', abortBlob);
    erroredTask(request, newTask, reason);
    completeWork(request);
    enqueueFlush(request);
    reader.cancel(reason).then(error, error);
  }
  function abortBlob() {
    if (newTask.status !== PENDING) {
      return;
    }
    const signal = request.cacheController.signal;
    signal.removeEventListener('abort', abortBlob);
    const reason = signal.reason;
    if (request.type === PRERENDER) {
      request.abortableTasks.delete(newTask);
      haltTask(newTask, request);
      finishHaltedTask(newTask, request);
    } else {
      erroredTask(request, newTask, reason);
      completeWork(request);
      enqueueFlush(request);
    }
    reader.cancel(reason).then(error, error);
  }
  if (request.cacheController.signal.aborted) {
    abortBlob();
  } else {
    request.cacheController.signal.addEventListener('abort', abortBlob);
    reader.read().then(progress).catch(error);
  }
  return '$B' + newTask.id.toString(16);
}
function escapeStringValue(value: string): string {
  if (value[0] === '$') {
    return '$' + value;
  } else {
    return value;
  }
}
const surrogateCodeUnit = /[\uD800-\uDFFF]/;
function isWellFormedString(value: string): boolean {
  if (typeof (value as unknown).isWellFormed === 'function') {
    return (value as unknown).isWellFormed();
  }
  const start = value.search(surrogateCodeUnit);
  if (start === -1) {
    return true;
  }
  for (let i = start; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0xd800 || code > 0xdfff) {
      continue;
    }
    if (code > 0xdbff) {
      return false;
    }
    const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
    if (next < 0xdc00 || next > 0xdfff) {
      return false;
    }
    i++;
  }
  return true;
}
function serializeImportString(request: Request, value: string): string {
  if (value.length < MIN_DEDUPLICATED_IMPORT_STRING_LENGTH) {
    return escapeStringValue(value);
  }
  const writtenStrings = request.writtenImportStrings;
  const existing = writtenStrings.get(value);
  if (existing !== undefined) {
    return existing;
  }
  const size = request.writtenImportStringsSize + value.length;
  if (size > MAX_DEDUPLICATED_IMPORT_STRINGS_SIZE) {
    return escapeStringValue(value);
  }
  request.writtenImportStringsSize = size;
  request.pendingChunks++;
  const outlinedId = request.nextChunkId++;
  const json: string = stringify(escapeStringValue(value));
  queueImportRow(request, outlinedId.toString(16) + ':' + json + '\n');
  const ref = serializeByValueID(outlinedId);
  writtenStrings.set(value, ref);
  return ref;
}
let modelRoot: null | ReactClientValue = false;
function renderModel(request: Request, task: Task, parent: {
  [key: string | number]: ReactClientValue;
} | ReactClientValue[], key: string, value: ReactClientValue): ReactJSONValue {
  serializedSize += key.length;
  const prevKeyPath = task.keyPath;
  const prevImplicitSlot = task.implicitSlot;
  try {
    return renderModelDestructive(request, task, parent, key, value);
  } catch (thrownValue) {
    const model = task.model;
    const wasReactNode = typeof model === 'object' && model !== null && ((model as unknown).$$typeof === REACT_ELEMENT_TYPE || (model as unknown).$$typeof === REACT_LAZY_TYPE);
    if (request.status === ABORTING) {
      task.status = ABORTED;
      if (request.type === PRERENDER) {
        return outlineHaltedTask(request, task, wasReactNode);
      }
      const errorId = request.fatalError as unknown;
      if (wasReactNode) {
        return serializeLazyID(errorId);
      }
      return serializeByValueID(errorId);
    }
    const x = thrownValue === SuspenseException ? getSuspendedThenable() : thrownValue;
    if (typeof x === 'object' && x !== null) {
      if (typeof x.then === 'function') {
        const newTask = createTask(request, task.model, task.keyPath, task.implicitSlot, task.formatContext, request.abortableTasks, enableProfilerTimer ? task.time : 0, null, null, null);
        const ping = newTask.ping;
        (x as unknown).then(ping, ping);
        newTask.thenableState = getThenableStateAfterSuspending();
        task.keyPath = prevKeyPath;
        task.implicitSlot = prevImplicitSlot;
        if (wasReactNode) {
          return serializeLazyID(newTask.id);
        }
        return serializeByValueID(newTask.id);
      }
    }
    task.keyPath = prevKeyPath;
    task.implicitSlot = prevImplicitSlot;
    request.pendingChunks++;
    const errorId = request.nextChunkId++;
    const digest = logRecoverableError(request, x, task);
    emitErrorChunk(request, errorId, digest, x, false, null);
    if (wasReactNode) {
      return serializeLazyID(errorId);
    }
    return serializeByValueID(errorId);
  }
}
function renderModelDestructive(request: Request, task: Task, parent: {
  [propertyName: string | number]: ReactClientValue;
} | ReactClientValue[], parentPropertyName: string, value: ReactClientValue): ReactJSONValue {
  task.model = value;
  if (value === REACT_ELEMENT_TYPE) {
    return '$';
  }
  if (value === null) {
    return null;
  }
  if (typeof value === 'object') {
    switch ((value as unknown).$$typeof) {
      case REACT_ELEMENT_TYPE:
        {
          let elementEntry = null;
          const writtenObjects = request.writtenObjects;
          if (task.keyPath !== null || task.implicitSlot) {} else {
            const existingEntry = writtenObjects.get(value);
            if (existingEntry !== undefined) {
              if (modelRoot === value) {
                modelRoot = null;
              } else {
                if (enableFlightLedgers) {
                  recordUnitReference(resolveRunningUnit(), existingEntry.id);
                }
                return existingEntry.reference;
              }
            } else if (parentPropertyName.indexOf(':') === -1) {
              const parentEntry = writtenObjects.get(parent);
              if (parentEntry !== undefined) {
                elementEntry = writeToDedupeMap(request, value, parentEntry.id, parentEntry.reference + ':' + parentPropertyName);
              }
            }
          }
          const element: ReactElement = value as unknown;
          if (serializedSize > MAX_ROW_SIZE) {
            return deferTask(request, task);
          }
          const props = element.props;
          const refProp = props.ref;
          const ref = refProp !== undefined ? refProp : null;
          const newChild = renderElement(request, task, element.type, element.key, ref, props, 0);
          if (typeof newChild === 'object' && newChild !== null && elementEntry !== null) {
            if (!writtenObjects.has(newChild)) {
              writtenObjects.set(newChild, elementEntry);
            }
          }
          return newChild;
        }
      case REACT_LAZY_TYPE:
        {
          if (serializedSize > MAX_ROW_SIZE) {
            return deferTask(request, task);
          }
          task.thenableState = null;
          const lazy: LazyComponent<unknown, unknown> = value as unknown;
          let resolvedModel;
          {
            const payload = lazy._payload;
            const init = lazy._init;
            resolvedModel = init(payload);
          }
          if (request.status === ABORTING) {
            throw null;
          }
          return renderModelDestructive(request, task, parent, parentPropertyName, resolvedModel);
        }
      case REACT_LEDGER_DATA_TYPE:
        {
          if (enableFlightLedgers) {
            return outlineLedgerData(request, task, value as unknown);
          }
          break;
        }
      case REACT_LEDGER_TOTAL_TYPE:
        {
          if (enableFlightLedgers) {
            return serializeLedgerTotal(request, value as unknown);
          }
          break;
        }
      case REACT_LEGACY_ELEMENT_TYPE:
        {
          throw new Error('A React Element from an older version of React was rendered. ' + 'This is not supported. It can happen if:\n' + '- Multiple copies of the "react" package is used.\n' + '- A library pre-bundled an old copy of "react" or "react/jsx-runtime".\n' + '- A compiler tries to "inline" JSX instead of using the runtime.');
        }
    }
    if (isClientReference(value)) {
      return serializeClientReference(request, parent, parentPropertyName, value as unknown);
    }
    if (enableFlightObjectReferences && isServerReference(value)) {
      return serializeServerReference(request, value as unknown);
    }
    if (request.temporaryReferences !== undefined) {
      const tempRef = resolveTemporaryReference(request.temporaryReferences, value);
      if (tempRef !== undefined) {
        return serializeTemporaryReference(request, tempRef);
      }
    }
    if (enableTaint) {
      throwIfTaintedObject(value);
    }
    const writtenObjects = request.writtenObjects;
    const existingEntry = writtenObjects.get(value);
    if (typeof value.then === 'function') {
      if (existingEntry !== undefined) {
        if (task.keyPath !== null || task.implicitSlot) {
          const promiseId = serializeThenable(request, task, value as unknown);
          return enableFlightWeakThenables && (value as unknown).status === 'pending_weak' ? serializeWeakPromiseID(promiseId) : serializePromiseID(promiseId);
        } else if (modelRoot === value) {
          modelRoot = null;
        } else {
          if (enableFlightLedgers) {
            recordUnitReference(resolveRunningUnit(), existingEntry.id);
          }
          return existingEntry.reference;
        }
      }
      const promiseId = serializeThenable(request, task, value as unknown);
      const promiseReference = enableFlightWeakThenables && (value as unknown).status === 'pending_weak' ? serializeWeakPromiseID(promiseId) : serializePromiseID(promiseId);
      writeToDedupeMap(request, value, promiseId, promiseReference);
      return promiseReference;
    }
    if (existingEntry !== undefined) {
      if (modelRoot === value) {
        if (existingEntry.reference !== serializeByValueID(task.id)) {
          if (enableFlightLedgers) {
            recordUnitReference(resolveRunningUnit(), existingEntry.id);
          }
          return existingEntry.reference;
        }
        modelRoot = null;
      } else {
        if (enableFlightLedgers) {
          recordUnitReference(resolveRunningUnit(), existingEntry.id);
        }
        return existingEntry.reference;
      }
    } else if (parentPropertyName.indexOf(':') === -1) {
      const parentEntry = writtenObjects.get(parent);
      if (parentEntry !== undefined) {
        let propertyName = parentPropertyName;
        if (isArray(parent) && parent[0] === REACT_ELEMENT_TYPE) {
          switch (parentPropertyName) {
            case '1':
              propertyName = 'type';
              break;
            case '2':
              propertyName = 'key';
              break;
            case '3':
              propertyName = 'props';
              break;
            case '4':
              propertyName = '_owner';
              break;
          }
        }
        writeToDedupeMap(request, value, parentEntry.id, parentEntry.reference + ':' + propertyName);
      }
    }
    if (isArray(value)) {
      return renderFragment(request, task, value);
    }
    if (value instanceof Map) {
      return serializeMap(request, value);
    }
    if (value instanceof Set) {
      return serializeSet(request, value);
    }
    if (typeof FormData === 'function' && value instanceof FormData) {
      return serializeFormData(request, value);
    }
    if (value instanceof Error) {
      return serializeErrorValue(request, value);
    }
    if (value instanceof ArrayBuffer) {
      return serializeTypedArray(request, 'A', new Uint8Array(value));
    }
    if (value instanceof Int8Array) {
      return serializeTypedArray(request, 'O', value);
    }
    if (value instanceof Uint8Array) {
      return serializeTypedArray(request, 'o', value);
    }
    if (value instanceof Uint8ClampedArray) {
      return serializeTypedArray(request, 'U', value);
    }
    if (value instanceof Int16Array) {
      return serializeTypedArray(request, 'S', value);
    }
    if (value instanceof Uint16Array) {
      return serializeTypedArray(request, 's', value);
    }
    if (value instanceof Int32Array) {
      return serializeTypedArray(request, 'L', value);
    }
    if (value instanceof Uint32Array) {
      return serializeTypedArray(request, 'l', value);
    }
    if (value instanceof Float32Array) {
      return serializeTypedArray(request, 'G', value);
    }
    if (value instanceof Float64Array) {
      return serializeTypedArray(request, 'g', value);
    }
    if (value instanceof BigInt64Array) {
      return serializeTypedArray(request, 'M', value);
    }
    if (value instanceof BigUint64Array) {
      return serializeTypedArray(request, 'm', value);
    }
    if (value instanceof DataView) {
      return serializeTypedArray(request, 'V', value);
    }
    if (typeof Blob === 'function' && value instanceof Blob) {
      return serializeBlob(request, value);
    }
    const iteratorFn = getIteratorFn(value);
    if (iteratorFn) {
      const iterator = iteratorFn.call(value);
      if (iterator === value) {
        return serializeIterator(request, iterator as unknown);
      }
      return renderFragment(request, task, Array.from(iterator as unknown));
    }
    if (typeof ReadableStream === 'function' && value instanceof ReadableStream) {
      return serializeReadableStream(request, task, value);
    }
    const getAsyncIterator: void | (() => $AsyncIterator<unknown, unknown, unknown>) = (value as unknown)[ASYNC_ITERATOR];
    if (typeof getAsyncIterator === 'function') {
      return renderAsyncFragment(request, task, value as unknown, getAsyncIterator);
    }
    if (value instanceof Date) {
      return serializeDate(value);
    }
    const proto = getPrototypeOf(value);
    if (proto !== ObjectPrototype && (proto === null || getPrototypeOf(proto) !== null)) {
      throw new Error('Only plain objects, and a few built-ins, can be passed to Client Components ' + 'from Server Components. Classes or null prototypes are not supported.' + describeObjectForErrorMessage(parent, parentPropertyName));
    }
    return value;
  }
  if (typeof value === 'string') {
    if (enableTaint) {
      throwIfTaintedValue(value);
    }
    serializedSize += value.length;
    if (value[value.length - 1] === 'Z') {
      const originalValue = parent[parentPropertyName];
      if (originalValue instanceof Date) {
        return serializeDateFromDateJSON(value);
      }
    }
    const isLargeString = value.length >= 1024 && byteLengthOfChunk !== null;
    if (isLargeString && isWellFormedString(value)) {
      return serializeLargeTextString(request, value);
    }
    return escapeStringValue(value);
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return serializeNumber(value);
  }
  if (typeof value === 'undefined') {
    return serializeUndefined();
  }
  if (typeof value === 'function') {
    if (isClientReference(value)) {
      return serializeClientReference(request, parent, parentPropertyName, value as unknown);
    }
    if (isServerReference(value)) {
      return serializeServerReference(request, value as unknown);
    }
    if (request.temporaryReferences !== undefined) {
      const tempRef = resolveTemporaryReference(request.temporaryReferences, value);
      if (tempRef !== undefined) {
        return serializeTemporaryReference(request, tempRef);
      }
    }
    if (enableTaint) {
      throwIfTaintedObject(value);
    }
    if (isOpaqueTemporaryReference(value)) {
      throw new Error('Could not reference an opaque temporary reference. ' + 'This is likely due to misconfiguring the temporaryReferences options ' + 'on the server.');
    } else if (/^on[A-Z]/.test(parentPropertyName)) {
      throw new Error('Event handlers cannot be passed to Client Component props.' + describeObjectForErrorMessage(parent, parentPropertyName) + '\nIf you need interactivity, consider converting part of this to a Client Component.');
    } else {
      throw new Error('Functions cannot be passed directly to Client Components ' + 'unless you explicitly expose it by marking it with "use server". ' + 'Or maybe you meant to call this function rather than return it.' + describeObjectForErrorMessage(parent, parentPropertyName));
    }
  }
  if (typeof value === 'symbol') {
    const writtenSymbols = request.writtenSymbols;
    const existingId = writtenSymbols.get(value);
    if (existingId !== undefined) {
      return serializeByValueID(existingId);
    }
    const name: string = value.description;
    if (Symbol.for(name) !== value) {
      throw new Error('Only global symbols received from Symbol.for(...) can be passed to Client Components. ' + `The symbol Symbol.for(${value.description}) cannot be found among global symbols.` + describeObjectForErrorMessage(parent, parentPropertyName));
    }
    request.pendingChunks++;
    const symbolId = request.nextChunkId++;
    emitSymbolChunk(request, symbolId, name);
    writtenSymbols.set(value, symbolId);
    return serializeByValueID(symbolId);
  }
  if (typeof value === 'bigint') {
    if (enableTaint) {
      throwIfTaintedValue(value);
    }
    return serializeBigInt(value);
  }
  throw new Error(`Type ${typeof value} is not supported in Client Component props.` + describeObjectForErrorMessage(parent, parentPropertyName));
}
function logRecoverableError(request: Request, error: unknown, task: Task | null): string {
  const prevRequest = currentRequest;
  const prevUnit = currentUnit;
  currentRequest = null;
  currentUnit = null;
  let errorDigest;
  try {
    const onError = request.onError;
    if (supportsRequestStorage) {
      errorDigest = requestStorage.run(undefined, onError, error);
    } else {
      errorDigest = onError(error);
    }
  } finally {
    currentRequest = prevRequest;
    currentUnit = prevUnit;
  }
  if (errorDigest != null && typeof errorDigest !== 'string') {
    throw new Error(`onError returned something with a type other than "string". onError should return a string and may return null or undefined but must not return anything else. It received something of type "${typeof errorDigest}" instead`);
  }
  return errorDigest || '';
}
function fatalError(request: Request, error: unknown): void {
  const onFatalError = request.onFatalError;
  onFatalError(error);
  if (enableTaint) {
    cleanupTaintQueue(request);
  }
  if (request.destination !== null) {
    request.status = CLOSED;
    closeWithError(request.destination, error);
  } else {
    request.status = CLOSING;
    request.fatalError = error;
  }
  if (enableFlightTee) {
    const tee = request.tee;
    const teeDispatcher = request.teeDispatcher;
    if (tee !== null && teeDispatcher !== null) {
      request.tee = null;
      request.teeDispatcher = null;
      teeDispatcher.X(tee, error);
    }
  }
  const abortReason = new Error('The render was aborted due to a fatal error.', {
    cause: error
  });
  request.cacheController.abort(abortReason);
}
function serializeErrorValue(request: Request, error: Error): string {
  {
    return '$Z';
  }
}
function serializeDebugErrorValue(request: Request, counter: {
  objectLimit: number;
}, error: Error): string {
  {
    return '$Z';
  }
}
function queueRegularRow(request: Request, row: string): void {
  request.completedRegularChunks.push(stringToChunk(row));
  teeWireRow(request, row);
}
function queueImportRow(request: Request, row: string): void {
  request.completedImportChunks.push(stringToChunk(row));
  teeWireRow(request, row);
}
function queueErrorRow(request: Request, row: string): void {
  request.completedErrorChunks.push(stringToChunk(row));
  teeWireRow(request, row);
}
function queueDebugRow(request: Request, row: string): void {
  request.completedDebugChunks.push(stringToChunk(row));
  teeWireRow(request, row);
}
function queueAtomicPair(request: Request, debug: boolean, headerChunk: Chunk, contentChunk: Chunk | BinaryChunk): void {
  {
    if (enableFlightTee) {
      request.completedRegularChunkPairs++;
    }
    request.completedRegularChunks.push(NEXT_TWO_CHUNKS_ARE_ATOMIC, headerChunk, contentChunk);
  }
}
function emitErrorChunk(request: Request, id: number, digest: string, error: unknown, debug: boolean, owner: ReactComponentInfo | null | undefined): void {
  let errorInfo: ReactErrorInfo;
  {
    errorInfo = {
      digest
    };
  }
  const row = serializeRowHeader('E', id) + stringify(errorInfo) + '\n';
  {
    queueErrorRow(request, row);
  }
}
let importStringRequest: null | Request = null;
function importMetadataReplacer(key: string, value: unknown): unknown {
  if (typeof value === 'string') {
    const request = importStringRequest;
    if (request === null) {
      return escapeStringValue(value);
    }
    return serializeImportString(request, value);
  }
  return value;
}
function stringifyImportMetadataWithReplacer(request: Request, clientReferenceMetadata: ClientReferenceMetadata, debug: boolean): string {
  const prevRequest = importStringRequest;
  importStringRequest = request;
  try {
    return stringify(clientReferenceMetadata, importMetadataReplacer);
  } finally {
    importStringRequest = prevRequest;
  }
}
const MAX_IMPORT_METADATA_DEPTH = 16;
const NOT_PLAIN_IMPORT_METADATA = {};
function transformImportMetadata(request: Request, value: unknown, depth: number): unknown {
  switch (typeof value) {
    case 'string':
      return serializeImportString(request, value);
    case 'number':
    case 'boolean':
    case 'undefined':
      return value;
    case 'object':
      {
        if (value === null) {
          return null;
        }
        if (depth > MAX_IMPORT_METADATA_DEPTH) {
          return NOT_PLAIN_IMPORT_METADATA;
        }
        if (typeof (value as unknown).toJSON === 'function') {
          return NOT_PLAIN_IMPORT_METADATA;
        }
        if (isArray(value)) {
          const length = value.length;
          const copy: Array<unknown> = new Array(length);
          for (let i = 0; i < length; i++) {
            const element = value[i];
            if (typeof element === 'string') {
              copy[i] = serializeImportString(request, element);
              continue;
            }
            const child = transformImportMetadata(request, element, depth + 1);
            if (child === NOT_PLAIN_IMPORT_METADATA) {
              return NOT_PLAIN_IMPORT_METADATA;
            }
            copy[i] = child;
          }
          return copy;
        }
        const proto = getPrototypeOf(value);
        if (proto !== ObjectPrototype && proto !== null) {
          return NOT_PLAIN_IMPORT_METADATA;
        }
        const keys = Object.keys(value);
        const copy: {
          [key: string]: unknown;
        } = {};
        for (let i = 0; i < keys.length; i++) {
          const key = keys[i];
          if (key in ObjectPrototype) {
            return NOT_PLAIN_IMPORT_METADATA;
          }
          const element = (value as unknown)[key];
          if (typeof element === 'string') {
            copy[key] = serializeImportString(request, element);
            continue;
          }
          const child = transformImportMetadata(request, element, depth + 1);
          if (child === NOT_PLAIN_IMPORT_METADATA) {
            return NOT_PLAIN_IMPORT_METADATA;
          }
          copy[key] = child;
        }
        return copy;
      }
    default:
      return NOT_PLAIN_IMPORT_METADATA;
  }
}
function stringifyImportMetadata(request: Request, clientReferenceMetadata: ClientReferenceMetadata, debug: boolean): string {
  {
    const copy = transformImportMetadata(request, clientReferenceMetadata, 0);
    if (copy !== NOT_PLAIN_IMPORT_METADATA) {
      return stringify(copy);
    }
  }
  return stringifyImportMetadataWithReplacer(request, clientReferenceMetadata, debug);
}
function emitImportChunk(request: Request, id: number, json: string, debug: boolean): void {
  const row = serializeRowHeader('I', id) + json + '\n';
  {
    queueImportRow(request, row);
  }
}
function emitHintChunk<Code extends HintCode>(request: Request, code: Code, model: HintModel<Code>): void {
  const json: string = stringify(model);
  const row = ':H' + code + json + '\n';
  request.completedHintChunks.push(stringToChunk(row));
  teeWireRow(request, row);
}
function emitLedgerChunk(request: Request, row: string): void {
  request.completedLedgerChunks.push(stringToChunk(row));
  teeWireRow(request, row);
}
function ensureLedgerDeclared(request: Request, ledgers: RequestLedgers, type: Ledger<never>): number {
  let declarations = ledgers.declarations;
  if (declarations === null) {
    ledgers.declarations = declarations = new Map();
  }
  let id = declarations.get(type);
  if (id === undefined) {
    id = request.nextChunkId++;
    declarations.set(type, id);
    emitLedgerChunk(request, serializeRowHeader('K', id) + type.kind + '\n');
  }
  return id;
}
function declareLedgerTotal(request: Request, ledgers: RequestLedgers, type: Ledger<never>): number {
  const typeId = ensureLedgerDeclared(request, ledgers, type);
  const id = request.nextChunkId++;
  emitLedgerChunk(request, serializeRowHeader('Y', id) + typeId.toString(16) + '\n');
  return id;
}
function ensureLedgerTotalDeclared(request: Request, ledgers: RequestLedgers, total: LedgerTotal): number {
  if (!supportsRequestStorage) {
    throw new Error('Cannot render captured ledgers because this Server Components ' + 'renderer has no async context. Use a Node or Edge Server ' + 'Components entry point.');
  }
  let declarations = ledgers.declarations;
  if (declarations === null) {
    ledgers.declarations = declarations = new Map();
  }
  let id = declarations.get(total);
  if (id === undefined) {
    id = declareLedgerTotal(request, ledgers, total.type);
    declarations.set(total, id);
  }
  return id;
}
function serializeLedgerEntry(entry: unknown): LedgerEntryWireForm {
  switch (typeof entry) {
    case 'string':
      if (enableTaint) {
        throwIfTaintedValue(entry);
      }
      return escapeStringValue(entry);
    case 'number':
      return serializeNumber(entry);
    case 'bigint':
      if (enableTaint) {
        throwIfTaintedValue(entry);
      }
      return serializeBigInt(entry);
    case 'symbol':
      {
        const name = Symbol.keyFor(entry);
        if (name != null) {
          return serializeSymbolReference(name);
        }
      }
    case 'undefined':
      return serializeUndefined();
    case 'boolean':
      return entry;
    default:
      return null;
  }
}
function emitUnitDeclaration(request: Request, unit: Unit): void {
  unit.declared = true;
  const creator = unit.creator;
  let totalIds = '';
  const totals = unit.totals;
  if (totals !== null) {
    for (let i = 0; i < totals.length; i++) {
      totalIds += ',"' + totals[i].toString(16) + '"';
    }
  }
  emitLedgerChunk(request, serializeRowHeader('Q', unit.id) + (creator === null ? '[null,[' : '["' + creator.id.toString(16) + '",[') + totalIds.slice(1) + ']]\n');
}
function declareUnit(request: Request, unit: Unit): void {
  if (unit.declared) {
    return;
  }
  const undeclared: Array<Unit> = [unit];
  let ancestor = unit.creator;
  while (ancestor !== null && !ancestor.declared) {
    undeclared.push(ancestor);
    ancestor = ancestor.creator;
  }
  for (let i = undeclared.length - 1; i >= 0; i--) {
    emitUnitDeclaration(request, undeclared[i]);
  }
}
function emitLedgerDeltas(request: Request, ledgers: RequestLedgers, unit: Unit, dirtyDeltas: Map<Ledger<never>, LedgerCell>): void {
  dirtyDeltas.forEach((cell, type) => {
    let delta: LedgerDelta;
    switch (cell.kind) {
      case BIT_LEDGER:
        delta = 1;
        break;
      case MASK_LEDGER:
        delta = serializeNumber(cell.state);
        break;
      case MIN_LEDGER:
      case MAX_LEDGER:
        {
          const state = cell.state;
          if (state === null) {
            return;
          }
          delta = serializeNumber(state);
          break;
        }
      default:
        {
          const entries: Array<LedgerEntryWireForm> = [];
          cell.state.forEach(entry => {
            entries.push(serializeLedgerEntry(entry));
          });
          delta = entries;
        }
    }
    const typeId = ensureLedgerDeclared(request, ledgers, type);
    const row: LedgerDeltaRow = [typeId.toString(16), delta];
    emitLedgerChunk(request, serializeRowHeader('Z', unit.id) + stringify(row) + '\n');
  });
}
function emitUnitReferences(request: Request, unit: Unit, pending: number | Set<number>): void {
  let references;
  if (typeof pending === 'number') {
    references = '"' + pending.toString(16) + '"';
  } else {
    references = '';
    pending.forEach(row => {
      references += ',"' + row.toString(16) + '"';
    });
    references = references.slice(1);
  }
  emitLedgerChunk(request, serializeRowHeader('F', unit.id) + '[' + references + ']\n');
}
function completeForwardedLedgerTotal(forwarded: ForwardedTotal): void {
  const source = forwarded.source;
  const reduced = readLedgerTotal(source);
  const carrier = forwarded.carrier;
  const emitted = forwarded.emitted;
  switch (reduced.kind) {
    case BIT_LEDGER:
      if (reduced.state && accumulateLedgerEntry(emitted, true)) {
        writeLedgerEntry(carrier, source.type, true);
      }
      break;
    case MASK_LEDGER:
      if (accumulateLedgerEntry(emitted, reduced.state)) {
        writeLedgerEntry(carrier, source.type, reduced.state);
      }
      break;
    case MIN_LEDGER:
    case MAX_LEDGER:
      {
        const state = reduced.state;
        if (state !== null && accumulateLedgerEntry(emitted, state)) {
          writeLedgerEntry(carrier, source.type, state);
        }
        break;
      }
    default:
      {
        let entries = source.entries;
        if (entries === null) {
          source.entries = entries = Array.from(reduced.state);
        }
        for (let i = forwarded.emittedEntries; i < entries.length; i++) {
          writeLedgerEntry(carrier, source.type, entries[i]);
        }
        forwarded.emittedEntries = entries.length;
      }
  }
}
function completeLedgerWork(request: Request): void {
  const ledgers = request.ledgers;
  if (ledgers === null) {
    return;
  }
  if (ledgers.declarations === null) {
    return;
  }
  const forwardedTotals = ledgers.forwardedTotals;
  if (forwardedTotals !== null) {
    let pending = 0;
    for (let i = 0; i < forwardedTotals.length; i++) {
      const forwarded = forwardedTotals[i];
      completeForwardedLedgerTotal(forwarded);
      if (forwarded.source.graph !== null) {
        forwardedTotals[pending++] = forwarded;
      }
    }
    forwardedTotals.length = pending;
    if (pending === 0) {
      ledgers.forwardedTotals = null;
    }
  }
  const dirtyUnits = ledgers.dirtyUnits;
  try {
    for (let i = 0; i < dirtyUnits.length; i++) {
      const unit = dirtyUnits[i];
      declareUnit(request, unit);
      const dirtyDeltas = unit.dirtyDeltas;
      if (dirtyDeltas !== null) {
        emitLedgerDeltas(request, ledgers, unit, dirtyDeltas);
        unit.dirtyDeltas = null;
      }
      const dirtyReferences = unit.dirtyReferences;
      if (dirtyReferences !== null) {
        emitUnitReferences(request, unit, dirtyReferences);
        unit.dirtyReferences = null;
      }
    }
  } catch (error) {
    dirtyUnits.length = 0;
    logRecoverableError(request, error, null);
    fatalError(request, error);
    return;
  }
  dirtyUnits.length = 0;
}
function serializeLedgerTotal(request: Request, total: LedgerTotal | DecodedLedgerTotal): ReactJSONValue {
  if (enableTaint) {
    throwIfTaintedObject(total);
  }
  const decoded: DecodedLedgerTotal = total as unknown;
  const source = decoded.total;
  if (source === undefined) {
    const ledgers = ensureRequestLedgers(request);
    const id = ensureLedgerTotalDeclared(request, ledgers, total as unknown);
    return '$y' + id.toString(16);
  }
  const existing = request.writtenObjects.get(decoded);
  if (existing !== undefined && existing.reference[1] === 'y') {
    return existing.reference;
  }
  const ledgers = ensureRequestLedgers(request);
  let forwardedTotals = ledgers.forwardedTotals;
  if (forwardedTotals === null) {
    ledgers.forwardedTotals = forwardedTotals = [];
  }
  const id = declareLedgerTotal(request, ledgers, source.type);
  const unit = createUnit(request, currentUnitForRequest(request), request.nextChunkId++);
  unit.totals = [id];
  declareUnit(request, unit);
  forwardedTotals.push({
    source,
    carrier: unit,
    emitted: createLedgerCell(source.type),
    emittedEntries: 0
  });
  const reference = '$y' + id.toString(16);
  writeToDedupeMap(request, decoded, unit.id, reference);
  return reference;
}
function emitSymbolChunk(request: Request, id: number, name: string): void {
  const symbolReference = serializeSymbolReference(name);
  queueImportRow(request, encodeReferenceRow(id, symbolReference));
}
function emitModelChunk(request: Request, id: number, json: string): void {
  teeWireRow(request, pushModelChunk(request, id, json));
}
function pushModelChunk(request: Request, id: number, json: string): string {
  const row = id.toString(16) + ':' + json + '\n';
  request.completedRegularChunks.push(stringToChunk(row));
  return row;
}
function emitDebugHaltChunk(request: Request, id: number): void {
  {
    throw new Error('emitDebugHaltChunk should never be called in production mode. This is a bug in React.');
  }
  queueDebugRow(request, id.toString(16) + ':\n');
}
function emitDebugChunk(request: Request, id: number, debugInfo: ReactDebugInfoEntry): void {
  {
    throw new Error('emitDebugChunk should never be called in production mode. This is a bug in React.');
  }
  const json: string = serializeDebugModel(request, 500, debugInfo);
  if (request.debugDestination !== null) {
    if (json[0] === '"' && json[1] === '$') {
      const row = serializeRowHeader('D', id) + json + '\n';
      queueRegularRow(request, row);
    } else {
      const outlinedId = request.nextChunkId++;
      const debugRow = outlinedId.toString(16) + ':' + json + '\n';
      request.pendingDebugChunks++;
      queueDebugRow(request, debugRow);
      const row = serializeRowHeader('D', id) + '"$' + outlinedId.toString(16) + '"\n';
      queueRegularRow(request, row);
    }
  } else {
    const row = serializeRowHeader('D', id) + json + '\n';
    queueRegularRow(request, row);
  }
}
function outlineComponentInfo(request: Request, componentInfo: ReactComponentInfo): string {
  {
    throw new Error('outlineComponentInfo should never be called in production mode. This is a bug in React.');
  }
  const existingRef = request.writtenDebugObjects.get(componentInfo);
  if (existingRef !== undefined) {
    return existingRef;
  }
  if (componentInfo.owner != null) {
    outlineComponentInfo(request, componentInfo.owner);
  }
  let objectLimit = 10;
  if (componentInfo.stack != null) {
    objectLimit += componentInfo.stack.length;
  }
  const counter = {
    objectLimit
  };
  const componentDebugInfo: Omit<ReactComponentInfo, "debugTask" | "debugStack"> = {
    name: componentInfo.name,
    key: componentInfo.key
  };
  if (componentInfo.env != null) {
    componentDebugInfo.env = componentInfo.env;
  }
  if (componentInfo.owner != null) {
    componentDebugInfo.owner = componentInfo.owner;
  }
  if (componentInfo.stack == null && componentInfo.debugStack != null) {
    componentDebugInfo.stack = filterStackTrace(request, parseStackTrace(componentInfo.debugStack, 1));
  } else if (componentInfo.stack != null) {
    componentDebugInfo.stack = componentInfo.stack;
  }
  componentDebugInfo.props = componentInfo.props;
  const id = outlineDebugModel(request, counter, componentDebugInfo);
  const ref = serializeByValueID(id);
  request.writtenDebugObjects.set(componentInfo, ref);
  writeToDedupeMap(request, componentInfo, id, ref);
  return ref;
}
function emitIOInfoChunk(request: Request, id: number, name: string, start: number, end: number, value: Promise<unknown> | null | undefined, env: string | null | undefined, owner: ReactComponentInfo | null | undefined, stack: ReactStackTrace | null | undefined): void {
  {
    throw new Error('emitIOInfoChunk should never be called in production mode. This is a bug in React.');
  }
  let objectLimit = 10;
  if (stack) {
    objectLimit += stack.length;
  }
  const relativeStartTimestamp = start - request.timeOrigin;
  const relativeEndTimestamp = end - request.timeOrigin;
  const debugIOInfo: Omit<ReactIOInfo, "debugTask" | "debugStack"> = {
    name: name,
    start: relativeStartTimestamp,
    end: relativeEndTimestamp
  };
  if (env != null) {
    debugIOInfo.env = env;
  }
  if (stack != null) {
    debugIOInfo.stack = stack;
  }
  if (owner != null) {
    debugIOInfo.owner = owner;
  }
  if (value !== undefined) {
    debugIOInfo.value = value;
  }
  const json: string = serializeDebugModel(request, objectLimit, debugIOInfo);
  queueDebugRow(request, id.toString(16) + ':J' + json + '\n');
}
function outlineIOInfo(request: Request, ioInfo: ReactIOInfo): void {
  if (request.writtenObjects.has(ioInfo)) {
    return;
  }
  request.pendingDebugChunks++;
  const id = request.nextChunkId++;
  const owner = ioInfo.owner;
  if (owner != null) {
    outlineComponentInfo(request, owner);
  }
  let debugStack;
  if (ioInfo.stack == null && ioInfo.debugStack != null) {
    debugStack = filterStackTrace(request, parseStackTrace(ioInfo.debugStack, 1));
  } else {
    debugStack = ioInfo.stack;
  }
  let env = ioInfo.env;
  if (env == null) {
    env = (0, request.environmentName)();
  }
  emitIOInfoChunk(request, id, ioInfo.name, ioInfo.start, ioInfo.end, ioInfo.value, env, owner, debugStack);
  request.writtenDebugObjects.set(ioInfo, serializeByValueID(id));
}
function serializeIONode(request: Request, ioNode: IONode | PromiseNode | UnresolvedPromiseNode, promiseRef: null | WeakRef<Promise<unknown>>): string {
  const existingRef = request.writtenDebugObjects.get(ioNode);
  if (existingRef !== undefined) {
    return existingRef;
  }
  let stack = null;
  let name = '';
  if (ioNode.promise !== null) {
    const promise = ioNode.promise.deref();
    if (promise !== undefined && typeof promise.displayName === 'string') {
      name = promise.displayName;
    }
  }
  if (ioNode.stack !== null) {
    const fullStack = stripLeadingPromiseCreationFrames(ioNode.stack);
    stack = filterStackTrace(request, fullStack);
    if (name === '') {
      name = findCalledFunctionNameFromStackTrace(request, fullStack);
      if (name.startsWith('Window.')) {
        name = name.slice(7);
      } else if (name.startsWith('<anonymous>.')) {
        name = name.slice('<anonymous>.'.length);
      }
    }
  }
  const owner = ioNode.owner;
  if (owner != null) {
    outlineComponentInfo(request, owner);
  }
  let value: void | Promise<unknown> = undefined;
  if (promiseRef !== null) {
    value = promiseRef.deref();
  }
  const env = (0, request.environmentName)();
  const endTime = ioNode.tag === UNRESOLVED_PROMISE_NODE ? request.abortTime : ioNode.end;
  request.pendingDebugChunks++;
  const id = request.nextChunkId++;
  emitIOInfoChunk(request, id, name, ioNode.start, endTime, value, env, owner, stack);
  const ref = serializeByValueID(id);
  request.writtenDebugObjects.set(ioNode, ref);
  return ref;
}
function emitTypedArrayChunk(request: Request, id: number, tag: string, typedArray: $ArrayBufferView, debug: boolean): void {
  let view = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
  let copied = false;
  if (enableFlightTee && request.tee !== null) {
    view = view.slice();
    copied = true;
  }
  if (enableTaint) {
    if (TaintRegistryByteLengths.has(view.byteLength)) {
      if (!copied) {
        view = view.slice();
      }
      const tainted = TaintRegistryValues.get(binaryToComparableString(view));
      if (tainted !== undefined) {
        throwTaintViolation(tainted.message);
      }
    }
  }
  if (debug) {
    request.pendingDebugChunks++;
  } else {
    request.pendingChunks++;
  }
  const binaryChunk = typedArrayToBinaryChunk(view);
  const binaryLength = byteLengthOfBinaryChunk(binaryChunk);
  const row = id.toString(16) + ':' + tag + binaryLength.toString(16) + ',';
  const headerChunk = stringToChunk(row);
  queueAtomicPair(request, debug, headerChunk, binaryChunk);
  if (enableFlightTee) {
    const tee = request.tee;
    const teeDispatcher = request.teeDispatcher;
    if (tee !== null && teeDispatcher !== null) {
      teeDispatcher.y(tee, id, tag.charCodeAt(0), view);
    }
  }
}
function emitTextChunk(request: Request, id: number, text: string, debug: boolean): void {
  if (byteLengthOfChunk === null) {
    throw new Error('Existence of byteLengthOfChunk should have already been checked. This is a bug in React.');
  }
  if (debug) {
    request.pendingDebugChunks++;
  } else {
    request.pendingChunks++;
  }
  const textChunk = stringToChunk(text);
  const binaryLength = byteLengthOfChunk(textChunk);
  const row = id.toString(16) + ':T' + binaryLength.toString(16) + ',';
  const headerChunk = stringToChunk(row);
  queueAtomicPair(request, debug, headerChunk, textChunk);
  if (enableFlightTee) {
    const tee = request.tee;
    const teeDispatcher = request.teeDispatcher;
    if (tee !== null && teeDispatcher !== null) {
      teeDispatcher.t(tee, id, text);
    }
  }
}
function serializeEval(source: string): string {
  {
    throw new Error('serializeEval should never be called in production mode. This is a bug in React.');
  }
  return '$E' + source;
}
const CONSTRUCTOR_MARKER: symbol = null as unknown;
let debugModelRoot: unknown = null;
let debugNoOutline: unknown = null;
function renderDebugModel(request: Request, counter: {
  objectLimit: number;
}, parent: {
  [propertyName: string | number]: ReactClientValue;
} | ReactClientValue[], parentPropertyName: string, value: ReactClientValue): ReactJSONValue {
  if (value === null) {
    return null;
  }
  if (value === REACT_ELEMENT_TYPE) {
    return '$';
  }
  if (typeof value === 'object') {
    if (enableFlightLedgers && value.$$typeof === REACT_LEDGER_TOTAL_TYPE) {
      return '$Y';
    }
    if (isClientReference(value)) {
      return serializeDebugClientReference(request, parent, parentPropertyName, value as unknown);
    }
    if (value.$$typeof === CONSTRUCTOR_MARKER) {
      const constructor: unknown = (value as unknown).constructor;
      let ref = request.writtenDebugObjects.get(constructor);
      if (ref === undefined) {
        const id = outlineDebugModel(request, counter, constructor);
        ref = serializeByValueID(id);
      }
      return '$P' + ref.slice(1);
    }
    if (request.temporaryReferences !== undefined) {
      const tempRef = resolveTemporaryReference(request.temporaryReferences, value);
      if (tempRef !== undefined) {
        return serializeTemporaryReference(request, tempRef);
      }
    }
    const writtenDebugObjects = request.writtenDebugObjects;
    const existingDebugReference = writtenDebugObjects.get(value);
    if (existingDebugReference !== undefined) {
      if (debugModelRoot === value) {
        debugModelRoot = null;
      } else {
        return existingDebugReference;
      }
    } else if (parentPropertyName.indexOf(':') === -1) {
      const parentReference = writtenDebugObjects.get(parent);
      if (parentReference !== undefined) {
        if (counter.objectLimit <= 0 && !doNotLimit.has(value)) {
          return serializeDeferredObject(request, value);
        }
        let propertyName = parentPropertyName;
        if (isArray(parent) && parent[0] === REACT_ELEMENT_TYPE) {
          switch (parentPropertyName) {
            case '1':
              propertyName = 'type';
              break;
            case '2':
              propertyName = 'key';
              break;
            case '3':
              propertyName = 'props';
              break;
            case '4':
              propertyName = '_owner';
              break;
          }
        }
        writtenDebugObjects.set(value, parentReference + ':' + propertyName);
      } else if (debugNoOutline !== value) {
        if (typeof value.then === 'function') {
          const thenable: Thenable<unknown> = value as unknown;
          return serializeDebugThenable(request, counter, thenable);
        } else {
          const outlinedId = outlineDebugModel(request, counter, value);
          return serializeByValueID(outlinedId);
        }
      }
    }
    const writtenObjects = request.writtenObjects;
    const existingEntry = writtenObjects.get(value);
    if (existingEntry !== undefined) {
      return existingEntry.reference;
    }
    if (counter.objectLimit <= 0 && !doNotLimit.has(value)) {
      return serializeDeferredObject(request, value);
    }
    counter.objectLimit--;
    const deferredDebugObjects = request.deferredDebugObjects;
    if (deferredDebugObjects !== null) {
      const deferredId = deferredDebugObjects.existing.get(value);
      if (deferredId !== undefined) {
        deferredDebugObjects.existing.delete(value);
        deferredDebugObjects.retained.delete(deferredId);
        emitOutlinedDebugModelChunk(request, deferredId, counter, value);
        return serializeByValueID(deferredId);
      }
    }
    switch ((value as unknown).$$typeof) {
      case REACT_ELEMENT_TYPE:
        {
          const element: ReactElement = value as unknown;
          if (element._owner != null) {
            outlineComponentInfo(request, element._owner);
          }
          if (typeof element.type === 'object' && element.type !== null) {
            doNotLimit.add(element.type);
          }
          if (typeof element.key === 'object' && element.key !== null) {
            doNotLimit.add(element.key);
          }
          doNotLimit.add(element.props);
          if (element._owner !== null) {
            doNotLimit.add(element._owner);
          }
          let debugStack: null | ReactStackTrace = null;
          if (element._debugStack != null) {
            debugStack = filterStackTrace(request, parseStackTrace(element._debugStack, 1));
            doNotLimit.add(debugStack);
            for (let i = 0; i < debugStack.length; i++) {
              doNotLimit.add(debugStack[i]);
            }
          }
          return [REACT_ELEMENT_TYPE, element.type, element.key, element.props, element._owner, debugStack, element._store.validated];
        }
      case REACT_LAZY_TYPE:
        {
          const lazy: LazyComponent<unknown, unknown> = value as unknown;
          const payload = lazy._payload;
          if (payload !== null && typeof payload === 'object') {
            switch (payload._status) {
              case -1:
              case 0:
                break;
              case 1:
                {
                  const id = outlineDebugModel(request, counter, payload._result);
                  return serializeLazyID(id);
                }
              case 2:
                {
                  const digest = '';
                  const id = request.nextChunkId++;
                  emitErrorChunk(request, id, digest, payload._result, true, null);
                  return serializeLazyID(id);
                }
            }
            switch (payload.status) {
              case 'pending':
              case 'blocked':
              case 'resolved_model':
                break;
              case 'resolved_module':
                break;
              case 'fulfilled':
                {
                  const id = outlineDebugModel(request, counter, payload.value);
                  return serializeLazyID(id);
                }
              case 'rejected':
                {
                  const digest = '';
                  const id = request.nextChunkId++;
                  emitErrorChunk(request, id, digest, payload.reason, true, null);
                  return serializeLazyID(id);
                }
            }
          }
          request.pendingDebugChunks++;
          const id = request.nextChunkId++;
          emitDebugHaltChunk(request, id);
          return serializeLazyID(id);
        }
    }
    if (typeof value.then === 'function') {
      const thenable: Thenable<unknown> = value as unknown;
      return serializeDebugThenable(request, counter, thenable);
    }
    if (isArray(value)) {
      if (value.length > 200 && !doNotLimit.has(value)) {
        return serializeDeferredObject(request, value);
      }
      return value;
    }
    if (value instanceof Date) {
      return serializeDate(value);
    }
    if (value instanceof Map) {
      return serializeDebugMap(request, counter, value);
    }
    if (value instanceof Set) {
      return serializeDebugSet(request, counter, value);
    }
    if (typeof FormData === 'function' && value instanceof FormData) {
      return serializeDebugFormData(request, value);
    }
    if (value instanceof Error) {
      return serializeDebugErrorValue(request, counter, value);
    }
    if (value instanceof ArrayBuffer) {
      return serializeDebugTypedArray(request, 'A', new Uint8Array(value));
    }
    if (value instanceof Int8Array) {
      return serializeDebugTypedArray(request, 'O', value);
    }
    if (value instanceof Uint8Array) {
      return serializeDebugTypedArray(request, 'o', value);
    }
    if (value instanceof Uint8ClampedArray) {
      return serializeDebugTypedArray(request, 'U', value);
    }
    if (value instanceof Int16Array) {
      return serializeDebugTypedArray(request, 'S', value);
    }
    if (value instanceof Uint16Array) {
      return serializeDebugTypedArray(request, 's', value);
    }
    if (value instanceof Int32Array) {
      return serializeDebugTypedArray(request, 'L', value);
    }
    if (value instanceof Uint32Array) {
      return serializeDebugTypedArray(request, 'l', value);
    }
    if (value instanceof Float32Array) {
      return serializeDebugTypedArray(request, 'G', value);
    }
    if (value instanceof Float64Array) {
      return serializeDebugTypedArray(request, 'g', value);
    }
    if (value instanceof BigInt64Array) {
      return serializeDebugTypedArray(request, 'M', value);
    }
    if (value instanceof BigUint64Array) {
      return serializeDebugTypedArray(request, 'm', value);
    }
    if (value instanceof DataView) {
      return serializeDebugTypedArray(request, 'V', value);
    }
    if (typeof Blob === 'function' && value instanceof Blob) {
      return serializeDebugBlob(request, value);
    }
    const iteratorFn = getIteratorFn(value);
    if (iteratorFn) {
      return Array.from(value as unknown);
    }
    const proto = getPrototypeOf(value);
    if (proto !== ObjectPrototype && proto !== null) {
      const object: unknown = value;
      const instanceDescription: unknown = Object.create(null);
      for (const propName in object) {
        if (hasOwnProperty.call(value, propName) || isGetter(proto, propName)) {
          instanceDescription[propName] = object[propName];
        }
      }
      const constructor = proto.constructor;
      if (typeof constructor === 'function' && constructor.prototype === proto) {
        if (hasOwnProperty.call(object, '') || isGetter(proto, '')) {} else {
          instanceDescription[''] = {
            $$typeof: CONSTRUCTOR_MARKER,
            constructor: constructor
          };
        }
      }
      return instanceDescription;
    }
    return value;
  }
  if (typeof value === 'string') {
    if (value.length > 1000000) {
      return 'This string of length ' + value.length + ' has been omitted by React to avoid sending too much data from the ' + 'server.';
    }
    if (value.length >= 1024) {
      if (counter.objectLimit <= 0) {
        return serializeDeferredObject(request, value);
      }
      counter.objectLimit--;
      if (isWellFormedString(value)) {
        return serializeDebugLargeTextString(request, value);
      }
    }
    return escapeStringValue(value);
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return serializeNumber(value);
  }
  if (typeof value === 'undefined') {
    return serializeUndefined();
  }
  if (typeof value === 'function') {
    if (isClientReference(value)) {
      return serializeDebugClientReference(request, parent, parentPropertyName, value as unknown);
    }
    if (request.temporaryReferences !== undefined) {
      const tempRef = resolveTemporaryReference(request.temporaryReferences, value);
      if (tempRef !== undefined) {
        return serializeTemporaryReference(request, tempRef);
      }
    }
    const writtenDebugObjects = request.writtenDebugObjects;
    const existingReference = writtenDebugObjects.get(value);
    if (existingReference !== undefined) {
      return existingReference;
    }
    const functionBody: string = Function.prototype.toString.call(value);
    const name = value.name;
    const serializedValue = serializeEval(typeof name === 'string' ? 'Object.defineProperty(' + functionBody + ',"name",{value:' + JSON.stringify(name) + '})' : '(' + functionBody + ')');
    request.pendingDebugChunks++;
    const id = request.nextChunkId++;
    queueDebugRow(request, encodeReferenceRow(id, serializedValue));
    const reference = serializeByValueID(id);
    writtenDebugObjects.set(value, reference);
    return reference;
  }
  if (typeof value === 'symbol') {
    const writtenSymbols = request.writtenSymbols;
    const existingId = writtenSymbols.get(value);
    if (existingId !== undefined) {
      return serializeByValueID(existingId);
    }
    const name: string = value.description;
    request.pendingChunks++;
    const symbolId = request.nextChunkId++;
    emitSymbolChunk(request, symbolId, name);
    return serializeByValueID(symbolId);
  }
  if (typeof value === 'bigint') {
    return serializeBigInt(value);
  }
  return 'unknown type ' + typeof value;
}
function serializeDebugModel(request: Request, objectLimit: number, model: unknown): string {
  const counter = {
    objectLimit: objectLimit
  };
  function replacer(parentPropertyName: string, value: ReactClientValue): ReactJSONValue {
    try {
      const originalValue = this[parentPropertyName];
      return renderDebugModel(request, counter, this, parentPropertyName, originalValue);
    } catch (x) {
      return 'Unknown Value: React could not send it from the server.\n' + x.message;
    }
  }
  const prevNoOutline = debugNoOutline;
  debugNoOutline = model;
  try {
    return stringify(model, replacer) as string;
  } catch (x) {
    return stringify('Unknown Value: React could not send it from the server.\n' + x.message) as string;
  } finally {
    debugNoOutline = prevNoOutline;
  }
}
function emitOutlinedDebugModelChunk(request: Request, id: number, counter: {
  objectLimit: number;
}, model: ReactClientValue): void {
  {
    throw new Error('emitOutlinedDebugModel should never be called in production mode. This is a bug in React.');
  }
  if (typeof model === 'object' && model !== null) {
    doNotLimit.add(model);
  }
  function replacer(parentPropertyName: string, value: ReactClientValue): ReactJSONValue {
    try {
      const originalValue = this[parentPropertyName];
      return renderDebugModel(request, counter, this, parentPropertyName, originalValue);
    } catch (x) {
      return 'Unknown Value: React could not send it from the server.\n' + x.message;
    }
  }
  const prevModelRoot = debugModelRoot;
  debugModelRoot = model;
  if (typeof model === 'object' && model !== null) {
    request.writtenDebugObjects.set(model, serializeByValueID(id));
  }
  let json: string;
  try {
    json = stringify(model, replacer) as string;
  } catch (x) {
    json = stringify('Unknown Value: React could not send it from the server.\n' + x.message) as string;
  } finally {
    debugModelRoot = prevModelRoot;
  }
  queueDebugRow(request, id.toString(16) + ':' + json + '\n');
}
function outlineDebugModel(request: Request, counter: {
  objectLimit: number;
}, model: ReactClientValue): number {
  {
    throw new Error('outlineDebugModel should never be called in production mode. This is a bug in React.');
  }
  const id = request.nextChunkId++;
  request.pendingDebugChunks++;
  emitOutlinedDebugModelChunk(request, id, counter, model);
  return id;
}
function emitConsoleChunk(request: Request, methodName: string, owner: null | ReactComponentInfo, env: string, stackTrace: ReactStackTrace, args: Array<unknown>): void {
  {
    throw new Error('emitConsoleChunk should never be called in production mode. This is a bug in React.');
  }
  if (owner != null) {
    outlineComponentInfo(request, owner);
  }
  const payload = [methodName, stackTrace, owner, env];
  payload.push.apply(payload, args);
  const objectLimit = request.deferredDebugObjects === null ? 500 : 10;
  let json = serializeDebugModel(request, objectLimit + stackTrace.length, payload);
  if (json[0] !== '[') {
    json = serializeDebugModel(request, 10 + stackTrace.length, [methodName, stackTrace, owner, env, 'Unknown Value: React could not send it from the server.']);
  }
  const row = ':W' + json + '\n';
  if (enableFlightTee && request.tee !== null) {
    const prevRequest = requestEmittingConsoleToTee;
    requestEmittingConsoleToTee = request;
    try {
      queueDebugRow(request, row);
    } finally {
      requestEmittingConsoleToTee = prevRequest;
    }
  } else {
    queueDebugRow(request, row);
  }
}
function emitTimeOriginChunk(request: Request, timeOrigin: number): void {
  request.pendingDebugChunks++;
  queueDebugRow(request, serializeTimeOriginRow(timeOrigin));
}
function serializeTimeOriginRow(timeOrigin: number): string {
  return ':N' + timeOrigin + '\n';
}
function forwardDebugInfo(request: Request, task: Task, debugInfo: ReactDebugInfo) {
  const id = task.id;
  for (let i = 0; i < debugInfo.length; i++) {
    const info = debugInfo[i];
    if (typeof info.time === 'number') {
      markOperationEndTime(request, task, info.time);
    } else {
      if (typeof info.name === 'string') {
        outlineComponentInfo(request, info as unknown);
        request.pendingChunks++;
        emitDebugChunk(request, id, info);
      } else if (info.awaited) {
        const ioInfo = info.awaited;
        if (ioInfo.end <= request.timeOrigin) {} else {
          outlineIOInfo(request, ioInfo);
          if (info.owner != null) {
            outlineComponentInfo(request, info.owner);
          }
          let debugStack;
          if (info.stack == null && info.debugStack != null) {
            debugStack = filterStackTrace(request, parseStackTrace(info.debugStack, 1));
          } else {
            debugStack = info.stack;
          }
          const debugAsyncInfo: Omit<ReactAsyncInfo, "debugTask" | "debugStack"> = {
            awaited: ioInfo
          };
          if (info.env != null) {
            debugAsyncInfo.env = info.env;
          } else {
            debugAsyncInfo.env = (0, request.environmentName)();
          }
          if (info.owner != null) {
            debugAsyncInfo.owner = info.owner;
          }
          if (debugStack != null) {
            debugAsyncInfo.stack = debugStack;
          }
          request.pendingChunks++;
          emitDebugChunk(request, id, debugAsyncInfo);
        }
      } else {
        request.pendingChunks++;
        emitDebugChunk(request, id, info);
      }
    }
  }
}
function forwardDebugInfoFromThenable(request: Request, task: Task, thenable: Thenable<unknown>, owner: null | ReactComponentInfo, stack: null | Error): void {
  let debugInfo: ReactDebugInfo | null | undefined;
  if (enableProfilerTimer) {
    const sequence = getAsyncSequenceFromPromise(thenable);
    if (sequence !== null) {
      emitAsyncSequence(request, task, sequence, debugInfo, owner, stack);
    }
  }
}
function forwardDebugInfoFromCurrentContext(request: Request, task: Task, thenable: Thenable<unknown>): void {
  let debugInfo: ReactDebugInfo | null | undefined;
  if (enableProfilerTimer) {
    const sequence = getCurrentAsyncSequence();
    if (sequence !== null) {
      emitAsyncSequence(request, task, sequence, debugInfo, null, null);
    }
  }
}
function forwardDebugInfoFromAbortedTask(request: Request, task: Task): void {
  const model: unknown = task.model;
  if (typeof model !== 'object' || model === null) {
    return;
  }
  let debugInfo: ReactDebugInfo | null | undefined;
  if (enableProfilerTimer) {
    let thenable: null | Thenable<unknown> = null;
    if (typeof model.then === 'function') {
      thenable = model as unknown;
    } else if (model.$$typeof === REACT_LAZY_TYPE) {
      const payload = model._payload;
      if (typeof payload.then === 'function') {
        thenable = payload;
      }
    }
    if (thenable !== null) {
      const sequence = getAsyncSequenceFromPromise(thenable);
      if (sequence !== null) {
        let node = sequence;
        while (node.tag === UNRESOLVED_AWAIT_NODE && node.awaited !== null) {
          node = node.awaited;
        }
        if (node.tag === UNRESOLVED_PROMISE_NODE) {
          serializeIONode(request, node, null);
          request.pendingChunks++;
          const env = (0, request.environmentName)();
          const asyncInfo: ReactAsyncInfo = {
            awaited: node as unknown as ReactIOInfo,
            env: env
          };
          advanceTaskTime(request, task, task.time);
          emitDebugChunk(request, task.id, asyncInfo);
        } else {
          emitAsyncSequence(request, task, sequence, debugInfo, null, null);
        }
      }
    }
  }
}
function emitTimingChunk(request: Request, id: number, timestamp: number): void {
  if (!enableProfilerTimer || !enableComponentPerformanceTrack) {
    return;
  }
  request.pendingChunks++;
  const relativeTimestamp = timestamp - request.timeOrigin;
  const json = '{"time":' + relativeTimestamp + '}';
  if (request.debugDestination !== null) {
    const outlinedId = request.nextChunkId++;
    const debugRow = outlinedId.toString(16) + ':' + json + '\n';
    request.pendingDebugChunks++;
    queueDebugRow(request, debugRow);
    const row = serializeRowHeader('D', id) + '"$' + outlinedId.toString(16) + '"\n';
    queueRegularRow(request, row);
  } else {
    const row = serializeRowHeader('D', id) + json + '\n';
    queueRegularRow(request, row);
  }
}
function advanceTaskTime(request: Request, task: Task, timestamp: number): void {
  if (!enableProfilerTimer) {
    return;
  }
  if (timestamp > task.time) {
    emitTimingChunk(request, task.id, timestamp);
    task.time = timestamp;
  } else if (!task.timed) {
    emitTimingChunk(request, task.id, task.time);
  }
  task.timed = true;
}
function markOperationEndTime(request: Request, task: Task, timestamp: number) {
  if (!enableProfilerTimer) {
    return;
  }
  if (request.status === ABORTING && timestamp > request.abortTime) {
    return;
  }
  if (timestamp > task.time) {
    emitTimingChunk(request, task.id, timestamp);
    task.time = timestamp;
  } else {
    emitTimingChunk(request, task.id, task.time);
  }
}
function emitChunk(request: Request, task: Task, value: ReactClientValue, byValue: boolean): void {
  const id = task.id;
  if (typeof value === 'string' && byteLengthOfChunk !== null) {
    if (enableTaint) {
      throwIfTaintedValue(value);
    }
    if (isWellFormedString(value)) {
      emitTextChunk(request, id, value, false);
      return;
    }
  }
  if (enableFlightObjectReferences && typeof value === 'object' && value !== null && isServerReference(value)) {
    const json = stringify(serializeServerReference(request, value as unknown));
    emitModelChunk(request, id, json);
    return;
  }
  if (value instanceof ArrayBuffer) {
    emitTypedArrayChunk(request, id, 'A', new Uint8Array(value), false);
    return;
  }
  if (value instanceof Int8Array) {
    emitTypedArrayChunk(request, id, 'O', value, false);
    return;
  }
  if (value instanceof Uint8Array) {
    emitTypedArrayChunk(request, id, 'o', value, false);
    return;
  }
  if (value instanceof Uint8ClampedArray) {
    emitTypedArrayChunk(request, id, 'U', value, false);
    return;
  }
  if (value instanceof Int16Array) {
    emitTypedArrayChunk(request, id, 'S', value, false);
    return;
  }
  if (value instanceof Uint16Array) {
    emitTypedArrayChunk(request, id, 's', value, false);
    return;
  }
  if (value instanceof Int32Array) {
    emitTypedArrayChunk(request, id, 'L', value, false);
    return;
  }
  if (value instanceof Uint32Array) {
    emitTypedArrayChunk(request, id, 'l', value, false);
    return;
  }
  if (value instanceof Float32Array) {
    emitTypedArrayChunk(request, id, 'G', value, false);
    return;
  }
  if (value instanceof Float64Array) {
    emitTypedArrayChunk(request, id, 'g', value, false);
    return;
  }
  if (value instanceof BigInt64Array) {
    emitTypedArrayChunk(request, id, 'M', value, false);
    return;
  }
  if (value instanceof BigUint64Array) {
    emitTypedArrayChunk(request, id, 'm', value, false);
    return;
  }
  if (value instanceof DataView) {
    emitTypedArrayChunk(request, id, 'V', value, false);
    return;
  }
  const tee = request.tee;
  const teeDispatcher = request.teeDispatcher;
  if (enableFlightTee && tee !== null && teeDispatcher !== null && byValue) {
    emitModelRowForTee(request, task, value, tee, teeDispatcher);
    return;
  }
  emitModelRowForWire(request, task, value);
}
function emitModelRowForWire(request: Request, task: Task, value: ReactClientValue): void {
  if (enableFlightTee && rowTee !== null) {
    const prevRowTee = rowTee;
    rowTee = null;
    try {
      emitModelRowForWire(request, task, value);
    } finally {
      rowTee = prevRowTee;
    }
    return;
  }
  const resolvedModel = resolveModel(request, task, {
    '': value
  }, '', value);
  const json: string = stringify(resolvedModel);
  emitModelChunk(request, task.id, json);
}
function erroredTask(request: Request, task: Task, error: unknown): void {
  if (enableProfilerTimer) {
    if (task.timed) {
      markOperationEndTime(request, task, performance.now());
    }
  }
  task.status = ERRORED;
  const digest = logRecoverableError(request, error, task);
  emitErrorChunk(request, task.id, digest, error, false, null);
  request.abortableTasks.delete(task);
  callOnAllReadyIfReady(request);
}
const emptyRoot = {};
function retryTask(request: Request, task: Task): void {
  if (enableFlightLedgers) {
    const unit = task.unit;
    if (unit !== null) {
      const prevUnit = currentUnit;
      currentUnit = unit;
      try {
        unitStorage.run(unit, retryTaskImpl, request, task);
      } finally {
        currentUnit = prevUnit;
      }
      return;
    }
  }
  retryTaskImpl(request, task);
}
function retryTaskImpl(request: Request, task: Task): void {
  if (task.status !== PENDING) {
    return;
  }
  runWithRequest(request, retryTaskWithRequest, task);
}
function retryTaskWithRequest(request: Request, task: Task): void {
  const prevCanEmitDebugInfo = canEmitDebugInfo;
  task.status = RENDERING;
  const parentSerializedSize = serializedSize;
  try {
    modelRoot = task.model;
    const resolvedModel = renderModelDestructive(request, task, emptyRoot, '', task.model);
    modelRoot = resolvedModel;
    task.keyPath = null;
    task.implicitSlot = false;
    if (enableProfilerTimer) {
      if (task.timed) {
        markOperationEndTime(request, task, performance.now());
      }
    }
    if (typeof resolvedModel === 'object' && resolvedModel !== null) {
      writeToDedupeMap(request, resolvedModel, task.id, serializeByValueID(task.id));
      emitChunk(request, task, resolvedModel, true);
    } else {
      const json: string = stringify(resolvedModel);
      emitModelChunk(request, task.id, json);
    }
    task.status = COMPLETED;
    request.abortableTasks.delete(task);
    callOnAllReadyIfReady(request);
  } catch (thrownValue) {
    if (request.status === ABORTING) {
      request.abortableTasks.delete(task);
      task.status = PENDING;
      if (request.type === PRERENDER) {
        haltTask(task, request);
        finishHaltedTask(task, request);
      } else {
        const errorId: number = request.fatalError as unknown;
        abortTask(task, request, errorId);
        finishAbortedTask(task, request, errorId);
      }
      return;
    }
    const x = thrownValue === SuspenseException ? getSuspendedThenable() : thrownValue;
    if (typeof x === 'object' && x !== null) {
      if (typeof x.then === 'function') {
        task.status = PENDING;
        task.thenableState = getThenableStateAfterSuspending();
        const ping = task.ping;
        x.then(ping, ping);
        return;
      }
    }
    erroredTask(request, task, x);
  } finally {
    serializedSize = parentSerializedSize;
  }
}
function tryStreamTask(request: Request, task: Task): void {
  runWithRequest(request, tryStreamTaskWithRequest, task);
}
function tryStreamTaskWithRequest(request: Request, task: Task): void {
  const prevCanEmitDebugInfo = canEmitDebugInfo;
  const parentSerializedSize = serializedSize;
  try {
    emitChunk(request, task, task.model, false);
  } finally {
    serializedSize = parentSerializedSize;
  }
}
function performWork(request: Request): void {
  markAsyncSequenceRootTask();
  runWithRequest(request, performWorkWithRequest, undefined);
}
function performWorkWithRequest(request: Request): void {
  try {
    const pingedTasks = request.pingedTasks;
    request.pingedTasks = [];
    for (let i = 0; i < pingedTasks.length; i++) {
      const task = pingedTasks[i];
      retryTask(request, task);
    }
    completeWork(request);
    flushCompletedChunks(request);
  } catch (error) {
    logRecoverableError(request, error, null);
    fatalError(request, error);
  }
}
function completeWork(request: Request): void {
  if (enableFlightLedgers) {
    completeLedgerWork(request);
  }
}
function abortTask(task: Task, request: Request, errorId: number): void {
  if (task.status !== PENDING) {
    return;
  }
  task.status = ABORTED;
}
function finishAbortedTask(task: Task, request: Request, errorId: number): void {
  if (task.status !== ABORTED) {
    return;
  }
  forwardDebugInfoFromAbortedTask(request, task);
  if (enableProfilerTimer) {
    if (task.timed) {
      markOperationEndTime(request, task, request.abortTime);
    }
  }
  const ref = serializeByValueID(errorId);
  queueErrorRow(request, encodeReferenceRow(task.id, ref));
}
function haltTask(task: Task, request: Request): void {
  if (task.status !== PENDING) {
    return;
  }
  task.status = ABORTED;
}
function finishHaltedTask(task: Task, request: Request): void {
  if (task.status !== ABORTED) {
    return;
  }
  forwardDebugInfoFromAbortedTask(request, task);
  request.pendingChunks--;
}
function flushCompletedChunks(request: Request): void {
  closeTeeIfComplete(request);
  const destination = request.destination;
  if (destination !== null) {
    beginWriting(destination);
    try {
      const importsChunks = request.completedImportChunks;
      let i = 0;
      for (; i < importsChunks.length; i++) {
        request.pendingChunks--;
        const chunk = importsChunks[i];
        const keepWriting: boolean = writeChunkAndReturn(destination, chunk);
        if (!keepWriting) {
          request.destination = null;
          i++;
          break;
        }
      }
      importsChunks.splice(0, i);
      const hintChunks = request.completedHintChunks;
      i = 0;
      for (; i < hintChunks.length; i++) {
        const chunk = hintChunks[i];
        const keepWriting: boolean = writeChunkAndReturn(destination, chunk);
        if (!keepWriting) {
          request.destination = null;
          i++;
          break;
        }
      }
      hintChunks.splice(0, i);
      if (enableFlightLedgers) {
        const ledgerChunks = request.completedLedgerChunks;
        i = 0;
        for (; i < ledgerChunks.length; i++) {
          const chunk = ledgerChunks[i];
          const keepWriting: boolean = writeChunkAndReturn(destination, chunk);
          if (!keepWriting) {
            request.destination = null;
            i++;
            ledgerChunks.splice(0, i);
            return;
          }
        }
        ledgerChunks.splice(0, i);
      }
      const regularChunks = request.completedRegularChunks;
      i = 0;
      for (; i < regularChunks.length; i++) {
        const item = regularChunks[i];
        let keepWriting: boolean;
        if (item === NEXT_TWO_CHUNKS_ARE_ATOMIC) {
          if (i + 2 >= regularChunks.length) {
            throw new Error('A chunk pair is incomplete. This is a bug in React.');
          }
          request.pendingChunks -= 2;
          if (enableFlightTee) {
            request.completedRegularChunkPairs--;
          }
          writeChunk(destination, regularChunks[i + 1] as unknown as Chunk | BinaryChunk);
          keepWriting = writeChunkAndReturn(destination, regularChunks[i + 2] as unknown as Chunk | BinaryChunk);
          i += 2;
        } else {
          request.pendingChunks--;
          keepWriting = writeChunkAndReturn(destination, item as unknown as Chunk | BinaryChunk);
        }
        if (!keepWriting) {
          request.destination = null;
          i++;
          break;
        }
      }
      regularChunks.splice(0, i);
      const errorChunks = request.completedErrorChunks;
      i = 0;
      for (; i < errorChunks.length; i++) {
        request.pendingChunks--;
        const chunk = errorChunks[i];
        const keepWriting: boolean = writeChunkAndReturn(destination, chunk);
        if (!keepWriting) {
          request.destination = null;
          i++;
          break;
        }
      }
      errorChunks.splice(0, i);
    } finally {
      request.flushScheduled = false;
      completeWriting(destination);
      flushBuffered(destination);
    }
  }
  if (request.pendingChunks === 0) {
    if (request.status < ABORTING) {
      const abortReason = new Error('This render completed successfully. All cacheSignals are now aborted to allow clean up of any unused resources.');
      request.cacheController.abort(abortReason);
    }
    if (enableTaint) {
      cleanupTaintQueue(request);
    }
    if (request.destination !== null) {
      request.status = CLOSED;
      close(request.destination);
      request.destination = null;
    }
  }
}
export function startWork(request: Request): void {
  request.flushScheduled = request.destination !== null;
  if (supportsRequestStorage) {
    const rootUnit = request.rootUnit;
    request.requestContext = rootUnit !== null ? captureUnitContext(rootUnit) : captureRequestContext(request);
  }
  scheduleMicrotask(() => runInRequestContext(request, performFirstPass));
  scheduleWork(() => {
    if (request.status === OPENING) {
      request.status = OPEN;
    }
  });
}
function performFirstPass(request: Request): void {
  const rootUnit = request.rootUnit;
  if (rootUnit !== null) {
    const prevUnit = currentUnit;
    currentUnit = rootUnit;
    try {
      performWork(request);
    } finally {
      currentUnit = prevUnit;
    }
  } else {
    performWork(request);
  }
}
function runInRequestContext(request: Request, callback: (request: Request) => void): void {
  const requestContext = request.requestContext;
  if (requestContext !== null) {
    requestContext(callback, request);
  } else {
    callback(request);
  }
}
function enqueueFlush(request: Request): void {
  closeTeeIfComplete(request);
  if (request.flushScheduled === false && request.pingedTasks.length === 0 && (request.destination !== null || false)) {
    request.flushScheduled = true;
    scheduleWork(() => runInRequestContext(request, performScheduledFlush));
  }
}
function performScheduledFlush(request: Request): void {
  request.flushScheduled = false;
  flushCompletedChunks(request);
}
function callOnAllReadyIfReady(request: Request): void {
  if (request.abortableTasks.size === 0) {
    completeWork(request);
    const onAllReady = request.onAllReady;
    onAllReady();
  }
}
export function startFlowing(request: Request, destination: Destination): void {
  if (request.status === CLOSING) {
    request.status = CLOSED;
    closeWithError(destination, request.fatalError);
    return;
  }
  if (request.status === CLOSED) {
    return;
  }
  if (request.destination !== null) {
    return;
  }
  request.destination = destination;
  try {
    flushCompletedChunks(request);
  } catch (error) {
    logRecoverableError(request, error, null);
    fatalError(request, error);
  }
}
export function startFlowingDebug(request: Request, debugDestination: Destination): void {
  if (request.status === CLOSING) {
    request.status = CLOSED;
    closeWithError(debugDestination, request.fatalError);
    return;
  }
  if (request.status === CLOSED) {
    return;
  }
  if (request.debugDestination !== null) {
    return;
  }
  request.debugDestination = debugDestination;
  try {
    flushCompletedChunks(request);
  } catch (error) {
    logRecoverableError(request, error, null);
    fatalError(request, error);
  }
}
export function stopFlowing(request: Request): void {
  request.destination = null;
}
function finishHalt(request: Request, abortedTasks: Set<Task>): void {
  try {
    abortedTasks.forEach(task => finishHaltedTask(task, request));
    completeWork(request);
    const onAllReady = request.onAllReady;
    onAllReady();
    flushCompletedChunks(request);
  } catch (error) {
    logRecoverableError(request, error, null);
    fatalError(request, error);
  }
}
function finishAbort(request: Request, abortedTasks: Set<Task>, errorId: number): void {
  try {
    abortedTasks.forEach(task => finishAbortedTask(task, request, errorId));
    completeWork(request);
    const onAllReady = request.onAllReady;
    onAllReady();
    flushCompletedChunks(request);
  } catch (error) {
    logRecoverableError(request, error, null);
    fatalError(request, error);
  }
}
export function attachAbortSignal(request: Request, signal: AbortSignal): void {
  if (signal.aborted) {
    abort(request, signal.reason);
    return;
  }
  signal.addEventListener('abort', () => {
    abort(request, signal.reason);
  }, {
    signal: request.cacheController.signal
  });
}
export function abort(request: Request, reason: unknown): void {
  if (request.status > OPEN) {
    return;
  }
  try {
    request.status = ABORTING;
    if (enableProfilerTimer) {
      request.abortTime = performance.now();
    }
    request.cacheController.abort(reason);
    const abortableTasks = request.abortableTasks;
    if (abortableTasks.size > 0) {
      if (request.type === PRERENDER) {
        abortableTasks.forEach(task => haltTask(task, request));
        scheduleWork(() => finishHalt(request, abortableTasks));
      } else {
        const error = reason === undefined ? new Error('The render was aborted by the server without a reason.') : typeof reason === 'object' && reason !== null && typeof reason.then === 'function' ? new Error('The render was aborted by the server with a promise.') : reason;
        const digest = logRecoverableError(request, error, null);
        const errorId = request.nextChunkId++;
        request.fatalError = errorId;
        request.pendingChunks++;
        emitErrorChunk(request, errorId, digest, error, false, null);
        abortableTasks.forEach(task => abortTask(task, request, errorId));
        scheduleWork(() => finishAbort(request, abortableTasks, errorId));
      }
    } else {
      completeWork(request);
      const onAllReady = request.onAllReady;
      onAllReady();
      flushCompletedChunks(request);
    }
  } catch (error) {
    logRecoverableError(request, error, null);
    fatalError(request, error);
  }
}
function fromHex(str: string): number {
  return parseInt(str, 16);
}
export function resolveDebugMessage(request: Request, message: string): void {
  {
    throw new Error('resolveDebugMessage should never be called in production mode. This is a bug in React.');
  }
  const deferredDebugObjects = request.deferredDebugObjects;
  if (deferredDebugObjects === null) {
    throw new Error("resolveDebugMessage/closeDebugChannel should not be called for a Request that wasn't kept alive. This is a bug in React.");
  }
  if (message === '') {
    closeDebugChannel(request);
    return;
  }
  const command = message.charCodeAt(0);
  const ids = message.slice(2).split(',').map(fromHex);
  switch (command) {
    case 82:
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const retainedValue = deferredDebugObjects.retained.get(id);
        if (retainedValue !== undefined) {
          request.pendingDebugChunks--;
          deferredDebugObjects.retained.delete(id);
          deferredDebugObjects.existing.delete(retainedValue);
          completeWork(request);
          enqueueFlush(request);
        }
      }
      break;
    case 81:
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const retainedValue = deferredDebugObjects.retained.get(id);
        if (retainedValue !== undefined) {
          const counter = {
            objectLimit: 10
          };
          deferredDebugObjects.retained.delete(id);
          deferredDebugObjects.existing.delete(retainedValue);
          emitOutlinedDebugModelChunk(request, id, counter, retainedValue);
          completeWork(request);
          enqueueFlush(request);
        }
      }
      break;
    case 80:
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const retainedValue = deferredDebugObjects.retained.get(id);
        if (retainedValue !== undefined) {
          const counter = {
            objectLimit: 10
          };
          deferredDebugObjects.retained.delete(id);
          emitRequestedDebugThenable(request, id, counter, retainedValue as unknown);
        }
      }
      break;
    default:
      throw new Error('Unknown command. The debugChannel was not wired up properly.');
  }
}
export function closeDebugChannel(request: Request): void {
  {
    throw new Error('closeDebugChannel should never be called in production mode. This is a bug in React.');
  }
  const deferredDebugObjects = request.deferredDebugObjects;
  if (deferredDebugObjects === null) {
    throw new Error("resolveDebugMessage/closeDebugChannel should not be called for a Request that wasn't kept alive. This is a bug in React.");
  }
  deferredDebugObjects.retained.forEach((value, id) => {
    request.pendingDebugChunks--;
    deferredDebugObjects.retained.delete(id);
    deferredDebugObjects.existing.delete(value);
  });
  completeWork(request);
  enqueueFlush(request);
}