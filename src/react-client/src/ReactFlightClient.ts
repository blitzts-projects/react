import { JSONValue, Thenable, ReactDebugInfo, ReactDebugInfoEntry, ReactComponentInfo, ReactAsyncInfo, ReactIOInfo, ReactStackTrace, ReactFunctionLocation, ReactErrorInfoDev } from 'shared/ReactTypes';
import { LazyComponent } from 'react/src/ReactLazy';
import { ClientReference, ClientReferenceMetadata, ServerConsumerModuleMap, ServerManifest, StringDecoder, ModuleLoading } from './ReactFlightClientConfig';
import { HintCode, HintModel } from 'react-server/src/ReactFlightServerConfig';
import { CallServerCallback, EncodeFormActionCallback } from './ReactFlightReplyClient';
import { TemporaryReferenceSet } from './ReactFlightTemporaryReferences';
import { enableProfilerTimer, enableComponentPerformanceTrack, enableFlightWeakThenables, enableFlightObjectReferences, enableFlightLedgers } from 'shared/ReactFeatureFlags';
import { resolveClientReference, resolveServerReference, preloadModule, requireModule, getModuleDebugInfo, dispatchHint, readPartialStringChunk, readFinalStringChunk, createStringDecoder, prepareDestinationForModule, bindToConsole, rendererVersion, rendererPackageName, checkEvalAvailabilityOnceDev, usedWithSSR } from './ReactFlightClientConfig';
import { createBoundServerReference, registerBoundServerReference, createServerObjectReference } from './ReactFlightReplyClient';
import { readTemporaryReference } from './ReactFlightTemporaryReferences';
import { markAllTracksInOrder, logComponentRender, logDedupedComponentRender, logComponentAborted, logComponentErrored, logIOInfo, logIOInfoErrored, logComponentAwait, logComponentAwaitAborted, logComponentAwaitErrored } from './ReactFlightPerformanceTrack';
import { REACT_LAZY_TYPE, REACT_ELEMENT_TYPE, ASYNC_ITERATOR, REACT_FRAGMENT_TYPE, REACT_LEDGER_TOTAL_TYPE } from 'shared/ReactSymbols';
import { LedgerKind, LedgerCell, Ledger, LedgerUnitDeclaration, LedgerReferencesRow, UnitRecord, LedgerGraph, DecodedLedgerTotal } from 'react-server/src/ReactFlightLedgers';
import { BIT_LEDGER, MASK_LEDGER, MIN_LEDGER, MAX_LEDGER, SET_LEDGER, createLedgerCell, cloneLedgerCellValue, readLedgerTotal } from 'react-server/src/ReactFlightLedgers';
import getComponentNameFromType from 'shared/getComponentNameFromType';
import { getOwnerStackByComponentInfoInDev } from 'shared/ReactComponentInfoStack';
import hasOwnProperty from 'shared/hasOwnProperty';
import getPrototypeOf from 'shared/getPrototypeOf';
import { injectInternals } from './ReactFlightClientDevToolsHook';
import { OMITTED_PROP_ERROR } from 'shared/ReactFlightPropertyAccess';
import ReactVersion from 'shared/ReactVersion';
import isArray from 'shared/isArray';
import * as React from 'react';
import { SharedStateServer } from 'react/src/ReactSharedInternalsServer';
import { SharedStateClient } from 'react/src/ReactSharedInternalsClient';
const ReactSharedInteralsServer: void | SharedStateServer = (React as unknown).__SERVER_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
const ReactSharedInternals: SharedStateServer | SharedStateClient = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE || ReactSharedInteralsServer;
export type { CallServerCallback, EncodeFormActionCallback };
interface FlightStreamController {
  enqueueValue: (value: unknown) => void;
  enqueueModel: (json: UninitializedModel) => void;
  close: (json: UninitializedModel) => void;
  error: (error: Error) => void;
}
type UninitializedModel = string;
type ProfilingResult = {
  track: number;
  endTime: number;
  component: null | ReactComponentInfo;
};
const ROW_ID = 0;
const ROW_TAG = 1;
const ROW_LENGTH = 2;
const ROW_CHUNK_BY_NEWLINE = 3;
const ROW_CHUNK_BY_LENGTH = 4;
type RowParserState = 0 | 1 | 2 | 3 | 4;
const PENDING = 'pending';
const PENDING_WEAK = 'pending_weak';
const BLOCKED = 'blocked';
const RESOLVED_MODEL = 'resolved_model';
const RESOLVED_MODULE = 'resolved_module';
const RESOLVED_LEDGER = 'resolved_ledger';
const INITIALIZED = 'fulfilled';
const ERRORED = 'rejected';
const HALTED = 'halted';
const __PROTO__ = '__proto__';
const ObjectPrototype = Object.prototype;
const ArrayPrototype = Array.prototype;
type RESPONSE_SYMBOL_TYPE = "RESPONSE_SYMBOL";
const RESPONSE_SYMBOL: RESPONSE_SYMBOL_TYPE = Symbol() as unknown;
type PendingChunk<T> = {
  status: "pending";
  value: null | Array<InitializationReference | ((arg0: T) => unknown)>;
  reason: null | Array<InitializationReference | ((arg0: unknown) => unknown)>;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null | SomeChunk<ReactDebugInfoEntry>;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type PendingWeakChunk<T> = {
  status: "pending_weak";
  value: null | Array<InitializationReference | ((arg0: T) => unknown)>;
  reason: null | Array<InitializationReference | ((arg0: unknown) => unknown)>;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null | SomeChunk<ReactDebugInfoEntry>;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type BlockedChunk<T> = {
  status: "blocked";
  value: null | Array<InitializationReference | ((arg0: T) => unknown)>;
  reason: null | Array<InitializationReference | ((arg0: unknown) => unknown)>;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null;
  _debugInfo: ReactDebugInfo;
  _receivedDebugInfo: null | Set<ReactDebugInfoEntry>;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type ResolvedModelChunk<T> = {
  status: "resolved_model";
  value: UninitializedModel;
  reason: {
    [key: RESPONSE_SYMBOL_TYPE]: Response;
  };
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null | SomeChunk<ReactDebugInfoEntry>;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type ResolvedModuleChunk<T> = {
  status: "resolved_module";
  value: ClientReference<T>;
  reason: null;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type ResolvedLedgerChunk<T> = {
  status: "resolved_ledger";
  value: LedgerTotalRecord;
  reason: null | Response;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type InitializedChunk<T> = {
  status: "fulfilled";
  value: T;
  reason: null | FlightStreamController;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type InitializedStreamChunk<T extends ReadableStream | $AsyncIterable<unknown, unknown, void>> = {
  status: "fulfilled";
  value: T;
  reason: FlightStreamController;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: ReadableStream) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type ErroredChunk<T> = {
  status: "rejected";
  value: null;
  reason: unknown;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type HaltedChunk<T> = {
  status: "halted";
  value: null;
  reason: null;
  _children: Array<SomeChunk<unknown>> | ProfilingResult;
  _debugChunk: null;
  _debugInfo: ReactDebugInfo;
  then: (resolve: (arg0: T) => unknown, reject?: (arg0: unknown) => unknown) => void;
};
type SomeChunk<T> = PendingChunk<T> | PendingWeakChunk<T> | BlockedChunk<T> | ResolvedModelChunk<T> | ResolvedModuleChunk<T> | ResolvedLedgerChunk<T> | InitializedChunk<T> | ErroredChunk<T> | HaltedChunk<T>;
function ReactPromise(status: unknown, value: unknown, reason: unknown) {
  this.status = status;
  this.value = value;
  this.reason = reason;
  if (enableProfilerTimer && enableComponentPerformanceTrack) {
    this._children = [];
  }
}
ReactPromise.prototype = Object.create(Promise.prototype) as unknown;
function reactPromiseThen<T>(resolve: (value: T) => unknown, reject?: (reason: unknown) => unknown) {
  const chunk: SomeChunk<T> = this;
  switch (chunk.status) {
    case RESOLVED_MODEL:
      initializeModelChunk(chunk);
      break;
    case RESOLVED_MODULE:
      initializeModuleChunk(chunk);
      break;
    case RESOLVED_LEDGER:
      initializeLedgerChunk(chunk);
      break;
  }
  switch (chunk.status) {
    case INITIALIZED:
      if (typeof resolve === 'function') {
        resolve(chunk.value);
      }
      break;
    case PENDING:
    case PENDING_WEAK:
    case BLOCKED:
      if (typeof resolve === 'function') {
        if (chunk.value === null) {
          chunk.value = [] as Array<InitializationReference | ((arg0: T) => unknown)>;
        }
        chunk.value.push(resolve);
      }
      if (typeof reject === 'function') {
        if (chunk.reason === null) {
          chunk.reason = [] as Array<InitializationReference | ((arg0: unknown) => unknown)>;
        }
        chunk.reason.push(reject);
      }
      break;
    case HALTED:
      {
        break;
      }
    default:
      if (typeof reject === 'function') {
        reject(chunk.reason);
      }
      break;
  }
}
Object.defineProperty(ReactPromise.prototype, 'then', {
  writable: true,
  enumerable: true,
  configurable: true,
  value: reactPromiseThen
});
export type FindSourceMapURLCallback = (fileName: string, environmentName: string) => null | string;
export type DebugChannelCallback = (message: string) => void;
export type DebugChannel = {
  hasReadable: boolean;
  callback: DebugChannelCallback | null;
};
type Response = {
  _bundlerConfig: ServerConsumerModuleMap;
  _serverReferenceConfig: null | ServerManifest;
  _moduleLoading: ModuleLoading;
  _callServer: CallServerCallback;
  _encodeFormAction: void | EncodeFormActionCallback;
  _nonce: string | null | undefined;
  _chunks: Map<number, SomeChunk<unknown>>;
  _stringDecoder: StringDecoder;
  _closed: boolean;
  _closedReason: unknown;
  _allowPartialStream: boolean;
  _tempRefs: void | TemporaryReferenceSet;
  _ledgers: null | ResponseLedgers;
  _readerContext: null | ((task: () => void) => void);
  _timeOrigin: number;
  _pendingInitialRender: null | TimeoutID;
  _pendingChunks: number;
  _missingChunks: null | Set<number>;
  _weakResponse: WeakResponse;
  _debugRootOwner?: null | ReactComponentInfo;
  _debugRootStack?: null | Error;
  _debugRootTask?: null | ConsoleTask;
  _debugRequestId: string | void;
  _debugStartTime: number;
  _debugEndTime: null | number;
  _debugIOStarted: boolean;
  _debugFindSourceMapURL?: void | FindSourceMapURLCallback;
  _debugChannel?: void | DebugChannel;
  _blockedConsole?: null | SomeChunk<ConsoleEntry>;
  _replayConsole: boolean;
  _rootEnvironmentName: string;
};
type WeakResponse = {
  weak: WeakRef<Response>;
  response: null | Response;
};
export type { WeakResponse as Response };
function hasGCedResponse(weakResponse: WeakResponse): boolean {
  return false;
}
function unwrapWeakResponse(weakResponse: WeakResponse): Response {
  {
    return weakResponse as unknown;
  }
}
function getWeakResponse(response: Response): WeakResponse {
  {
    return response as unknown;
  }
}
function closeDebugChannel(debugChannel: DebugChannel): void {
  if (debugChannel.callback) {
    debugChannel.callback('');
  }
}
const debugChannelRegistry = null;
function readChunk<T>(chunk: SomeChunk<T>): T {
  switch (chunk.status) {
    case RESOLVED_MODEL:
      initializeModelChunk(chunk);
      break;
    case RESOLVED_MODULE:
      initializeModuleChunk(chunk);
      break;
    case RESOLVED_LEDGER:
      initializeLedgerChunk(chunk);
      break;
  }
  switch (chunk.status) {
    case INITIALIZED:
      return chunk.value;
    case PENDING:
    case PENDING_WEAK:
    case BLOCKED:
    case HALTED:
      throw chunk as unknown as Thenable<T>;
    default:
      throw chunk.reason;
  }
}
export function retainResponse(weakResponse: WeakResponse): unknown {
  return unwrapWeakResponse(weakResponse);
}
export function getRoot<T>(weakResponse: WeakResponse): Thenable<T> {
  const response = unwrapWeakResponse(weakResponse);
  const chunk = getChunk(response, 0);
  return chunk as unknown;
}
function retainPendingChunk(response: Response): void {}
function createPendingChunk<T>(response: Response): PendingChunk<T> {
  retainPendingChunk(response);
  return new ReactPromise(PENDING, null, null);
}
function createPendingWeakChunk<T>(response: Response): PendingWeakChunk<T> {
  return new ReactPromise(PENDING_WEAK, null, null);
}
function releasePendingChunk(response: Response, chunk: SomeChunk<unknown>): void {}
function createHaltedChunk<T>(response: Response): HaltedChunk<T> {
  return new ReactPromise(HALTED, null, null);
}
function haltChunk<T>(response: Response, chunk: SomeChunk<T>): void {
  releasePendingChunk(response, chunk);
  const haltedChunk: HaltedChunk<T> = chunk as unknown;
  haltedChunk.status = HALTED;
  haltedChunk.value = null;
  haltedChunk.reason = null;
}
function createBlockedChunk<T>(response: Response): BlockedChunk<T> {
  return new ReactPromise(BLOCKED, null, null);
}
function createErrorChunk<T>(response: Response, error: unknown): ErroredChunk<T> {
  return new ReactPromise(ERRORED, null, error);
}
function filterDebugInfo(response: Response, value: {
  _debugInfo: ReactDebugInfo;
}) {
  if (response._debugEndTime === null) {
    return;
  }
  const relativeEndTime = response._debugEndTime - performance.timeOrigin;
  const debugInfo = [];
  for (let i = 0; i < value._debugInfo.length; i++) {
    const info = value._debugInfo[i];
    if (typeof info.time === 'number' && info.time > relativeEndTime) {
      break;
    }
    debugInfo.push(info);
  }
  value._debugInfo = debugInfo;
}
function pruneDebugInfoAfterError(response: Response, chunk: ErroredChunk<unknown>): void {
  if (response._debugEndTime === null) {
    return;
  }
  const relativeEndTime = response._debugEndTime - performance.timeOrigin;
  const debugInfo = chunk._debugInfo;
  for (let i = 0; i < debugInfo.length; i++) {
    const info = debugInfo[i];
    if (typeof info.time === 'number' && info.time > relativeEndTime) {
      debugInfo.length = i;
      return;
    }
  }
}
function moveDebugInfoFromChunkToInnerValue<T>(chunk: InitializedChunk<T> | InitializedStreamChunk<unknown>, value: T): void {
  const resolvedValue = resolveLazy(value);
  if (typeof resolvedValue === 'object' && resolvedValue !== null && (isArray(resolvedValue) || typeof resolvedValue[ASYNC_ITERATOR] === 'function' || resolvedValue.$$typeof === REACT_ELEMENT_TYPE || resolvedValue.$$typeof === REACT_LAZY_TYPE)) {
    const debugInfo = chunk._debugInfo.splice(0);
    if (isArray(resolvedValue._debugInfo)) {
      resolvedValue._debugInfo.unshift.apply(resolvedValue._debugInfo, debugInfo);
    } else if (!Object.isFrozen(resolvedValue)) {
      Object.defineProperty(resolvedValue as unknown, '_debugInfo', {
        configurable: false,
        enumerable: false,
        writable: true,
        value: debugInfo
      });
    }
  }
}
function processChunkDebugInfo<T>(response: Response, chunk: InitializedChunk<T> | InitializedStreamChunk<unknown>, value: T): void {
  filterDebugInfo(response, chunk);
  moveDebugInfoFromChunkToInnerValue(chunk, value);
}
function wakeChunk<T>(response: Response, listeners: Array<InitializationReference | ((arg0: T) => unknown)>, value: T, chunk: InitializedChunk<T>): void {
  for (let i = 0; i < listeners.length; i++) {
    const listener = listeners[i];
    if (typeof listener === 'function') {
      listener(value);
    } else {
      fulfillReference(response, listener, value, chunk);
    }
  }
}
function rejectChunk(response: Response, listeners: Array<InitializationReference | ((arg0: unknown) => unknown)>, error: unknown): void {
  for (let i = 0; i < listeners.length; i++) {
    const listener = listeners[i];
    if (typeof listener === 'function') {
      listener(error);
    } else {
      rejectReference(response, listener.handler, error);
    }
  }
}
function resolveBlockedCycle<T>(resolvedChunk: SomeChunk<T>, reference: InitializationReference): null | InitializationHandler {
  const referencedChunk = reference.handler.chunk;
  if (referencedChunk === null) {
    return null;
  }
  if (referencedChunk === resolvedChunk) {
    return reference.handler;
  }
  const resolveListeners = referencedChunk.value;
  if (resolveListeners !== null) {
    for (let i = 0; i < resolveListeners.length; i++) {
      const listener = resolveListeners[i];
      if (typeof listener !== 'function') {
        const foundHandler = resolveBlockedCycle(resolvedChunk, listener);
        if (foundHandler !== null) {
          return foundHandler;
        }
      }
    }
  }
  return null;
}
function wakeChunkIfInitialized<T>(response: Response, chunk: SomeChunk<T>, resolveListeners: Array<InitializationReference | ((arg0: T) => unknown)>, rejectListeners: null | Array<InitializationReference | ((arg0: unknown) => unknown)>): void {
  switch (chunk.status) {
    case INITIALIZED:
      wakeChunk(response, resolveListeners, chunk.value, chunk);
      break;
    case BLOCKED:
      for (let i = 0; i < resolveListeners.length; i++) {
        const listener = resolveListeners[i];
        if (typeof listener !== 'function') {
          const reference: InitializationReference = listener;
          const cyclicHandler = resolveBlockedCycle(chunk, reference);
          if (cyclicHandler !== null) {
            fulfillReference(response, reference, cyclicHandler.value, chunk);
            resolveListeners.splice(i, 1);
            i--;
            if (rejectListeners !== null) {
              const rejectionIdx = rejectListeners.indexOf(reference);
              if (rejectionIdx !== -1) {
                rejectListeners.splice(rejectionIdx, 1);
              }
            }
            switch ((chunk as SomeChunk<T>).status) {
              case INITIALIZED:
                const initializedChunk: InitializedChunk<T> = chunk as unknown;
                wakeChunk(response, resolveListeners, initializedChunk.value, initializedChunk);
                return;
              case ERRORED:
                if (rejectListeners !== null) {
                  rejectChunk(response, rejectListeners, chunk.reason);
                }
                return;
            }
          }
        }
      }
    case PENDING:
      if (chunk.value) {
        for (let i = 0; i < resolveListeners.length; i++) {
          chunk.value.push(resolveListeners[i]);
        }
      } else {
        chunk.value = resolveListeners;
      }
      if (chunk.reason) {
        if (rejectListeners) {
          for (let i = 0; i < rejectListeners.length; i++) {
            chunk.reason.push(rejectListeners[i]);
          }
        }
      } else {
        chunk.reason = rejectListeners;
      }
      break;
    case ERRORED:
      if (rejectListeners) {
        rejectChunk(response, rejectListeners, chunk.reason);
      }
      break;
  }
}
function triggerErrorOnChunk<T>(response: Response, chunk: SomeChunk<T>, error: unknown): void {
  if (chunk.status !== PENDING && chunk.status !== PENDING_WEAK && chunk.status !== BLOCKED) {
    const streamChunk: InitializedStreamChunk<unknown> = chunk as unknown;
    const controller = streamChunk.reason;
    controller.error(error);
    return;
  }
  releasePendingChunk(response, chunk);
  const listeners = chunk.reason;
  const erroredChunk: ErroredChunk<T> = chunk as unknown;
  erroredChunk.status = ERRORED;
  erroredChunk.reason = error;
  if (listeners !== null) {
    rejectChunk(response, listeners, error);
  }
}
function createResolvedModelChunk<T>(response: Response, value: UninitializedModel): ResolvedModelChunk<T> {
  return new ReactPromise(RESOLVED_MODEL, value, {
    [RESPONSE_SYMBOL]: response
  });
}
function createResolvedModuleChunk<T>(response: Response, value: ClientReference<T>): ResolvedModuleChunk<T> {
  return new ReactPromise(RESOLVED_MODULE, value, null);
}
function createInitializedTextChunk(response: Response, value: string): InitializedChunk<string> {
  return new ReactPromise(INITIALIZED, value, null);
}
function createInitializedBufferChunk(response: Response, value: $ArrayBufferView | ArrayBuffer): InitializedChunk<Uint8Array> {
  return new ReactPromise(INITIALIZED, value, null);
}
function createInitializedIteratorResultChunk<T>(response: Response, value: T, done: boolean): InitializedChunk<IteratorResult<T, T>> {
  return new ReactPromise(INITIALIZED, {
    done: done,
    value: value
  }, null);
}
function createInitializedStreamChunk<T extends ReadableStream | $AsyncIterable<unknown, unknown, void>>(response: Response, value: T, controller: FlightStreamController): InitializedChunk<T> {
  return new ReactPromise(INITIALIZED, value, controller);
}
function createResolvedIteratorResultChunk<T>(response: Response, value: UninitializedModel, done: boolean): ResolvedModelChunk<IteratorResult<T, T>> {
  const iteratorResultJSON = (done ? '{"done":true,"value":' : '{"done":false,"value":') + value + '}';
  return new ReactPromise(RESOLVED_MODEL, iteratorResultJSON, {
    [RESPONSE_SYMBOL]: response
  });
}
function resolveIteratorResultChunk<T>(response: Response, chunk: SomeChunk<IteratorResult<T, T>>, value: UninitializedModel, done: boolean): void {
  const iteratorResultJSON = (done ? '{"done":true,"value":' : '{"done":false,"value":') + value + '}';
  resolveModelChunk(response, chunk, iteratorResultJSON);
}
function resolveModelChunk<T>(response: Response, chunk: SomeChunk<T>, value: UninitializedModel): void {
  if (chunk.status !== PENDING && chunk.status !== PENDING_WEAK) {
    const streamChunk: InitializedStreamChunk<unknown> = chunk as unknown;
    const controller = streamChunk.reason;
    controller.enqueueModel(value);
    return;
  }
  releasePendingChunk(response, chunk);
  const resolveListeners = chunk.value;
  const rejectListeners = chunk.reason;
  const resolvedChunk: ResolvedModelChunk<T> = chunk as unknown;
  resolvedChunk.status = RESOLVED_MODEL;
  resolvedChunk.value = value;
  resolvedChunk.reason = {
    [RESPONSE_SYMBOL]: response
  };
  if (resolveListeners !== null) {
    initializeModelChunk(resolvedChunk);
    wakeChunkIfInitialized(response, chunk, resolveListeners, rejectListeners);
  }
}
function resolveModuleChunk<T>(response: Response, chunk: SomeChunk<T>, value: ClientReference<T>): void {
  if (chunk.status !== PENDING && chunk.status !== PENDING_WEAK && chunk.status !== BLOCKED) {
    return;
  }
  releasePendingChunk(response, chunk);
  const resolveListeners = chunk.value;
  const rejectListeners = chunk.reason;
  const resolvedChunk: ResolvedModuleChunk<T> = chunk as unknown;
  resolvedChunk.status = RESOLVED_MODULE;
  resolvedChunk.value = value;
  resolvedChunk.reason = null;
  if (resolveListeners !== null) {
    initializeModuleChunk(resolvedChunk);
    wakeChunkIfInitialized(response, chunk, resolveListeners, rejectListeners);
  }
}
type InitializationReference = {
  handler: InitializationHandler;
  parentObject: unknown;
  key: string;
  map: (response: Response, model: unknown, parentObject: unknown, key: string) => unknown;
  path: Array<string>;
  isDebug?: boolean;
};
type PendingInitializationHandler = {
  parent: null | InitializationHandler;
  chunk: null | BlockedChunk<unknown>;
  value: unknown;
  reason: null | FlightStreamController;
  deps: number;
  errored: false;
};
type ErroredInitializationHandler = {
  parent: null | InitializationHandler;
  chunk: null | BlockedChunk<unknown>;
  value: null;
  reason: unknown;
  deps: number;
  errored: true;
};
type InitializationHandler = PendingInitializationHandler | ErroredInitializationHandler;
let initializingHandler: null | InitializationHandler = null;
let initializingChunk: null | BlockedChunk<unknown> = null;
let isInitializingDebugInfo: boolean = false;
function initializeDebugChunk(response: Response, chunk: ResolvedModelChunk<unknown> | PendingChunk<unknown> | PendingWeakChunk<unknown>): void {
  const debugChunk = chunk._debugChunk;
  if (debugChunk !== null) {
    const debugInfo = chunk._debugInfo;
    const prevIsInitializingDebugInfo = isInitializingDebugInfo;
    isInitializingDebugInfo = true;
    try {
      if (debugChunk.status === RESOLVED_MODEL) {
        let idx = debugInfo.length;
        let c = debugChunk._debugChunk;
        while (c !== null) {
          if (c.status !== INITIALIZED) {
            idx++;
          }
          c = c._debugChunk;
        }
        initializeModelChunk(debugChunk);
        const initializedChunk = debugChunk as unknown as SomeChunk<unknown>;
        switch (initializedChunk.status) {
          case INITIALIZED:
            {
              debugInfo[idx] = initializeDebugInfo(response, initializedChunk.value);
              break;
            }
          case BLOCKED:
          case PENDING:
          case PENDING_WEAK:
            {
              waitForReference(initializedChunk, debugInfo, '' + idx, response, initializeDebugInfo, [''], true);
              break;
            }
          default:
            throw initializedChunk.reason;
        }
      } else {
        switch (debugChunk.status) {
          case INITIALIZED:
            {
              break;
            }
          case BLOCKED:
          case PENDING:
          case PENDING_WEAK:
            {
              waitForReference(debugChunk, {}, 'debug', response, initializeDebugInfo, [''], true);
              break;
            }
          default:
            throw debugChunk.reason;
        }
      }
    } catch (error) {
      triggerErrorOnChunk(response, chunk, error);
    } finally {
      isInitializingDebugInfo = prevIsInitializingDebugInfo;
    }
  }
}
function beginChunkInitialization<T>(response: Response, chunk: ResolvedModelChunk<T> | PendingChunk<T> | PendingWeakChunk<T>): BlockedChunk<T> {
  initializingHandler = null;
  const cyclicChunk: BlockedChunk<T> = chunk as unknown;
  cyclicChunk.status = BLOCKED;
  cyclicChunk.value = null;
  cyclicChunk.reason = null;
  if (enableProfilerTimer && enableComponentPerformanceTrack || false) {
    initializingChunk = cyclicChunk;
  }
  return cyclicChunk;
}
function completeChunkInitialization<T>(response: Response, cyclicChunk: BlockedChunk<T>, value: T): void {
  const handler = initializingHandler;
  if (handler !== null) {
    if (handler.errored) {
      if ((cyclicChunk as unknown).status === BLOCKED) {
        triggerErrorOnChunk(response, cyclicChunk, handler.reason);
      }
      return;
    }
    handler.value = value;
    handler.chunk = cyclicChunk;
  }
  const listeners = cyclicChunk.value;
  const rejectListeners = cyclicChunk.reason;
  cyclicChunk.value = null;
  cyclicChunk.reason = null;
  if (listeners !== null) {
    let cyclic: null | Array<InitializationReference> = null;
    let deferred: null | Array<InitializationReference | ((arg0: T) => unknown)> = null;
    for (let i = 0; i < listeners.length; i++) {
      const listener = listeners[i];
      if (typeof listener !== 'function' && resolveBlockedCycle(cyclicChunk, listener) !== null) {
        if (cyclic === null) {
          cyclic = [];
        }
        cyclic.push(listener);
        if (rejectListeners !== null) {
          const rejectionIdx = rejectListeners.indexOf(listener);
          if (rejectionIdx !== -1) {
            rejectListeners.splice(rejectionIdx, 1);
          }
        }
      } else {
        if (deferred === null) {
          deferred = [];
        }
        deferred.push(listener);
      }
    }
    if (deferred !== null) {
      cyclicChunk.value = deferred;
      cyclicChunk.reason = rejectListeners;
    }
    if (cyclic !== null) {
      for (let i = 0; i < cyclic.length; i++) {
        fulfillReference(response, cyclic[i], value, cyclicChunk);
      }
    }
  }
  if ((cyclicChunk as unknown).status !== BLOCKED) {
    return;
  }
  if (handler !== null && handler.deps > 0) {
    return;
  }
  initializeBlockedChunk(response, cyclicChunk, value, null);
}
function initializeModelChunk<T>(chunk: ResolvedModelChunk<T>): void {
  const prevHandler = initializingHandler;
  const prevChunk = initializingChunk;
  const resolvedModel = chunk.value;
  const response = chunk.reason[RESPONSE_SYMBOL];
  const cyclicChunk = beginChunkInitialization(response, chunk);
  try {
    const value: T = parseModel(response, resolvedModel);
    completeChunkInitialization(response, cyclicChunk, value);
  } catch (error) {
    const erroredChunk: ErroredChunk<T> = chunk as unknown;
    erroredChunk.status = ERRORED;
    erroredChunk.reason = error;
  } finally {
    initializingHandler = prevHandler;
    if (enableProfilerTimer && enableComponentPerformanceTrack || false) {
      initializingChunk = prevChunk;
    }
  }
}
export type RowInitialization = {
  chunk: BlockedChunk<unknown>;
  prevStatus: typeof PENDING | typeof PENDING_WEAK;
  id: number;
  resolveListeners: null | Array<InitializationReference | ((arg0: unknown) => unknown)>;
  rejectListeners: null | Array<InitializationReference | ((arg0: unknown) => unknown)>;
  prevHandler: null | InitializationHandler;
  prevChunk: null | BlockedChunk<unknown>;
  errored: boolean;
  error: unknown;
};
export function beginRow(weakResponse: WeakResponse, id: number): null | RowInitialization {
  if (hasGCedResponse(weakResponse)) {
    return null;
  }
  const response = unwrapWeakResponse(weakResponse);
  const chunks = response._chunks;
  let chunk: void | SomeChunk<unknown> = chunks.get(id);
  let prevStatus: typeof PENDING | typeof PENDING_WEAK = PENDING;
  if (!chunk) {
    chunk = createBlockedChunk(response);
    chunks.set(id, chunk);
  } else if (chunk.status === PENDING || chunk.status === PENDING_WEAK) {
    prevStatus = chunk.status;
    releasePendingChunk(response, chunk);
  } else {
    return null;
  }
  const resolveListeners = chunk.value;
  const rejectListeners = chunk.reason;
  const prevHandler = initializingHandler;
  const prevChunk = initializingChunk;
  return {
    chunk: beginChunkInitialization(response, chunk as unknown),
    prevStatus,
    id,
    resolveListeners,
    rejectListeners,
    prevHandler,
    prevChunk,
    errored: false,
    error: null
  };
}
export function failRow(row: RowInitialization, error: unknown): void {
  if (!row.errored) {
    row.errored = true;
    row.error = error;
  }
}
export function endRow(weakResponse: WeakResponse, streamState: StreamState, row: RowInitialization, value: unknown): void {
  const response = unwrapWeakResponse(weakResponse);
  const chunk = row.chunk;
  try {
    if (row.errored) {
      throw row.error;
    }
    completeChunkInitialization(response, chunk, value);
  } catch (error) {
    if ((chunk as SomeChunk<unknown>).status === BLOCKED) {
      triggerErrorOnChunk(response, chunk, error);
    } else {
      const erroredChunk: ErroredChunk<unknown> = chunk as unknown;
      erroredChunk.status = ERRORED;
      erroredChunk.reason = error;
    }
  } finally {
    initializingHandler = row.prevHandler;
    if (enableProfilerTimer && enableComponentPerformanceTrack || false) {
      initializingChunk = row.prevChunk;
    }
  }
  if (row.resolveListeners !== null) {
    wakeChunkIfInitialized(response, chunk, row.resolveListeners, row.rejectListeners);
  }
}
function concatListeners<L>(first: null | Array<L>, second: null | Array<L>): null | Array<L> {
  if (first === null) {
    return second;
  }
  if (second === null) {
    return first;
  }
  return first.concat(second);
}
export function abortRow(weakResponse: WeakResponse, row: RowInitialization): void {
  const chunk: SomeChunk<unknown> = row.chunk;
  initializingHandler = row.prevHandler;
  if (enableProfilerTimer && enableComponentPerformanceTrack || false) {
    initializingChunk = row.prevChunk;
  }
  if (chunk.status !== BLOCKED) {
    return;
  }
  const pendingChunk: PendingChunk<unknown> | PendingWeakChunk<unknown> = chunk as unknown;
  pendingChunk.status = row.prevStatus as unknown;
  pendingChunk.value = concatListeners(row.resolveListeners, chunk.value);
  pendingChunk.reason = concatListeners(row.rejectListeners, chunk.reason);
  const response = unwrapWeakResponse(weakResponse);
  if (row.prevStatus === PENDING) {
    retainPendingChunk(response);
  }
  if (response._closed) {
    settleChunkOnClose(response, pendingChunk, row.id, response._closedReason);
  }
}
function initializeModuleChunk<T>(chunk: ResolvedModuleChunk<T>): void {
  try {
    const value: T = requireModule(chunk.value);
    const initializedChunk: InitializedChunk<T> = chunk as unknown;
    initializedChunk.status = INITIALIZED;
    initializedChunk.value = value;
    initializedChunk.reason = null;
  } catch (error) {
    const erroredChunk: ErroredChunk<T> = chunk as unknown;
    erroredChunk.status = ERRORED;
    erroredChunk.reason = error;
  }
}
function settleChunkOnClose(response: Response, chunk: SomeChunk<unknown>, id: number, error: unknown): void {
  if (chunk.status === PENDING) {
    triggerErrorOnChunk(response, chunk, error);
  } else if (enableFlightWeakThenables && chunk.status === PENDING_WEAK) {
    haltChunk(response, chunk);
  } else if (chunk.status === INITIALIZED && chunk.reason !== null) {
    chunk.reason.error(error);
  }
}
export function reportGlobalError(weakResponse: WeakResponse, error: Error): void {
  if (hasGCedResponse(weakResponse)) {
    return;
  }
  const response = unwrapWeakResponse(weakResponse);
  response._closed = true;
  response._closedReason = error;
  resolveLedgerTotalsAtClose(response);
  response._chunks.forEach((chunk, id) => {
    settleChunkOnClose(response, chunk, id, error);
  });
}
function nullRefGetter() {}
function getIOInfoTaskName(ioInfo: ReactIOInfo): string {
  return ioInfo.name || 'unknown';
}
function getAsyncInfoTaskName(asyncInfo: ReactAsyncInfo): string {
  return 'await ' + getIOInfoTaskName(asyncInfo.awaited);
}
function getServerComponentTaskName(componentInfo: ReactComponentInfo): string {
  return '<' + (componentInfo.name || '...') + '>';
}
function getTaskName(type: unknown): string {
  if (type === REACT_FRAGMENT_TYPE) {
    return '<>';
  }
  if (typeof type === 'function') {
    return '"use client"';
  }
  if (typeof type === 'object' && type !== null && type.$$typeof === REACT_LAZY_TYPE) {
    if (type._payload instanceof ReactPromise) {
      return '"use client"';
    }
    return '<...>';
  }
  try {
    const name = getComponentNameFromType(type);
    return name ? '<' + name + '>' : '<...>';
  } catch (x) {
    return '<...>';
  }
}
function initializeElement(response: Response, element: unknown, lazyNode: null | LazyComponent<React$Element<unknown>, SomeChunk<React$Element<unknown>>>): void {
  {
    return;
  }
  const stack = element._debugStack;
  const owner = element._owner;
  if (owner === null) {
    element._owner = response._debugRootOwner;
  }
  let env = response._rootEnvironmentName;
  if (owner !== null && owner.env != null) {
    env = owner.env;
  }
  let normalizedStackTrace: null | Error = null;
  if (owner === null && response._debugRootStack != null) {
    normalizedStackTrace = response._debugRootStack;
  } else if (stack !== null) {
    normalizedStackTrace = createFakeJSXCallStackInDEV(response, stack, env);
  }
  element._debugStack = normalizedStackTrace;
  let task: null | ConsoleTask = null;
  if (supportsCreateTask && stack !== null) {
    const createTaskFn = (console as unknown).createTask.bind(console, getTaskName(element.type));
    const callStack = buildFakeCallStack(response, stack, env, false, createTaskFn);
    const ownerTask = owner === null ? null : initializeFakeTask(response, owner);
    if (ownerTask === null) {
      const rootTask = response._debugRootTask;
      if (rootTask != null) {
        task = rootTask.run(callStack);
      } else {
        task = callStack();
      }
    } else {
      task = ownerTask.run(callStack);
    }
  }
  element._debugTask = task;
  if (owner !== null) {
    initializeFakeStack(response, owner);
  }
  if (lazyNode !== null) {
    if (lazyNode._payload.status === INITIALIZED && lazyNode._debugInfo) {
      const debugInfo = lazyNode._debugInfo.splice(0);
      if (element._debugInfo) {
        element._debugInfo.unshift.apply(element._debugInfo, debugInfo);
      } else {
        Object.defineProperty(element, '_debugInfo', {
          configurable: false,
          enumerable: false,
          writable: true,
          value: debugInfo
        });
      }
    }
  }
  Object.freeze(element.props);
}
export function beginElement(): void {
  if (initializingHandler !== null) {
    initializingHandler = {
      parent: initializingHandler,
      chunk: null,
      value: null,
      reason: null,
      deps: 0,
      errored: false
    };
  }
}
export function completeElement(weakResponse: WeakResponse, type: unknown, key: unknown, props: unknown, owner: ReactComponentInfo | null | undefined, stack: ReactStackTrace | null | undefined, validated: 0 | 1 | 2): React$Element<unknown> | LazyComponent<React$Element<unknown>, SomeChunk<React$Element<unknown>>> {
  return createElement(unwrapWeakResponse(weakResponse), type, key, props, owner, stack, validated);
}
function createElement(response: Response, type: unknown, key: unknown, props: unknown, owner: ReactComponentInfo | null | undefined, stack: ReactStackTrace | null | undefined, validated: 0 | 1 | 2): React$Element<unknown> | LazyComponent<React$Element<unknown>, SomeChunk<React$Element<unknown>>> {
  let element: unknown;
  {
    element = {
      $$typeof: REACT_ELEMENT_TYPE,
      type,
      key,
      ref: null,
      props
    } as unknown;
  }
  if (initializingHandler !== null) {
    const handler = initializingHandler;
    initializingHandler = handler.parent;
    if (handler.errored) {
      const erroredChunk: ErroredChunk<React$Element<unknown>> = createErrorChunk(response, handler.reason);
      return createLazyChunkWrapper(erroredChunk, validated);
    }
    if (handler.deps > 0) {
      const blockedChunk: BlockedChunk<React$Element<unknown>> = createBlockedChunk(response);
      handler.value = element;
      handler.chunk = blockedChunk;
      const lazyNode = createLazyChunkWrapper(blockedChunk, validated);
      return lazyNode;
    }
  }
  return element;
}
function transferValidation(store: {
  validated: 0 | 1 | 2;
}, value: unknown): void {
  if (store.validated && typeof value === 'object' && value !== null) {
    const $$typeof = (value as unknown).$$typeof;
    if ($$typeof === REACT_ELEMENT_TYPE || $$typeof === REACT_LAZY_TYPE) {
      const valueStore = (value as unknown)._store;
      if (valueStore && !valueStore.validated) {
        valueStore.validated = store.validated;
      }
    }
  }
}
function readChunkAndTransferValidation<T>(store: {
  validated: 0 | 1 | 2;
}, payload: SomeChunk<T>): T {
  const value: T = readChunk(payload);
  transferValidation(store, value);
  return value;
}
function createLazyChunkWrapper<T>(chunk: SomeChunk<T>, validated: 0 | 1 | 2): LazyComponent<T, SomeChunk<T>> {
  const lazyType: LazyComponent<T, SomeChunk<T>> = {
    $$typeof: REACT_LAZY_TYPE,
    _payload: chunk,
    _init: readChunk
  };
  return lazyType;
}
function getChunk(response: Response, id: number): SomeChunk<unknown> {
  const chunks = response._chunks;
  let chunk = chunks.get(id);
  if (!chunk) {
    if (response._closed) {
      if (response._allowPartialStream) {
        chunk = createHaltedChunk(response);
      } else {
        chunk = createErrorChunk(response, response._closedReason);
      }
    } else {
      chunk = createPendingChunk(response);
    }
    chunks.set(id, chunk);
  }
  return chunk;
}
function getWeakChunk(response: Response, id: number): SomeChunk<unknown> {
  const chunks = response._chunks;
  let chunk = chunks.get(id);
  if (!chunk) {
    if (response._closed) {
      chunk = createHaltedChunk(response);
    } else {
      chunk = createPendingWeakChunk(response);
    }
    chunks.set(id, chunk);
  }
  return chunk;
}
function initializeBlockedChunk<T>(response: Response, chunk: BlockedChunk<T>, value: T, reason: unknown): void {
  const resolveListeners = chunk.value;
  const initializedChunk: InitializedChunk<T> = chunk as unknown;
  initializedChunk.status = INITIALIZED;
  initializedChunk.value = value;
  initializedChunk.reason = reason;
  if (resolveListeners !== null) {
    wakeChunk(response, resolveListeners, value, initializedChunk);
  }
}
function initializeChunkIfUnblocked(response: Response, handler: InitializationHandler): void {
  if (handler.deps !== 0 || handler.errored) {
    return;
  }
  const chunk = handler.chunk;
  if (chunk === null) {
    return;
  }
  if ((chunk as SomeChunk<unknown>).status !== BLOCKED) {
    return;
  }
  initializeBlockedChunk(response, chunk, handler.value, handler.reason);
}
export const ELEMENT_FIELDS: {
  [key: string]: never;
} = Object.freeze({});
function isElementFields(parentObject: unknown): boolean {
  return usedWithSSR && parentObject === ELEMENT_FIELDS || parentObject[0] === REACT_ELEMENT_TYPE;
}
function fulfillReference(response: Response, reference: InitializationReference, value: unknown, fulfilledChunk: SomeChunk<unknown>): void {
  const {
    handler,
    parentObject,
    key,
    map,
    path
  } = reference;
  try {
    for (let i = 1; i < path.length; i++) {
      while (typeof value === 'object' && value !== null && value.$$typeof === REACT_LAZY_TYPE) {
        const referencedChunk: SomeChunk<unknown> = value._payload;
        if (referencedChunk === handler.chunk) {
          value = handler.value;
          continue;
        } else {
          switch (referencedChunk.status) {
            case RESOLVED_MODEL:
              initializeModelChunk(referencedChunk);
              break;
            case RESOLVED_MODULE:
              initializeModuleChunk(referencedChunk);
              break;
          }
          switch (referencedChunk.status) {
            case INITIALIZED:
              {
                value = referencedChunk.value;
                continue;
              }
            case BLOCKED:
              {
                const cyclicHandler = resolveBlockedCycle(referencedChunk, reference);
                if (cyclicHandler !== null) {
                  value = cyclicHandler.value;
                  continue;
                }
              }
            case PENDING:
            case PENDING_WEAK:
              {
                path.splice(0, i - 1);
                if (referencedChunk.value === null) {
                  referencedChunk.value = [reference];
                } else {
                  referencedChunk.value.push(reference);
                }
                if (referencedChunk.reason === null) {
                  referencedChunk.reason = [reference];
                } else {
                  referencedChunk.reason.push(reference);
                }
                return;
              }
            case HALTED:
              {
                return;
              }
            default:
              {
                rejectReference(response, reference.handler, referencedChunk.reason);
                return;
              }
          }
        }
      }
      const name = path[i];
      if (typeof value === 'object' && value !== null && hasOwnProperty.call(value, name)) {
        value = value[name];
      } else {
        throw new Error('Invalid reference.');
      }
    }
    while (typeof value === 'object' && value !== null && value.$$typeof === REACT_LAZY_TYPE) {
      const referencedChunk: SomeChunk<unknown> = value._payload;
      if (referencedChunk === handler.chunk) {
        value = handler.value;
        continue;
      } else {
        switch (referencedChunk.status) {
          case RESOLVED_MODEL:
            initializeModelChunk(referencedChunk);
            break;
          case RESOLVED_MODULE:
            initializeModuleChunk(referencedChunk);
            break;
        }
        switch (referencedChunk.status) {
          case INITIALIZED:
            {
              value = referencedChunk.value;
              continue;
            }
        }
      }
      break;
    }
    const mappedValue = map(response, value, parentObject, key);
    if (key !== __PROTO__ && (!usedWithSSR || parentObject !== ELEMENT_FIELDS)) {
      parentObject[key] = mappedValue;
    }
    if (key === '' && handler.value === null) {
      handler.value = mappedValue;
    }
    if (isElementFields(parentObject) && typeof handler.value === 'object' && handler.value !== null && handler.value.$$typeof === REACT_ELEMENT_TYPE) {
      const element: unknown = handler.value;
      switch (key) {
        case '3':
          element.props = mappedValue;
          break;
        case '4':
          break;
        case '5':
          break;
        default:
          break;
      }
    }
  } catch (error) {
    rejectReference(response, reference.handler, error);
    return;
  }
  handler.deps--;
  initializeChunkIfUnblocked(response, handler);
}
function rejectReference(response: Response, handler: InitializationHandler, error: unknown): void {
  if (handler.errored) {
    return;
  }
  const blockedValue = handler.value;
  const erroredHandler: ErroredInitializationHandler = handler as unknown;
  erroredHandler.errored = true;
  erroredHandler.value = null;
  erroredHandler.reason = error;
  const chunk = handler.chunk;
  if (chunk === null || chunk.status !== BLOCKED) {
    return;
  }
  triggerErrorOnChunk(response, chunk, error);
}
function waitForReference<T>(referencedChunk: PendingChunk<T> | PendingWeakChunk<T> | BlockedChunk<T>, parentObject: unknown, key: string, response: Response, map: (response: Response, model: unknown, parentObject: unknown, key: string) => T, path: Array<string>, isAwaitingDebugInfo: boolean): T {
  let handler: InitializationHandler;
  if (initializingHandler) {
    handler = initializingHandler;
    handler.deps++;
  } else {
    handler = initializingHandler = {
      parent: null,
      chunk: null,
      value: null,
      reason: null,
      deps: 1,
      errored: false
    };
  }
  const reference: InitializationReference = {
    handler,
    parentObject,
    key,
    map,
    path
  };
  if (referencedChunk.value === null) {
    referencedChunk.value = [reference];
  } else {
    referencedChunk.value.push(reference);
  }
  if (referencedChunk.reason === null) {
    referencedChunk.reason = [reference];
  } else {
    referencedChunk.reason.push(reference);
  }
  return null as unknown;
}
function loadServerReference<A extends unknown[], T>(response: Response, metaData: {
  id: unknown;
  bound: null | Thenable<Array<unknown>>;
  name?: string;
  env?: string;
  location?: ReactFunctionLocation;
}, parentObject: unknown, key: string): (...args) => Promise<T> {
  if (key === 'then') {
    return null as unknown;
  }
  const id = metaData.id;
  if (typeof id !== 'string') {
    return null as unknown;
  }
  if (!response._serverReferenceConfig) {
    return createBoundServerReference(metaData, response._callServer, response._encodeFormAction, undefined);
  }
  const serverReference: ClientReference<T> = resolveServerReference<unknown>(response._serverReferenceConfig, id);
  const bound = metaData.bound;
  let promise: null | Thenable<unknown> = preloadModule(serverReference);
  if (!promise) {
    if (bound instanceof ReactPromise) {
      promise = Promise.resolve(bound);
    } else {
      const resolvedValue = requireModule(serverReference) as unknown;
      registerBoundServerReference(resolvedValue, id, bound, response._encodeFormAction);
      return resolvedValue;
    }
  } else if (bound instanceof ReactPromise) {
    promise = Promise.all([promise, bound]);
  }
  let handler: InitializationHandler;
  if (initializingHandler) {
    handler = initializingHandler;
    handler.deps++;
  } else {
    handler = initializingHandler = {
      parent: null,
      chunk: null,
      value: null,
      reason: null,
      deps: 1,
      errored: false
    };
  }
  function fulfill(): void {
    let resolvedValue = requireModule(serverReference) as unknown;
    if (bound) {
      const promiseValue = (bound as unknown).value;
      const boundArgs: Array<unknown> = isArray(promiseValue) ? promiseValue.slice(0) : [];
      boundArgs.unshift(null);
      resolvedValue = resolvedValue.bind.apply(resolvedValue, boundArgs);
    }
    registerBoundServerReference(resolvedValue, id, bound, response._encodeFormAction);
    if (key !== __PROTO__ && (!usedWithSSR || parentObject !== ELEMENT_FIELDS)) {
      parentObject[key] = resolvedValue;
    }
    if (key === '' && handler.value === null) {
      handler.value = resolvedValue;
    }
    if (isElementFields(parentObject) && typeof handler.value === 'object' && handler.value !== null && handler.value.$$typeof === REACT_ELEMENT_TYPE) {
      const element: unknown = handler.value;
      switch (key) {
        case '3':
          element.props = resolvedValue;
          break;
        case '4':
          break;
      }
    }
    handler.deps--;
    initializeChunkIfUnblocked(response, handler);
  }
  function reject(error: unknown): void {
    if (handler.errored) {
      return;
    }
    const blockedValue = handler.value;
    const erroredHandler: ErroredInitializationHandler = handler as unknown;
    erroredHandler.errored = true;
    erroredHandler.value = null;
    erroredHandler.reason = error;
    const chunk = handler.chunk;
    if (chunk === null || chunk.status !== BLOCKED) {
      return;
    }
    triggerErrorOnChunk(response, chunk, error);
  }
  promise.then(fulfill, reject);
  return null as unknown;
}
function loadServerObjectReference(response: Response, metaData: {
  id: unknown;
  $$reference?: unknown;
}, parentObject: unknown, key: string): unknown {
  const existingReference = metaData.$$reference;
  if (existingReference !== undefined) {
    return existingReference;
  }
  const reference = createServerObjectReference(metaData.id);
  metaData.$$reference = reference;
  return reference;
}
function resolveLazy(value: unknown): unknown {
  while (typeof value === 'object' && value !== null && value.$$typeof === REACT_LAZY_TYPE) {
    const payload: SomeChunk<unknown> = value._payload;
    if (payload.status === INITIALIZED) {
      value = payload.value;
      continue;
    }
    break;
  }
  return value;
}
function transferReferencedDebugInfo(receivingChunk: null | BlockedChunk<unknown>, referencedChunk: SomeChunk<unknown>): void {}
const EMPTY_REFERENCE_PATH: Array<string> = [];
function getOutlinedModel<T>(response: Response, reference: string, parentObject: unknown, key: string, map: (response: Response, model: unknown, parentObject: unknown, key: string) => T): T {
  const id = parseInt(reference, 16);
  const path = reference.indexOf(':') === -1 ? EMPTY_REFERENCE_PATH : reference.split(':');
  const chunk = getChunk(response, id);
  if (enableProfilerTimer && enableComponentPerformanceTrack) {
    if (initializingChunk !== null && isArray(initializingChunk._children)) {
      initializingChunk._children.push(chunk);
    }
  }
  switch (chunk.status) {
    case RESOLVED_MODEL:
      initializeModelChunk(chunk);
      break;
    case RESOLVED_MODULE:
      initializeModuleChunk(chunk);
      break;
  }
  switch (chunk.status) {
    case INITIALIZED:
      let value = chunk.value;
      for (let i = 1; i < path.length; i++) {
        while (typeof value === 'object' && value !== null && value.$$typeof === REACT_LAZY_TYPE) {
          const referencedChunk: SomeChunk<unknown> = value._payload;
          switch (referencedChunk.status) {
            case RESOLVED_MODEL:
              initializeModelChunk(referencedChunk);
              break;
            case RESOLVED_MODULE:
              initializeModuleChunk(referencedChunk);
              break;
          }
          switch (referencedChunk.status) {
            case INITIALIZED:
              {
                value = referencedChunk.value;
                break;
              }
            case BLOCKED:
            case PENDING:
            case PENDING_WEAK:
              {
                return waitForReference(referencedChunk, parentObject, key, response, map, path.slice(i - 1), isInitializingDebugInfo);
              }
            case HALTED:
              {
                let handler: InitializationHandler;
                if (initializingHandler) {
                  handler = initializingHandler;
                  handler.deps++;
                } else {
                  handler = initializingHandler = {
                    parent: null,
                    chunk: null,
                    value: null,
                    reason: null,
                    deps: 1,
                    errored: false
                  };
                }
                return null as unknown;
              }
            default:
              {
                if (initializingHandler) {
                  const erroredHandler: ErroredInitializationHandler = initializingHandler as unknown;
                  erroredHandler.errored = true;
                  erroredHandler.value = null;
                  erroredHandler.reason = referencedChunk.reason;
                } else {
                  initializingHandler = {
                    parent: null,
                    chunk: null,
                    value: null,
                    reason: referencedChunk.reason,
                    deps: 0,
                    errored: true
                  };
                }
                return null as unknown;
              }
          }
        }
        const name = path[i];
        if (typeof value === 'object' && value !== null && (getPrototypeOf(value) === ObjectPrototype || getPrototypeOf(value) === ArrayPrototype) && hasOwnProperty.call(value, name)) {
          value = value[name];
        } else {
          throw new Error('Invalid reference.');
        }
      }
      while (typeof value === 'object' && value !== null && value.$$typeof === REACT_LAZY_TYPE) {
        const referencedChunk: SomeChunk<unknown> = value._payload;
        switch (referencedChunk.status) {
          case RESOLVED_MODEL:
            initializeModelChunk(referencedChunk);
            break;
          case RESOLVED_MODULE:
            initializeModuleChunk(referencedChunk);
            break;
        }
        switch (referencedChunk.status) {
          case INITIALIZED:
            {
              value = referencedChunk.value;
              continue;
            }
        }
        break;
      }
      const chunkValue = map(response, value, parentObject, key);
      return chunkValue;
    case PENDING:
    case PENDING_WEAK:
    case BLOCKED:
      return waitForReference(chunk, parentObject, key, response, map, path, isInitializingDebugInfo);
    case HALTED:
      {
        let handler: InitializationHandler;
        if (initializingHandler) {
          handler = initializingHandler;
          handler.deps++;
        } else {
          handler = initializingHandler = {
            parent: null,
            chunk: null,
            value: null,
            reason: null,
            deps: 1,
            errored: false
          };
        }
        return null as unknown;
      }
    default:
      if (initializingHandler) {
        const erroredHandler: ErroredInitializationHandler = initializingHandler as unknown;
        erroredHandler.errored = true;
        erroredHandler.value = null;
        erroredHandler.reason = chunk.reason;
      } else {
        initializingHandler = {
          parent: null,
          chunk: null,
          value: null,
          reason: chunk.reason,
          deps: 0,
          errored: true
        };
      }
      return null as unknown;
  }
}
function createMap(response: Response, model: Array<[unknown, unknown]>): Map<unknown, unknown> {
  return new Map(model);
}
function createSet(response: Response, model: Array<unknown>): Set<unknown> {
  return new Set(model);
}
function createBlob(response: Response, model: Array<unknown>): Blob {
  return new Blob(model.slice(1), {
    type: model[0]
  });
}
function createFormData(response: Response, model: Array<[unknown, unknown]>): FormData {
  const formData = new FormData();
  for (let i = 0; i < model.length; i++) {
    formData.append(model[i][0], model[i][1]);
  }
  return formData;
}
function applyConstructor(response: Response, model: unknown, parentObject: unknown, key: string): void {
  Object.setPrototypeOf(parentObject, model.prototype);
  return undefined;
}
function defineLazyGetter<T>(response: Response, chunk: SomeChunk<T>, parentObject: unknown, key: string): unknown {
  if (key !== __PROTO__) {
    Object.defineProperty(parentObject, key, {
      get: function () {
        if (chunk.status === RESOLVED_MODEL) {
          initializeModelChunk(chunk);
        }
        switch (chunk.status) {
          case INITIALIZED:
            {
              return chunk.value;
            }
          case ERRORED:
            throw chunk.reason;
        }
        return OMITTED_PROP_ERROR;
      },
      set: function () {},
      enumerable: true,
      configurable: false
    });
  }
  return null;
}
function extractIterator(response: Response, model: Array<unknown>): Iterator<unknown> {
  return model[Symbol.iterator]();
}
function createModel(response: Response, model: unknown, parentObject: unknown, key: string): unknown {
  if (key === 'then' && typeof model === 'function') {
    return null;
  }
  return model;
}
const mightHaveStaticConstructor = /\bclass\b.*\bstatic\b/;
function getInferredFunctionApproximate(code: string): () => void {
  let slicedCode;
  if (code.startsWith('Object.defineProperty(')) {
    slicedCode = code.slice('Object.defineProperty('.length);
  } else if (code.startsWith('(')) {
    slicedCode = code.slice(1);
  } else {
    slicedCode = code;
  }
  if (slicedCode.startsWith('async function')) {
    const idx = slicedCode.indexOf('(', 14);
    if (idx !== -1) {
      const name = slicedCode.slice(14, idx).trim();
      return (0, eval)('({' + JSON.stringify(name) + ':async function(){}})')[name];
    }
  } else if (slicedCode.startsWith('function')) {
    const idx = slicedCode.indexOf('(', 8);
    if (idx !== -1) {
      const name = slicedCode.slice(8, idx).trim();
      return (0, eval)('({' + JSON.stringify(name) + ':function(){}})')[name];
    }
  } else if (slicedCode.startsWith('class')) {
    const idx = slicedCode.indexOf('{', 5);
    if (idx !== -1) {
      const name = slicedCode.slice(5, idx).trim();
      return (0, eval)('({' + JSON.stringify(name) + ':class{}})')[name];
    }
  }
  return function () {};
}
export function decodeModelString(weakResponse: WeakResponse, parentObject: unknown, key: string, value: string): unknown {
  return parseModelString(unwrapWeakResponse(weakResponse), parentObject, key, value);
}
function parseModelString(response: Response, parentObject: unknown, key: string, value: string): unknown {
  if (value[0] === '$') {
    if (value === '$') {
      if (key === '0') {
        beginElement();
      }
      return REACT_ELEMENT_TYPE;
    }
    switch (value[1]) {
      case '$':
        {
          return value.slice(1);
        }
      case 'L':
        {
          const id = parseInt(value.slice(2), 16);
          const chunk = getChunk(response, id);
          if (enableProfilerTimer && enableComponentPerformanceTrack) {
            if (initializingChunk !== null && isArray(initializingChunk._children)) {
              initializingChunk._children.push(chunk);
            }
          }
          return createLazyChunkWrapper(chunk, 0);
        }
      case '@':
        {
          const id = parseInt(value.slice(2), 16);
          const chunk = getChunk(response, id);
          if (enableProfilerTimer && enableComponentPerformanceTrack) {
            if (initializingChunk !== null && isArray(initializingChunk._children)) {
              initializingChunk._children.push(chunk);
            }
          }
          return chunk;
        }
      case 'w':
        {
          if (enableFlightWeakThenables) {
            const id = parseInt(value.slice(2), 16);
            const chunk = getWeakChunk(response, id);
            if (enableProfilerTimer && enableComponentPerformanceTrack) {
              if (initializingChunk !== null && isArray(initializingChunk._children)) {
                initializingChunk._children.push(chunk);
              }
            }
            return chunk;
          }
          return undefined;
        }
      case 'S':
        {
          return Symbol.for(value.slice(2));
        }
      case 'y':
        {
          if (enableFlightLedgers) {
            const record = getResponseLedgers(response).totals.get(parseInt(value.slice(2), 16));
            if (record !== undefined) {
              const chunk = record.chunk;
              if (enableProfilerTimer && enableComponentPerformanceTrack) {
                if (initializingChunk !== null && isArray(initializingChunk._children)) {
                  initializingChunk._children.push(chunk);
                }
              }
              return chunk;
            }
          }
          return undefined;
        }
      case 'h':
        {
          const ref = value.slice(2);
          return getOutlinedModel(response, ref, parentObject, key, loadServerReference);
        }
      case 'H':
        {
          if (enableFlightObjectReferences) {
            const ref = value.slice(2);
            return getOutlinedModel(response, ref, parentObject, key, loadServerObjectReference);
          }
          return undefined;
        }
      case 'T':
        {
          const reference = '$' + value.slice(2);
          const temporaryReferences = response._tempRefs;
          if (temporaryReferences == null) {
            throw new Error('Missing a temporary reference set but the RSC response returned a temporary reference. ' + 'Pass a temporaryReference option with the set that was used with the reply.');
          }
          return readTemporaryReference(temporaryReferences, reference);
        }
      case 'Q':
        {
          const ref = value.slice(2);
          return getOutlinedModel(response, ref, parentObject, key, createMap);
        }
      case 'W':
        {
          const ref = value.slice(2);
          return getOutlinedModel(response, ref, parentObject, key, createSet);
        }
      case 'B':
        {
          const ref = value.slice(2);
          return getOutlinedModel(response, ref, parentObject, key, createBlob);
        }
      case 'K':
        {
          const ref = value.slice(2);
          return getOutlinedModel(response, ref, parentObject, key, createFormData);
        }
      case 'Z':
        {
          {
            return resolveErrorProd(response);
          }
        }
      case 'i':
        {
          const ref = value.slice(2);
          return getOutlinedModel(response, ref, parentObject, key, extractIterator);
        }
      case 'I':
        {
          return Infinity;
        }
      case '-':
        {
          if (value === '$-0') {
            return -0;
          } else {
            return -Infinity;
          }
        }
      case 'N':
        {
          return NaN;
        }
      case 'u':
        {
          return undefined;
        }
      case 'D':
        {
          return new Date(Date.parse(value.slice(2)));
        }
      case 'n':
        {
          return BigInt(value.slice(2));
        }
      case 'P':
        {}
      case 'E':
        {}
      case 'Y':
        {}
      default:
        {
          const ref = value.slice(1);
          return getOutlinedModel(response, ref, parentObject, key, createModel);
        }
    }
  }
  return value;
}
function parseModelTuple(response: Response, value: {
  [key: string]: JSONValue;
} | JSONValue[]): unknown {
  const tuple: [unknown, unknown, unknown, unknown] = value as unknown;
  if (tuple[0] === REACT_ELEMENT_TYPE) {
    return createElement(response, tuple[1], tuple[2], tuple[3], null, null, 0);
  }
  return value;
}
function missingCall() {
  throw new Error('Trying to call a function from "use server" but the callServer option ' + 'was not implemented in your router runtime.');
}
function markIOStarted() {
  this._debugIOStarted = true;
}
function ResponseInstance(bundlerConfig: ServerConsumerModuleMap, serverReferenceConfig: null | ServerManifest, moduleLoading: ModuleLoading, callServer: void | CallServerCallback, encodeFormAction: void | EncodeFormActionCallback, nonce: void | string, temporaryReferences: void | TemporaryReferenceSet, allowPartialStream: boolean, findSourceMapURL: void | FindSourceMapURLCallback, replayConsole: boolean, environmentName: void | string, debugStartTime: void | number, debugEndTime: void | number, debugChannel: void | DebugChannel, debugRequestId: string | void) {
  const chunks: Map<number, SomeChunk<unknown>> = new Map();
  this._bundlerConfig = bundlerConfig;
  this._serverReferenceConfig = serverReferenceConfig;
  this._moduleLoading = moduleLoading;
  this._callServer = callServer !== undefined ? callServer : missingCall;
  this._encodeFormAction = encodeFormAction;
  this._nonce = nonce;
  this._chunks = chunks;
  this._stringDecoder = createStringDecoder(true);
  this._closed = false;
  this._closedReason = null;
  this._allowPartialStream = allowPartialStream;
  this._tempRefs = temporaryReferences;
  if (enableFlightLedgers) {
    this._ledgers = null;
  }
  if (usedWithSSR) {
    this._readerContext = null;
  }
  if (enableProfilerTimer && enableComponentPerformanceTrack) {
    this._timeOrigin = 0;
    this._pendingInitialRender = null;
  }
  if (enableProfilerTimer && enableComponentPerformanceTrack) {
    if (replayConsole) {
      markAllTracksInOrder();
    }
  }
}
export function createResponse(bundlerConfig: ServerConsumerModuleMap, serverReferenceConfig: null | ServerManifest, moduleLoading: ModuleLoading, callServer: void | CallServerCallback, encodeFormAction: void | EncodeFormActionCallback, nonce: void | string, temporaryReferences: void | TemporaryReferenceSet, allowPartialStream: boolean, findSourceMapURL: void | FindSourceMapURLCallback, replayConsole: boolean, environmentName: void | string, debugStartTime: void | number, debugEndTime: void | number, debugChannel: void | DebugChannel, debugRequestId: string | void): WeakResponse {
  return getWeakResponse(new ResponseInstance(bundlerConfig, serverReferenceConfig, moduleLoading, callServer, encodeFormAction, nonce, temporaryReferences, allowPartialStream, findSourceMapURL, replayConsole, environmentName, debugStartTime, debugEndTime, debugChannel, debugRequestId));
}
export type StreamState = {
  _rowState: RowParserState;
  _rowID: number;
  _rowTag: number;
  _rowLength: number;
  _buffer: Array<Uint8Array>;
  _debugInfo: ReactIOInfo;
  _debugTargetChunkSize: number;
};
export function createStreamState(weakResponse: WeakResponse, streamDebugValue: unknown): StreamState {
  const streamState: StreamState = {
    _rowState: 0,
    _rowID: 0,
    _rowTag: 0,
    _rowLength: 0,
    _buffer: []
  } as Omit<StreamState, "_debugInfo" | "_debugTargetChunkSize"> as unknown;
  return streamState;
}
const MIN_CHUNK_SIZE = 65536;
function incrementChunkDebugInfo(streamState: StreamState, chunkLength: number): void {}
function addAsyncInfo(chunk: SomeChunk<unknown>, asyncInfo: ReactAsyncInfo): void {
  const value = resolveLazy(chunk.value);
  if (typeof value === 'object' && value !== null && (isArray(value) || typeof value[ASYNC_ITERATOR] === 'function' || value.$$typeof === REACT_ELEMENT_TYPE || value.$$typeof === REACT_LAZY_TYPE)) {
    if (isArray(value._debugInfo)) {
      value._debugInfo.push(asyncInfo);
    } else if (!Object.isFrozen(value)) {
      Object.defineProperty(value as unknown, '_debugInfo', {
        configurable: false,
        enumerable: false,
        writable: true,
        value: [asyncInfo]
      });
    }
  } else {
    chunk._debugInfo.push(asyncInfo);
  }
}
function resolveChunkDebugInfo(response: Response, streamState: StreamState, chunk: SomeChunk<unknown>): void {}
function resolveDebugHalt(response: Response, id: number): void {
  const chunks = response._chunks;
  let chunk = chunks.get(id);
  if (!chunk) {
    chunks.set(id, chunk = createPendingChunk(response));
  } else {}
  if (chunk.status !== PENDING && chunk.status !== PENDING_WEAK && chunk.status !== BLOCKED) {
    return;
  }
  haltChunk(response, chunk);
}
function resolveModel(response: Response, id: number, model: UninitializedModel, streamState: StreamState): void {
  const chunks = response._chunks;
  const chunk = chunks.get(id);
  if (!chunk) {
    const newChunk: ResolvedModelChunk<unknown> = createResolvedModelChunk(response, model);
    chunks.set(id, newChunk);
  } else {
    resolveModelChunk(response, chunk, model);
  }
}
function resolveText(response: Response, id: number, text: string, streamState: StreamState): void {
  const chunks = response._chunks;
  const chunk = chunks.get(id);
  if (chunk && chunk.status !== PENDING) {
    const streamChunk: InitializedStreamChunk<unknown> = chunk as unknown;
    const controller = streamChunk.reason;
    controller.enqueueValue(text);
    return;
  }
  if (chunk) {
    releasePendingChunk(response, chunk);
  }
  const newChunk = createInitializedTextChunk(response, text);
  chunks.set(id, newChunk);
}
function resolveBuffer(response: Response, id: number, buffer: $ArrayBufferView | ArrayBuffer, streamState: StreamState): void {
  const chunks = response._chunks;
  const chunk = chunks.get(id);
  if (chunk && chunk.status !== PENDING) {
    const streamChunk: InitializedStreamChunk<unknown> = chunk as unknown;
    const controller = streamChunk.reason;
    controller.enqueueValue(buffer);
    return;
  }
  if (chunk) {
    releasePendingChunk(response, chunk);
  }
  const newChunk = createInitializedBufferChunk(response, buffer);
  chunks.set(id, newChunk);
}
function resolveModule(response: Response, id: number, model: UninitializedModel, streamState: StreamState): void {
  const chunks = response._chunks;
  const chunk = chunks.get(id);
  const prevHandler = initializingHandler;
  initializingHandler = null;
  let clientReferenceMetadata: ClientReferenceMetadata;
  try {
    clientReferenceMetadata = parseModel(response, model);
    if (initializingHandler !== null) {
      throw new Error('A client reference was blocked on a row that has not been received yet. ' + 'This is a bug in React.');
    }
  } finally {
    initializingHandler = prevHandler;
  }
  const clientReference = resolveClientReference<unknown>(response._bundlerConfig, clientReferenceMetadata);
  const readerContext = usedWithSSR ? response._readerContext : null;
  if (readerContext === null) {
    prepareDestinationForModule(response._moduleLoading, response._nonce, clientReferenceMetadata);
  } else {
    readerContext(prepareDestinationForModule.bind(null, response._moduleLoading, response._nonce, clientReferenceMetadata));
  }
  const promise = preloadModule(clientReference);
  if (promise) {
    let blockedChunk: BlockedChunk<unknown>;
    if (!chunk) {
      blockedChunk = createBlockedChunk(response);
      chunks.set(id, blockedChunk);
    } else {
      releasePendingChunk(response, chunk);
      blockedChunk = chunk as unknown;
      blockedChunk.status = BLOCKED;
    }
    promise.then(() => resolveModuleChunk(response, blockedChunk, clientReference), error => triggerErrorOnChunk(response, blockedChunk, error));
  } else {
    if (!chunk) {
      const newChunk = createResolvedModuleChunk(response, clientReference);
      chunks.set(id, newChunk);
    } else {
      resolveModuleChunk(response, chunk, clientReference);
    }
  }
}
function resolveStream<T extends ReadableStream | $AsyncIterable<unknown, unknown, void>>(response: Response, id: number, stream: T, controller: FlightStreamController, streamState: StreamState): void {
  const chunks = response._chunks;
  const chunk = chunks.get(id);
  if (!chunk) {
    const newChunk = createInitializedStreamChunk(response, stream, controller);
    chunks.set(id, newChunk);
    return;
  }
  if (chunk.status !== PENDING) {
    return;
  }
  const resolveListeners = chunk.value;
  const resolvedChunk: InitializedStreamChunk<T> = chunk as unknown;
  resolvedChunk.status = INITIALIZED;
  resolvedChunk.value = stream;
  resolvedChunk.reason = controller;
  if (resolveListeners !== null) {
    wakeChunk(response, resolveListeners, chunk.value, chunk as unknown);
  } else {}
}
function startReadableStream<T>(response: Response, id: number, type: void | "bytes", streamState: StreamState): void {
  let controller: ReadableStreamController = null as unknown;
  let closed = false;
  const stream = new ReadableStream({
    type: type,
    start(c) {
      controller = c;
    }
  });
  let previousBlockedChunk: SomeChunk<T> | null = null;
  const flightController = {
    enqueueValue(value: T): void {
      if (previousBlockedChunk === null) {
        controller.enqueue(value);
      } else {
        previousBlockedChunk.then(function () {
          controller.enqueue(value);
        });
      }
    },
    enqueueModel(json: UninitializedModel): void {
      if (previousBlockedChunk === null) {
        const chunk: ResolvedModelChunk<T> = createResolvedModelChunk(response, json);
        initializeModelChunk(chunk);
        const initializedChunk: SomeChunk<T> = chunk;
        if (initializedChunk.status === INITIALIZED) {
          controller.enqueue(initializedChunk.value);
        } else {
          chunk.then(v => controller.enqueue(v), e => controller.error(e as unknown));
          previousBlockedChunk = chunk;
        }
      } else {
        const blockedChunk = previousBlockedChunk;
        const chunk: SomeChunk<T> = createPendingChunk(response);
        chunk.then(v => controller.enqueue(v), e => controller.error(e as unknown));
        previousBlockedChunk = chunk;
        blockedChunk.then(function () {
          if (previousBlockedChunk === chunk) {
            previousBlockedChunk = null;
          }
          resolveModelChunk(response, chunk, json);
        });
      }
    },
    close(json: UninitializedModel): void {
      if (closed) {
        return;
      }
      closed = true;
      if (previousBlockedChunk === null) {
        controller.close();
      } else {
        const blockedChunk = previousBlockedChunk;
        previousBlockedChunk = null;
        blockedChunk.then(() => controller.close());
      }
    },
    error(error: unknown): void {
      if (closed) {
        return;
      }
      closed = true;
      if (previousBlockedChunk === null) {
        controller.error(error);
      } else {
        const blockedChunk = previousBlockedChunk;
        previousBlockedChunk = null;
        blockedChunk.then(() => controller.error(error as unknown));
      }
    }
  };
  resolveStream(response, id, stream, flightController, streamState);
}
function asyncIterator() {
  return this;
}
function createIterator<T>(next: (arg: void) => SomeChunk<IteratorResult<T, T>>): $AsyncIterator<T, T, void> {
  const iterator: unknown = {
    next: next
  };
  (iterator as unknown)[ASYNC_ITERATOR] = asyncIterator;
  return iterator;
}
function startAsyncIterable<T>(response: Response, id: number, iterator: boolean, streamState: StreamState): void {
  const buffer: Array<SomeChunk<IteratorResult<T, T>>> = [];
  let closed = false;
  let nextWriteIndex = 0;
  const flightController = {
    enqueueValue(value: T): void {
      if (nextWriteIndex === buffer.length) {
        buffer[nextWriteIndex] = createInitializedIteratorResultChunk(response, value, false);
      } else {
        const chunk: PendingChunk<IteratorResult<T, T>> = buffer[nextWriteIndex] as unknown;
        const resolveListeners = chunk.value;
        const rejectListeners = chunk.reason;
        const initializedChunk: InitializedChunk<IteratorResult<T, T>> = chunk as unknown;
        initializedChunk.status = INITIALIZED;
        initializedChunk.value = {
          done: false,
          value: value
        };
        initializedChunk.reason = null;
        if (resolveListeners !== null) {
          wakeChunkIfInitialized(response, chunk, resolveListeners, rejectListeners);
        }
      }
      nextWriteIndex++;
    },
    enqueueModel(value: UninitializedModel): void {
      if (nextWriteIndex === buffer.length) {
        buffer[nextWriteIndex] = createResolvedIteratorResultChunk(response, value, false);
      } else {
        resolveIteratorResultChunk(response, buffer[nextWriteIndex], value, false);
      }
      nextWriteIndex++;
    },
    close(value: UninitializedModel): void {
      if (closed) {
        return;
      }
      closed = true;
      if (nextWriteIndex === buffer.length) {
        buffer[nextWriteIndex] = createResolvedIteratorResultChunk(response, value, true);
      } else {
        resolveIteratorResultChunk(response, buffer[nextWriteIndex], value, true);
      }
      nextWriteIndex++;
      while (nextWriteIndex < buffer.length) {
        resolveIteratorResultChunk(response, buffer[nextWriteIndex++], '"$undefined"', true);
      }
    },
    error(error: Error): void {
      if (closed) {
        return;
      }
      closed = true;
      if (nextWriteIndex === buffer.length) {
        buffer[nextWriteIndex] = createPendingChunk<IteratorResult<T, T>>(response);
      }
      while (nextWriteIndex < buffer.length) {
        triggerErrorOnChunk(response, buffer[nextWriteIndex++], error);
      }
    }
  };
  const iterable: $AsyncIterable<T, T, void> = {} as unknown;
  iterable[ASYNC_ITERATOR] = (): $AsyncIterator<T, T, void> => {
    let nextReadIndex = 0;
    return createIterator(arg => {
      if (arg !== undefined) {
        throw new Error('Values cannot be passed to next() of AsyncIterables passed to Client Components.');
      }
      if (nextReadIndex === buffer.length) {
        if (closed) {
          return new ReactPromise(INITIALIZED, {
            done: true,
            value: undefined
          }, null);
        }
        buffer[nextReadIndex] = createPendingChunk<IteratorResult<T, T>>(response);
      }
      return buffer[nextReadIndex++];
    });
  };
  resolveStream(response, id, iterator ? iterable[ASYNC_ITERATOR]() : iterable, flightController, streamState);
}
function stopStream(response: Response, id: number, row: UninitializedModel): void {
  const chunks = response._chunks;
  const chunk = chunks.get(id);
  if (!chunk || chunk.status !== INITIALIZED) {
    return;
  }
  const streamChunk: InitializedStreamChunk<unknown> = chunk as unknown;
  const controller = streamChunk.reason;
  controller.close(row === '' ? '"$undefined"' : row);
}
type ErrorWithDigest = Error & {
  digest?: string;
};
function resolveErrorProd(response: Response): Error {
  const error = new Error('An error occurred in the Server Components render. The specific message is omitted in production' + ' builds to avoid leaking sensitive details. A digest property is included on this error instance which' + ' may provide additional details about the nature of the error.');
  error.stack = 'Error: ' + error.message;
  return error;
}
function resolveErrorDev(response: Response, errorInfo: ReactErrorInfoDev): Error {
  const name = errorInfo.name;
  const message = errorInfo.message;
  const stack = errorInfo.stack;
  const env = errorInfo.env;
  {
    throw new Error('resolveErrorDev should never be called in production mode. Use resolveErrorProd instead. This is a bug in React.');
  }
  let error;
  const isAggregateError = typeof AggregateError !== 'undefined' && 'errors' in errorInfo;
  const callStack = buildFakeCallStack(response, stack, env, false, isAggregateError ? AggregateError.bind(null, [], message || 'An error occurred in the Server Components render but no message was provided') : Error.bind(null, message || 'An error occurred in the Server Components render but no message was provided'));
  let ownerTask: null | ConsoleTask = null;
  if (errorInfo.owner != null) {
    const ownerRef = errorInfo.owner.slice(1);
    const owner = getOutlinedModel(response, ownerRef, {}, '', createModel);
    if (owner !== null) {
      ownerTask = initializeFakeTask(response, owner);
    }
  }
  if (ownerTask === null) {
    const rootTask = getRootTask(response, env);
    if (rootTask != null) {
      error = rootTask.run(callStack);
    } else {
      error = callStack();
    }
  } else {
    error = ownerTask.run(callStack);
  }
  (error as unknown).name = name;
  (error as unknown).environmentName = env;
  return error;
}
function resolveErrorModel(response: Response, id: number, row: UninitializedModel, streamState: StreamState): void {
  const chunks = response._chunks;
  const chunk = chunks.get(id);
  const errorInfo = JSON.parse(row);
  let error;
  {
    error = resolveErrorProd(response);
  }
  (error as unknown).digest = errorInfo.digest;
  const errorWithDigest: ErrorWithDigest = error as unknown;
  if (!chunk) {
    const newChunk: ErroredChunk<unknown> = createErrorChunk(response, errorWithDigest);
    chunks.set(id, newChunk);
  } else {
    triggerErrorOnChunk(response, chunk, errorWithDigest);
  }
}
function resolveHint<Code extends HintCode>(response: Response, code: Code, model: UninitializedModel): void {
  const hintModel: HintModel<Code> = parseModel(response, model);
  const readerContext = usedWithSSR ? response._readerContext : null;
  if (readerContext === null) {
    dispatchHint(code, hintModel);
  } else {
    readerContext(dispatchHint.bind(null, code, hintModel));
  }
}
type LedgerTotalRecord = {
  chunk: SomeChunk<unknown>;
  type: Ledger<never>;
  pendingCaptureUnits: Array<UnitRecord>;
  graph: null | LedgerGraph;
  cell: null | LedgerCell;
  visitedUnits: null | WeakSet<UnitRecord>;
  entries: null | Array<unknown>;
};
type ResponseLedgers = {
  totals: Map<number, LedgerTotalRecord>;
  types: Map<number, Ledger<never>>;
  units: Map<number, UnitRecord>;
  isTracking: boolean;
  dirtyUnits: null | UnitRecord;
  closed: boolean;
};
function getResponseLedgers(response: Response): ResponseLedgers {
  let ledgers = response._ledgers;
  if (ledgers === null) {
    response._ledgers = ledgers = {
      totals: new Map(),
      types: new Map(),
      units: new Map(),
      isTracking: false,
      dirtyUnits: null,
      closed: false
    };
  }
  return ledgers;
}
function resolveLedgerTotalsAtClose(response: Response): void {
  if (!enableFlightLedgers) {
    return;
  }
  const ledgers = response._ledgers;
  if (ledgers !== null) {
    ledgers.closed = true;
    ledgers.totals.forEach(record => {
      const chunk = record.chunk;
      if (chunk.status === PENDING) {
        releasePendingChunk(response, chunk);
        const resolveListeners = chunk.value;
        const rejectListeners = chunk.reason;
        const resolvedChunk: ResolvedLedgerChunk<unknown> = chunk as unknown;
        resolvedChunk.status = RESOLVED_LEDGER;
        resolvedChunk.value = record;
        resolvedChunk.reason = null;
        if (resolveListeners !== null) {
          initializeLedgerChunk(resolvedChunk);
          wakeChunkIfInitialized(response, chunk, resolveListeners, rejectListeners);
        } else if (record.cell !== null) {
          initializeLedgerChunk(resolvedChunk);
        }
      }
    });
  }
}
function initializeLedgerChunk<T>(chunk: ResolvedLedgerChunk<T>): void {
  const record = chunk.value;
  const response = chunk.reason;
  const state = cloneLedgerCellValue(readLedgerTotal(record));
  const total = state === null ? undefined : state;
  const initializedChunk: InitializedChunk<unknown> = chunk as unknown;
  initializedChunk.status = INITIALIZED;
  initializedChunk.value = total;
  initializedChunk.reason = null;
}
function resolveLedgerType(response: Response, id: number, row: string): void {
  let kind: LedgerKind;
  switch (row.charCodeAt(0)) {
    case 48:
      kind = BIT_LEDGER;
      break;
    case 49:
      kind = MASK_LEDGER;
      break;
    case 50:
      kind = MIN_LEDGER;
      break;
    case 51:
      kind = MAX_LEDGER;
      break;
    case 52:
      kind = SET_LEDGER;
      break;
    default:
      return;
  }
  getResponseLedgers(response).types.set(id, {
    kind
  });
}
function resolveLedgerTotal(response: Response, id: number, row: string): void {
  const typeId = parseInt(row, 16);
  const ledgers = getResponseLedgers(response);
  const type = ledgers.types.get(typeId);
  if (type === undefined) {
    return;
  }
  const chunk: SomeChunk<unknown> = createPendingChunk(response);
  const record: LedgerTotalRecord = {
    chunk,
    type,
    pendingCaptureUnits: [],
    graph: ledgers,
    cell: null,
    visitedUnits: null,
    entries: null
  };
  ledgers.totals.set(id, record);
  const decoded: DecodedLedgerTotal = chunk as unknown;
  decoded.$$typeof = REACT_LEDGER_TOTAL_TYPE;
  decoded.total = record;
}
function getOrCreateUnit(ledgers: ResponseLedgers, id: number): UnitRecord {
  let unit = ledgers.units.get(id);
  if (unit === undefined) {
    unit = {
      children: null,
      capturedLedgers: null,
      cells: null,
      references: null,
      isQueued: false,
      nextDirty: null,
      newEntries: null
    };
    ledgers.units.set(id, unit);
  }
  return unit;
}
function markUnitDirty(ledgers: ResponseLedgers, unit: UnitRecord): void {
  if (!ledgers.isTracking || unit.isQueued) {
    return;
  }
  unit.isQueued = true;
  unit.nextDirty = ledgers.dirtyUnits;
  ledgers.dirtyUnits = unit;
}
function resolveUnitDeclaration(response: Response, id: number, row: string): void {
  const declaration: LedgerUnitDeclaration = parseModel(response, row);
  const ledgers = getResponseLedgers(response);
  const units = ledgers.units;
  const unit = getOrCreateUnit(ledgers, id);
  const creatorId = declaration[0];
  if (creatorId !== null) {
    const creator = units.get(parseInt(creatorId, 16));
    if (creator !== undefined) {
      let children = creator.children;
      if (children === null) {
        creator.children = children = [];
      }
      children.push(unit);
      markUnitDirty(ledgers, creator);
    }
  }
  const totalIds = declaration[1];
  if (totalIds.length !== 0) {
    const totals = ledgers.totals;
    const list: Array<Ledger<never>> = [];
    for (let i = 0; i < totalIds.length; i++) {
      const record = totals.get(parseInt(totalIds[i], 16));
      if (record !== undefined) {
        list.push(record.type);
        record.pendingCaptureUnits.push(unit);
      }
    }
    unit.capturedLedgers = list;
  }
  markUnitDirty(ledgers, unit);
}
function resolveLedgerDelta(response: Response, id: number, row: string): void {
  const delta: [string, unknown] = parseModel(response, row);
  const ledgers = getResponseLedgers(response);
  const unit = ledgers.units.get(id);
  if (unit === undefined) {
    return;
  }
  const type = ledgers.types.get(parseInt(delta[0], 16));
  if (type === undefined) {
    return;
  }
  markUnitDirty(ledgers, unit);
  let cells = unit.cells;
  if (cells === null) {
    unit.cells = cells = new Map();
  }
  let cell = cells.get(type);
  if (cell === undefined) {
    cells.set(type, cell = createLedgerCell(type));
  }
  switch (cell.kind) {
    case BIT_LEDGER:
      cell.state = true;
      break;
    case MASK_LEDGER:
      {
        const state: number = delta[1];
        cell.state = (cell.state | state) >>> 0;
        break;
      }
    case MIN_LEDGER:
      {
        const state: number = delta[1];
        const previous = cell.state;
        if (previous === null || state < previous) {
          cell.state = state;
        }
        break;
      }
    case MAX_LEDGER:
      {
        const state: number = delta[1];
        const previous = cell.state;
        if (previous === null || state > previous) {
          cell.state = state;
        }
        break;
      }
    default:
      {
        const entries: Array<unknown> = delta[1];
        const state = cell.state;
        let added: void | Array<unknown>;
        if (unit.isQueued) {
          let newEntries = unit.newEntries;
          if (newEntries === null) {
            unit.newEntries = newEntries = new Map();
          }
          added = newEntries.get(type);
          if (added === undefined) {
            newEntries.set(type, added = []);
          }
        }
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          if (added === undefined) {
            state.add(entry);
          } else if (!state.has(entry)) {
            state.add(entry);
            added.push(entry);
          }
        }
      }
  }
}
function resolveUnitReferences(response: Response, id: number, row: string): void {
  const references: LedgerReferencesRow = parseModel(response, row);
  const ledgers = getResponseLedgers(response);
  const units = ledgers.units;
  const unit = units.get(id);
  if (unit === undefined) {
    return;
  }
  markUnitDirty(ledgers, unit);
  let list = unit.references;
  if (list === null) {
    unit.references = list = [];
  }
  for (let i = 0; i < references.length; i++) {
    const target = getOrCreateUnit(ledgers, parseInt(references[i], 16));
    list.push(target);
  }
}
const supportsCreateTask = false;
type FakeFunction<T> = (arg0: () => T) => T;
const fakeFunctionCache: Map<string, FakeFunction<unknown>> = null as unknown;
let fakeFunctionIdx = 0;
function createFakeFunction<T>(name: string, filename: string, sourceMap: null | string, line: number, col: number, enclosingLine: number, enclosingCol: number, environmentName: string): FakeFunction<T> {
  const comment = '/* This module was rendered by a Server Component. Turn on Source Maps to see the server source. */';
  if (!name) {
    name = '<anonymous>';
  }
  const encodedName = JSON.stringify(name);
  let code;
  if (enclosingLine < 1) {
    enclosingLine = 0;
  } else {
    enclosingLine--;
  }
  if (enclosingCol < 1) {
    enclosingCol = 0;
  } else {
    enclosingCol--;
  }
  if (line < 1) {
    line = 0;
  } else {
    line--;
  }
  if (col < 1) {
    col = 0;
  } else {
    col--;
  }
  if (line < enclosingLine || line === enclosingLine && col < enclosingCol) {
    enclosingLine = 0;
    enclosingCol = 0;
  }
  if (line < 1) {
    const minCol = encodedName.length + 3;
    let enclosingColDistance = enclosingCol - minCol;
    if (enclosingColDistance < 0) {
      enclosingColDistance = 0;
    }
    let colDistance = col - enclosingColDistance - minCol - 3;
    if (colDistance < 0) {
      colDistance = 0;
    }
    code = '({' + encodedName + ':' + ' '.repeat(enclosingColDistance) + '_=>' + ' '.repeat(colDistance) + '_()})';
  } else if (enclosingLine < 1) {
    const minCol = encodedName.length + 3;
    let enclosingColDistance = enclosingCol - minCol;
    if (enclosingColDistance < 0) {
      enclosingColDistance = 0;
    }
    code = '({' + encodedName + ':' + ' '.repeat(enclosingColDistance) + '_=>' + '\n'.repeat(line - enclosingLine) + ' '.repeat(col) + '_()})';
  } else if (enclosingLine === line) {
    let colDistance = col - enclosingCol - 3;
    if (colDistance < 0) {
      colDistance = 0;
    }
    code = '\n'.repeat(enclosingLine - 1) + '({' + encodedName + ':\n' + ' '.repeat(enclosingCol) + '_=>' + ' '.repeat(colDistance) + '_()})';
  } else {
    code = '\n'.repeat(enclosingLine - 1) + '({' + encodedName + ':\n' + ' '.repeat(enclosingCol) + '_=>' + '\n'.repeat(line - enclosingLine) + ' '.repeat(col) + '_()})';
  }
  if (enclosingLine < 1) {
    code = code + '\n' + comment;
  } else {
    code = comment + code;
  }
  if (filename.startsWith('/')) {
    filename = 'file://' + filename;
  }
  if (sourceMap) {
    code += '\n//# sourceURL=about://React/' + encodeURIComponent(environmentName) + '/' + encodeURI(filename) + '?' + fakeFunctionIdx++;
    code += '\n//# sourceMappingURL=' + sourceMap;
  } else if (filename) {
    code += '\n//# sourceURL=' + encodeURI(filename);
  } else {
    code += '\n//# sourceURL=<anonymous>';
  }
  let fn: FakeFunction<T>;
  try {
    fn = (0, eval)(code)[name];
  } catch (x) {
    fn = function (_) {
      return _();
    };
    Object.defineProperty(fn, 'name', {
      value: name
    });
  }
  return fn;
}
function buildFakeCallStack<T>(response: Response, stack: ReactStackTrace, environmentName: string, useEnclosingLine: boolean, innerCall: () => T): () => T {
  let callStack = innerCall;
  for (let i = 0; i < stack.length; i++) {
    const frame = stack[i];
    const frameKey = frame.join('-') + '-' + environmentName + (useEnclosingLine ? '-e' : '-n');
    let fn = fakeFunctionCache.get(frameKey);
    if (fn === undefined) {
      const [name, filename, line, col, enclosingLine, enclosingCol] = frame;
      const findSourceMapURL = response._debugFindSourceMapURL;
      const sourceMap = findSourceMapURL ? findSourceMapURL(filename, environmentName) : null;
      fn = createFakeFunction(name, filename, sourceMap, line, col, useEnclosingLine ? line : enclosingLine, useEnclosingLine ? col : enclosingCol, environmentName);
      fakeFunctionCache.set(frameKey, fn);
    }
    callStack = fn.bind(null, callStack);
  }
  return callStack;
}
function getRootTask(response: Response, childEnvironmentName: string): null | ConsoleTask {
  const rootTask = response._debugRootTask;
  if (!rootTask) {
    return null;
  }
  if (response._rootEnvironmentName !== childEnvironmentName) {
    const createTaskFn = (console as unknown).createTask.bind(console, '"use ' + childEnvironmentName.toLowerCase() + '"');
    return rootTask.run(createTaskFn);
  }
  return rootTask;
}
function initializeFakeTask(response: Response, debugInfo: ReactComponentInfo | ReactAsyncInfo | ReactIOInfo): null | ConsoleTask {
  if (!supportsCreateTask) {
    return null;
  }
  if (debugInfo.stack == null) {
    return null;
  }
  const cachedEntry = debugInfo.debugTask;
  if (cachedEntry !== undefined) {
    return cachedEntry;
  }
  const useEnclosingLine = debugInfo.key === undefined;
  const stack = debugInfo.stack;
  const env: string = debugInfo.env == null ? response._rootEnvironmentName : debugInfo.env;
  const ownerEnv: string = debugInfo.owner == null || debugInfo.owner.env == null ? response._rootEnvironmentName : debugInfo.owner.env;
  const ownerTask = debugInfo.owner == null ? null : initializeFakeTask(response, debugInfo.owner);
  const taskName = env !== ownerEnv ? '"use ' + env.toLowerCase() + '"' : debugInfo.key !== undefined ? getServerComponentTaskName(debugInfo as unknown as ReactComponentInfo) : debugInfo.name !== undefined ? getIOInfoTaskName(debugInfo as unknown as ReactIOInfo) : getAsyncInfoTaskName(debugInfo as unknown as ReactAsyncInfo);
  return debugInfo.debugTask = buildFakeTask(response, ownerTask, stack, taskName, ownerEnv, useEnclosingLine);
}
function buildFakeTask(response: Response, ownerTask: null | ConsoleTask, stack: ReactStackTrace, taskName: string, env: string, useEnclosingLine: boolean): ConsoleTask {
  const createTaskFn = (console as unknown).createTask.bind(console, taskName);
  const callStack = buildFakeCallStack(response, stack, env, useEnclosingLine, createTaskFn);
  if (ownerTask === null) {
    const rootTask = getRootTask(response, env);
    if (rootTask != null) {
      return rootTask.run(callStack);
    } else {
      return callStack();
    }
  } else {
    return ownerTask.run(callStack);
  }
}
const createFakeJSXCallStack = {
  react_stack_bottom_frame: function (response: Response, stack: ReactStackTrace, environmentName: string): Error {
    const callStackForError = buildFakeCallStack(response, stack, environmentName, false, fakeJSXCallSite);
    return callStackForError();
  }
};
const createFakeJSXCallStackInDEV: (response: Response, stack: ReactStackTrace, environmentName: string) => Error = null as unknown;
const ownerStackTraceLimit = 10;
function fakeJSXCallSite() {
  let error;
  const previousStackTraceLimit = Error.stackTraceLimit;
  Error.stackTraceLimit = ownerStackTraceLimit;
  error = Error('react-stack-top-frame');
  Error.stackTraceLimit = previousStackTraceLimit;
  return error;
}
function initializeFakeStack(response: Response, debugInfo: ReactComponentInfo | ReactAsyncInfo | ReactIOInfo): void {
  const cachedEntry = debugInfo.debugStack;
  if (cachedEntry !== undefined) {
    return;
  }
  if (debugInfo.stack != null) {
    const stack = debugInfo.stack;
    const env = debugInfo.env == null ? '' : debugInfo.env;
    debugInfo.debugStack = createFakeJSXCallStackInDEV(response, stack, env);
  }
  const owner = debugInfo.owner;
  if (owner != null) {
    initializeFakeStack(response, owner);
    if (owner.debugLocation === undefined && debugInfo.debugStack != null) {
      owner.debugLocation = debugInfo.debugStack;
    }
  }
}
function initializeDebugInfo(response: Response, debugInfo: ReactDebugInfoEntry): ReactDebugInfoEntry {
  {
    throw new Error('initializeDebugInfo should never be called in production mode. This is a bug in React.');
  }
  if (debugInfo.stack !== undefined) {
    const componentInfoOrAsyncInfo: ReactComponentInfo | ReactAsyncInfo = debugInfo;
    initializeFakeTask(response, componentInfoOrAsyncInfo);
  }
  if (debugInfo.owner == null && response._debugRootOwner != null) {
    const componentInfoOrAsyncInfo: ReactComponentInfo | ReactAsyncInfo = debugInfo;
    componentInfoOrAsyncInfo.owner = response._debugRootOwner;
    componentInfoOrAsyncInfo.stack = null;
    componentInfoOrAsyncInfo.debugStack = response._debugRootStack;
    componentInfoOrAsyncInfo.debugTask = response._debugRootTask;
  } else if (debugInfo.stack !== undefined) {
    const componentInfoOrAsyncInfo: ReactComponentInfo | ReactAsyncInfo = debugInfo;
    initializeFakeStack(response, componentInfoOrAsyncInfo);
  }
  if (enableProfilerTimer && enableComponentPerformanceTrack) {
    if (typeof debugInfo.time === 'number') {
      debugInfo = {
        time: debugInfo.time + response._timeOrigin
      };
    }
  }
  return debugInfo;
}
function resolveDebugModel(response: Response, id: number, json: UninitializedModel): void {
  const parentChunk = getChunk(response, id);
  if (parentChunk.status === INITIALIZED || parentChunk.status === ERRORED || parentChunk.status === HALTED || parentChunk.status === BLOCKED) {
    return;
  }
  if (parentChunk.status === RESOLVED_MODULE || parentChunk.status === RESOLVED_LEDGER) {
    return;
  }
  const previousChunk = parentChunk._debugChunk;
  const debugChunk: ResolvedModelChunk<ReactDebugInfoEntry> = createResolvedModelChunk(response, json);
  debugChunk._debugChunk = previousChunk;
  parentChunk._debugChunk = debugChunk;
  initializeDebugChunk(response, parentChunk);
}
let currentOwnerInDEV: null | ReactComponentInfo = null;
function getCurrentStackInDEV(): string {
  return '';
}
const replayConsoleWithCallStack = {
  react_stack_bottom_frame: function (response: Response, payload: ConsoleEntry): void {
    const methodName = payload[0];
    const stackTrace = payload[1];
    const owner = payload[2];
    const env = payload[3];
    const args = payload.slice(4);
    const prevStack = ReactSharedInternals.getCurrentStack;
    ReactSharedInternals.getCurrentStack = getCurrentStackInDEV;
    currentOwnerInDEV = owner === null ? response._debugRootOwner as unknown : owner;
    try {
      const callStack = buildFakeCallStack(response, stackTrace, env, false, bindToConsole(methodName, args, env));
      if (owner != null) {
        const task = initializeFakeTask(response, owner);
        initializeFakeStack(response, owner);
        if (task !== null) {
          task.run(callStack);
          return;
        }
      }
      const rootTask = getRootTask(response, env);
      if (rootTask != null) {
        rootTask.run(callStack);
        return;
      }
      callStack();
    } finally {
      currentOwnerInDEV = null;
      ReactSharedInternals.getCurrentStack = prevStack;
    }
  }
};
const replayConsoleWithCallStackInDEV: (response: Response, payload: ConsoleEntry) => void = null as unknown;
type ConsoleEntry = [string, ReactStackTrace, null | ReactComponentInfo, string, unknown];
function resolveConsoleEntry(response: Response, json: UninitializedModel): void {
  {
    throw new Error('resolveConsoleEntry should never be called in production mode. This is a bug in React.');
  }
  if (!response._replayConsole) {
    return;
  }
  const blockedChunk = response._blockedConsole;
  if (blockedChunk == null) {
    const chunk: ResolvedModelChunk<ConsoleEntry> = createResolvedModelChunk(response, json);
    initializeModelChunk(chunk);
    const initializedChunk: SomeChunk<ConsoleEntry> = chunk;
    if (initializedChunk.status === INITIALIZED) {
      replayConsoleWithCallStackInDEV(response, initializedChunk.value);
    } else {
      chunk.then(v => replayConsoleWithCallStackInDEV(response, v), e => {});
      response._blockedConsole = chunk;
    }
  } else {
    const chunk: SomeChunk<ConsoleEntry> = createPendingChunk(response);
    chunk.then(v => replayConsoleWithCallStackInDEV(response, v), e => {});
    response._blockedConsole = chunk;
    const unblock = () => {
      if (response._blockedConsole === chunk) {
        response._blockedConsole = null;
      }
      resolveModelChunk(response, chunk, json);
    };
    blockedChunk.then(unblock, unblock);
  }
}
function initializeIOInfo(response: Response, ioInfo: ReactIOInfo): void {
  if (ioInfo.stack !== undefined) {
    initializeFakeTask(response, ioInfo);
    initializeFakeStack(response, ioInfo);
  }
  ioInfo.start += response._timeOrigin;
  ioInfo.end += response._timeOrigin;
  if (enableComponentPerformanceTrack && response._replayConsole) {
    const env = response._rootEnvironmentName;
    const promise = ioInfo.value;
    if (promise) {
      const thenable: Thenable<unknown> = promise as unknown;
      switch (thenable.status) {
        case INITIALIZED:
          logIOInfo(ioInfo, env, thenable.value);
          break;
        case ERRORED:
          logIOInfoErrored(ioInfo, env, thenable.reason);
          break;
        default:
          promise.then(logIOInfo.bind(null, ioInfo, env), logIOInfoErrored.bind(null, ioInfo, env));
          break;
      }
    } else {
      logIOInfo(ioInfo, env, undefined);
    }
  }
}
function resolveIOInfo(response: Response, id: number, model: UninitializedModel): void {
  const chunks = response._chunks;
  let chunk = chunks.get(id);
  const prevIsInitializingDebugInfo = isInitializingDebugInfo;
  isInitializingDebugInfo = true;
  try {
    if (!chunk) {
      chunk = createResolvedModelChunk(response, model);
      chunks.set(id, chunk);
      initializeModelChunk(chunk);
    } else {
      resolveModelChunk(response, chunk, model);
      if (chunk.status === RESOLVED_MODEL) {
        initializeModelChunk(chunk);
      }
    }
  } finally {
    isInitializingDebugInfo = prevIsInitializingDebugInfo;
  }
  if (chunk.status === INITIALIZED) {
    initializeIOInfo(response, chunk.value);
  } else {
    chunk.then(v => {
      initializeIOInfo(response, v);
    }, e => {});
  }
}
function mergeBuffer(buffer: Array<Uint8Array>, lastChunk: Uint8Array): Uint8Array {
  const l = buffer.length;
  let byteLength = lastChunk.length;
  for (let i = 0; i < l; i++) {
    byteLength += buffer[i].byteLength;
  }
  const result = new Uint8Array(byteLength);
  let offset = 0;
  for (let i = 0; i < l; i++) {
    const chunk = buffer[i];
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  result.set(lastChunk, offset);
  return result;
}
function resolveTypedArray(response: Response, id: number, buffer: Array<Uint8Array>, lastChunk: Uint8Array, constructor: unknown, bytesPerElement: number, streamState: StreamState): void {
  const chunk = buffer.length === 0 && lastChunk.byteOffset % bytesPerElement === 0 ? lastChunk : mergeBuffer(buffer, lastChunk);
  const view: $ArrayBufferView = new constructor(chunk.buffer, chunk.byteOffset, chunk.byteLength / bytesPerElement);
  resolveBuffer(response, id, view, streamState);
}
function logComponentInfo(response: Response, root: SomeChunk<unknown>, componentInfo: ReactComponentInfo, trackIdx: number, startTime: number, componentEndTime: number, childrenEndTime: number, isLastComponent: boolean): void {
  if (isLastComponent && root.status === ERRORED && root.reason !== response._closedReason) {
    logComponentErrored(componentInfo, trackIdx, startTime, componentEndTime, childrenEndTime, response._rootEnvironmentName, root.reason, response._debugRequestId);
  } else {
    logComponentRender(componentInfo, trackIdx, startTime, componentEndTime, childrenEndTime, response._rootEnvironmentName, response._debugRequestId);
  }
}
function flushComponentPerformance(response: Response, root: SomeChunk<unknown>, trackIdx: number, trackTime: number, parentEndTime: number): ProfilingResult {
  if (!enableProfilerTimer || !enableComponentPerformanceTrack) {
    throw new Error('flushComponentPerformance should never be called in production mode. This is a bug in React.');
  }
  if (!isArray(root._children)) {
    const previousResult: ProfilingResult = root._children;
    const previousEndTime = previousResult.endTime;
    if (parentEndTime > -Infinity && parentEndTime < previousEndTime && previousResult.component !== null) {
      logDedupedComponentRender(previousResult.component, trackIdx, parentEndTime, previousEndTime, response._rootEnvironmentName);
    }
    previousResult.track = trackIdx;
    return previousResult;
  }
  const children = root._children;
  let debugInfo = null;
  if (debugInfo) {
    let startTime = 0;
    for (let i = 0; i < debugInfo.length; i++) {
      const info = debugInfo[i];
      if (typeof info.time === 'number') {
        startTime = info.time;
      }
      if (typeof info.name === 'string') {
        if (startTime < trackTime) {
          trackIdx++;
        }
        trackTime = startTime;
        break;
      }
    }
    for (let i = debugInfo.length - 1; i >= 0; i--) {
      const info = debugInfo[i];
      if (typeof info.time === 'number') {
        if (info.time > parentEndTime) {
          parentEndTime = info.time;
          break;
        }
      }
    }
  }
  const result: ProfilingResult = {
    track: trackIdx,
    endTime: -Infinity,
    component: null
  };
  root._children = result;
  let childrenEndTime = -Infinity;
  let childTrackIdx = trackIdx;
  let childTrackTime = trackTime;
  for (let i = 0; i < children.length; i++) {
    const childResult = flushComponentPerformance(response, children[i], childTrackIdx, childTrackTime, parentEndTime);
    if (childResult.component !== null) {
      result.component = childResult.component;
    }
    childTrackIdx = childResult.track;
    const childEndTime = childResult.endTime;
    if (childEndTime > childTrackTime) {
      childTrackTime = childEndTime;
    }
    if (childEndTime > childrenEndTime) {
      childrenEndTime = childEndTime;
    }
  }
  if (debugInfo) {
    let componentEndTime = 0;
    let isLastComponent = true;
    let endTime = -1;
    let endTimeIdx = -1;
    for (let i = debugInfo.length - 1; i >= 0; i--) {
      const info = debugInfo[i];
      if (typeof info.time !== 'number') {
        continue;
      }
      if (componentEndTime === 0) {
        componentEndTime = info.time;
      }
      const time = info.time;
      if (endTimeIdx > -1) {
        for (let j = endTimeIdx - 1; j > i; j--) {
          const candidateInfo = debugInfo[j];
          if (typeof candidateInfo.name === 'string') {
            if (componentEndTime > childrenEndTime) {
              childrenEndTime = componentEndTime;
            }
            const componentInfo: ReactComponentInfo = candidateInfo;
            logComponentInfo(response, root, componentInfo, trackIdx, time, componentEndTime, childrenEndTime, isLastComponent);
            componentEndTime = time;
            result.component = componentInfo;
            isLastComponent = false;
          } else if (candidateInfo.awaited && candidateInfo.awaited.env != null) {
            if (endTime > childrenEndTime) {
              childrenEndTime = endTime;
            }
            const asyncInfo: ReactAsyncInfo = candidateInfo;
            const env = response._rootEnvironmentName;
            const promise = asyncInfo.awaited.value;
            if (promise) {
              const thenable: Thenable<unknown> = promise as unknown;
              switch (thenable.status) {
                case INITIALIZED:
                  logComponentAwait(asyncInfo, trackIdx, time, endTime, env, thenable.value, response._debugRequestId);
                  break;
                case ERRORED:
                  logComponentAwaitErrored(asyncInfo, trackIdx, time, endTime, env, thenable.reason, response._debugRequestId);
                  break;
                default:
                  logComponentAwait(asyncInfo, trackIdx, time, endTime, env, undefined, response._debugRequestId);
                  break;
              }
            } else {
              logComponentAwait(asyncInfo, trackIdx, time, endTime, env, undefined, response._debugRequestId);
            }
          }
        }
      } else {
        endTime = time;
        for (let j = debugInfo.length - 1; j > i; j--) {
          const candidateInfo = debugInfo[j];
          if (typeof candidateInfo.name === 'string') {
            if (componentEndTime > childrenEndTime) {
              childrenEndTime = componentEndTime;
            }
            const componentInfo: ReactComponentInfo = candidateInfo;
            const env = response._rootEnvironmentName;
            logComponentAborted(componentInfo, trackIdx, time, componentEndTime, childrenEndTime, env, response._debugRequestId);
            componentEndTime = time;
            result.component = componentInfo;
            isLastComponent = false;
          } else if (candidateInfo.awaited && candidateInfo.awaited.env != null) {
            const asyncInfo: ReactAsyncInfo = candidateInfo;
            const env = response._rootEnvironmentName;
            if (asyncInfo.awaited.end > endTime) {
              endTime = asyncInfo.awaited.end;
            }
            if (endTime > childrenEndTime) {
              childrenEndTime = endTime;
            }
            logComponentAwaitAborted(asyncInfo, trackIdx, time, endTime, env, response._debugRequestId);
          }
        }
      }
      endTime = time;
      endTimeIdx = i;
    }
  }
  result.endTime = childrenEndTime;
  return result;
}
function flushInitialRenderPerformance(response: Response): void {
  if (enableProfilerTimer && enableComponentPerformanceTrack && response._replayConsole) {
    const rootChunk = getChunk(response, 0);
    if (isArray(rootChunk._children)) {
      markAllTracksInOrder();
      flushComponentPerformance(response, rootChunk, 0, -Infinity, -Infinity);
    }
  }
}
function processFullBinaryRow(response: Response, streamState: StreamState, id: number, tag: number, buffer: Array<Uint8Array>, chunk: Uint8Array): void {
  switch (tag) {
    case 65:
      resolveBuffer(response, id, mergeBuffer(buffer, chunk).buffer, streamState);
      return;
    case 79:
      resolveTypedArray(response, id, buffer, chunk, Int8Array, 1, streamState);
      return;
    case 111:
      resolveBuffer(response, id, buffer.length === 0 ? chunk : mergeBuffer(buffer, chunk), streamState);
      return;
    case 85:
      resolveTypedArray(response, id, buffer, chunk, Uint8ClampedArray, 1, streamState);
      return;
    case 83:
      resolveTypedArray(response, id, buffer, chunk, Int16Array, 2, streamState);
      return;
    case 115:
      resolveTypedArray(response, id, buffer, chunk, Uint16Array, 2, streamState);
      return;
    case 76:
      resolveTypedArray(response, id, buffer, chunk, Int32Array, 4, streamState);
      return;
    case 108:
      resolveTypedArray(response, id, buffer, chunk, Uint32Array, 4, streamState);
      return;
    case 71:
      resolveTypedArray(response, id, buffer, chunk, Float32Array, 4, streamState);
      return;
    case 103:
      resolveTypedArray(response, id, buffer, chunk, Float64Array, 8, streamState);
      return;
    case 77:
      resolveTypedArray(response, id, buffer, chunk, BigInt64Array, 8, streamState);
      return;
    case 109:
      resolveTypedArray(response, id, buffer, chunk, BigUint64Array, 8, streamState);
      return;
    case 86:
      resolveTypedArray(response, id, buffer, chunk, DataView, 1, streamState);
      return;
  }
  const stringDecoder = response._stringDecoder;
  let row = '';
  for (let i = 0; i < buffer.length; i++) {
    row += readPartialStringChunk(stringDecoder, buffer[i]);
  }
  row += readFinalStringChunk(stringDecoder, chunk);
  processFullStringRow(response, streamState, id, tag, row);
}
function processFullStringRow(response: Response, streamState: StreamState, id: number, tag: number, row: string): void {
  switch (tag) {
    case 73:
      {
        resolveModule(response, id, row, streamState);
        return;
      }
    case 72:
      {
        const code: HintCode = row[0] as unknown;
        resolveHint(response, code, row.slice(1));
        return;
      }
    case 69:
      {
        resolveErrorModel(response, id, row, streamState);
        return;
      }
    case 84:
      {
        resolveText(response, id, row, streamState);
        return;
      }
    case 78:
      {
        if (enableProfilerTimer) {
          const timeOrigin: number = +row;
          response._timeOrigin = timeOrigin - performance.timeOrigin;
          return;
        }
      }
    case 68:
      {}
    case 74:
      {
        if (enableProfilerTimer) {
          resolveIOInfo(response, id, row);
          return;
        }
      }
    case 87:
      {
        throw new Error('Failed to read a RSC payload created by a development version of React ' + 'on the server while using a production version on the client. Always use ' + 'matching versions on the server and the client.');
      }
    case 82:
      {
        startReadableStream(response, id, undefined, streamState);
        return;
      }
    case 114:
      {
        startReadableStream(response, id, 'bytes', streamState);
        return;
      }
    case 88:
      {
        startAsyncIterable(response, id, false, streamState);
        return;
      }
    case 120:
      {
        startAsyncIterable(response, id, true, streamState);
        return;
      }
    case 67:
      {
        stopStream(response, id, row);
        return;
      }
    case 75:
      {
        if (enableFlightLedgers) {
          resolveLedgerType(response, id, row);
          return;
        }
      }
    case 89:
      {
        if (enableFlightLedgers) {
          resolveLedgerTotal(response, id, row);
          return;
        }
      }
    case 81:
      {
        if (enableFlightLedgers) {
          resolveUnitDeclaration(response, id, row);
          return;
        }
      }
    case 90:
      {
        if (enableFlightLedgers) {
          resolveLedgerDelta(response, id, row);
          return;
        }
      }
    case 70:
      {
        if (enableFlightLedgers) {
          resolveUnitReferences(response, id, row);
          return;
        }
      }
    default:
      {
        resolveModel(response, id, row, streamState);
        return;
      }
  }
}
export function processWireText(weakResponse: WeakResponse, streamState: StreamState, id: number, text: string): void {
  if (hasGCedResponse(weakResponse)) {
    return;
  }
  const response = unwrapWeakResponse(weakResponse);
  incrementChunkDebugInfo(streamState, text.length);
  resolveText(response, id, text, streamState);
}
export function processWireBinary(weakResponse: WeakResponse, streamState: StreamState, id: number, tag: number, bytes: Uint8Array): void {
  if (hasGCedResponse(weakResponse)) {
    return;
  }
  const response = unwrapWeakResponse(weakResponse);
  incrementChunkDebugInfo(streamState, bytes.byteLength);
  const copy = bytes.slice();
  if (tag === 98) {
    resolveBuffer(response, id, copy, streamState);
  } else {
    processFullBinaryRow(response, streamState, id, tag, [], copy);
  }
}
export function setReaderContext(weakResponse: WeakResponse, runInReaderContext: null | ((task: () => void) => void)): void {
  const response = unwrapWeakResponse(weakResponse);
  response._readerContext = runInReaderContext;
}
export function processBinaryChunk(weakResponse: WeakResponse, streamState: StreamState, chunk: Uint8Array): void {
  if (hasGCedResponse(weakResponse)) {
    return;
  }
  const response = unwrapWeakResponse(weakResponse);
  let i = 0;
  let rowState = streamState._rowState;
  let rowID = streamState._rowID;
  let rowTag = streamState._rowTag;
  let rowLength = streamState._rowLength;
  const buffer = streamState._buffer;
  const chunkLength = chunk.length;
  incrementChunkDebugInfo(streamState, chunkLength);
  while (i < chunkLength) {
    let lastIdx = -1;
    switch (rowState) {
      case ROW_ID:
        {
          const byte = chunk[i++];
          if (byte === 58) {
            rowState = ROW_TAG;
          } else {
            rowID = rowID << 4 | (byte > 96 ? byte - 87 : byte - 48);
          }
          continue;
        }
      case ROW_TAG:
        {
          const resolvedRowTag = chunk[i];
          if (resolvedRowTag === 84 || resolvedRowTag === 65 || resolvedRowTag === 79 || resolvedRowTag === 111 || resolvedRowTag === 98 || resolvedRowTag === 85 || resolvedRowTag === 83 || resolvedRowTag === 115 || resolvedRowTag === 76 || resolvedRowTag === 108 || resolvedRowTag === 71 || resolvedRowTag === 103 || resolvedRowTag === 77 || resolvedRowTag === 109 || resolvedRowTag === 86) {
            rowTag = resolvedRowTag;
            rowState = ROW_LENGTH;
            i++;
          } else if (resolvedRowTag > 64 && resolvedRowTag < 91 || resolvedRowTag === 35 || resolvedRowTag === 114 || resolvedRowTag === 120) {
            rowTag = resolvedRowTag;
            rowState = ROW_CHUNK_BY_NEWLINE;
            i++;
          } else {
            rowTag = 0;
            rowState = ROW_CHUNK_BY_NEWLINE;
          }
          continue;
        }
      case ROW_LENGTH:
        {
          const byte = chunk[i++];
          if (byte === 44) {
            rowState = ROW_CHUNK_BY_LENGTH;
          } else {
            rowLength = rowLength << 4 | (byte > 96 ? byte - 87 : byte - 48);
          }
          continue;
        }
      case ROW_CHUNK_BY_NEWLINE:
        {
          lastIdx = chunk.indexOf(10, i);
          break;
        }
      case ROW_CHUNK_BY_LENGTH:
        {
          lastIdx = i + rowLength;
          if (lastIdx > chunk.length) {
            lastIdx = -1;
          }
          break;
        }
    }
    const offset = chunk.byteOffset + i;
    if (lastIdx > -1) {
      const length = lastIdx - i;
      const lastChunk = new Uint8Array(chunk.buffer, offset, length);
      if (rowTag === 98) {
        resolveBuffer(response, rowID, lastIdx === chunkLength ? lastChunk : lastChunk.slice(), streamState);
      } else {
        processFullBinaryRow(response, streamState, rowID, rowTag, buffer, lastChunk);
      }
      i = lastIdx;
      if (rowState === ROW_CHUNK_BY_NEWLINE) {
        i++;
      }
      rowState = ROW_ID;
      rowTag = 0;
      rowID = 0;
      rowLength = 0;
      buffer.length = 0;
    } else {
      const length = chunk.byteLength - i;
      const remainingSlice = new Uint8Array(chunk.buffer, offset, length);
      if (rowTag === 98) {
        rowLength -= remainingSlice.byteLength;
        resolveBuffer(response, rowID, remainingSlice, streamState);
      } else {
        buffer.push(remainingSlice);
        rowLength -= remainingSlice.byteLength;
      }
      break;
    }
  }
  streamState._rowState = rowState;
  streamState._rowID = rowID;
  streamState._rowTag = rowTag;
  streamState._rowLength = rowLength;
}
export function processStringChunk(weakResponse: WeakResponse, streamState: StreamState, chunk: string): void {
  if (hasGCedResponse(weakResponse)) {
    return;
  }
  const response = unwrapWeakResponse(weakResponse);
  let i = 0;
  let rowState = streamState._rowState;
  let rowID = streamState._rowID;
  let rowTag = streamState._rowTag;
  let rowLength = streamState._rowLength;
  const buffer = streamState._buffer;
  const chunkLength = chunk.length;
  incrementChunkDebugInfo(streamState, chunkLength);
  while (i < chunkLength) {
    let lastIdx = -1;
    switch (rowState) {
      case ROW_ID:
        {
          const byte = chunk.charCodeAt(i++);
          if (byte === 58) {
            rowState = ROW_TAG;
          } else {
            rowID = rowID << 4 | (byte > 96 ? byte - 87 : byte - 48);
          }
          continue;
        }
      case ROW_TAG:
        {
          const resolvedRowTag = chunk.charCodeAt(i);
          if (resolvedRowTag === 84 || resolvedRowTag === 65 || resolvedRowTag === 79 || resolvedRowTag === 111 || resolvedRowTag === 85 || resolvedRowTag === 83 || resolvedRowTag === 115 || resolvedRowTag === 76 || resolvedRowTag === 108 || resolvedRowTag === 71 || resolvedRowTag === 103 || resolvedRowTag === 77 || resolvedRowTag === 109 || resolvedRowTag === 86) {
            rowTag = resolvedRowTag;
            rowState = ROW_LENGTH;
            i++;
          } else if (resolvedRowTag > 64 && resolvedRowTag < 91 || resolvedRowTag === 114 || resolvedRowTag === 120) {
            rowTag = resolvedRowTag;
            rowState = ROW_CHUNK_BY_NEWLINE;
            i++;
          } else {
            rowTag = 0;
            rowState = ROW_CHUNK_BY_NEWLINE;
          }
          continue;
        }
      case ROW_LENGTH:
        {
          const byte = chunk.charCodeAt(i++);
          if (byte === 44) {
            rowState = ROW_CHUNK_BY_LENGTH;
          } else {
            rowLength = rowLength << 4 | (byte > 96 ? byte - 87 : byte - 48);
          }
          continue;
        }
      case ROW_CHUNK_BY_NEWLINE:
        {
          lastIdx = chunk.indexOf('\n', i);
          break;
        }
      case ROW_CHUNK_BY_LENGTH:
        {
          if (rowTag !== 84) {
            throw new Error('Binary RSC chunks cannot be encoded as strings. ' + 'This is a bug in the wiring of the React streams.');
          }
          if (rowLength < chunk.length || chunk.length > rowLength * 3) {
            throw new Error('String chunks need to be passed in their original shape. ' + 'Not split into smaller string chunks. ' + 'This is a bug in the wiring of the React streams.');
          }
          lastIdx = chunk.length;
          break;
        }
    }
    if (lastIdx > -1) {
      if (buffer.length > 0) {
        throw new Error('String chunks need to be passed in their original shape. ' + 'Not split into smaller string chunks. ' + 'This is a bug in the wiring of the React streams.');
      }
      const lastChunk = chunk.slice(i, lastIdx);
      processFullStringRow(response, streamState, rowID, rowTag, lastChunk);
      i = lastIdx;
      if (rowState === ROW_CHUNK_BY_NEWLINE) {
        i++;
      }
      rowState = ROW_ID;
      rowTag = 0;
      rowID = 0;
      rowLength = 0;
      buffer.length = 0;
    } else if (chunk.length !== i) {
      throw new Error('String chunks need to be passed in their original shape. ' + 'Not split into smaller string chunks. ' + 'This is a bug in the wiring of the React streams.');
    }
  }
  streamState._rowState = rowState;
  streamState._rowID = rowID;
  streamState._rowTag = rowTag;
  streamState._rowLength = rowLength;
}
function parseModel<T>(response: Response, json: UninitializedModel): T {
  const rawModel = JSON.parse(json);
  return reviveModel(response, rawModel, {
    '': rawModel
  }, '');
}
function reviveModel(response: Response, value: JSONValue, parentObject: unknown, key: string): unknown {
  if (typeof value === 'string') {
    if (value[0] === '$') {
      return parseModelString(response, parentObject, key, value);
    }
    return value;
  }
  if (typeof value !== 'object' || value === null) {
    return value;
  }
  if (isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      (value as unknown)[i] = reviveModel(response, value[i], value, '' + i);
    }
    if (value[0] === REACT_ELEMENT_TYPE) {
      return parseModelTuple(response, value);
    }
    return value;
  }
  for (const k in value) {
    if (hasOwnProperty.call(value, k)) {
      if (k === __PROTO__) {
        delete (value as unknown)[k];
      } else {
        const walked = reviveModel(response, (value as unknown)[k], value, k);
        if (walked !== undefined) {
          (value as unknown)[k] = walked;
        } else {
          delete (value as unknown)[k];
        }
      }
    }
  }
  return value;
}
export function resolveLedgerTotals(weakResponse: WeakResponse): void {
  if (hasGCedResponse(weakResponse)) {
    return;
  }
  resolveLedgerTotalsAtClose(unwrapWeakResponse(weakResponse));
}
export function close(weakResponse: WeakResponse): void {
  if (hasGCedResponse(weakResponse)) {
    return;
  }
  const response = unwrapWeakResponse(weakResponse);
  if (response._allowPartialStream) {
    response._closed = true;
    resolveLedgerTotalsAtClose(response);
    response._chunks.forEach((chunk, id) => {
      if (chunk.status === PENDING || enableFlightWeakThenables && chunk.status === PENDING_WEAK) {
        haltChunk(response, chunk);
      } else if (chunk.status === INITIALIZED && chunk.reason !== null) {
        chunk.reason.close('"$undefined"');
      }
    });
  } else {
    reportGlobalError(weakResponse, new Error('Connection closed.'));
  }
}
function getCurrentOwnerInDEV(): null | ReactComponentInfo {
  return currentOwnerInDEV;
}
export function injectIntoDevTools(): boolean {
  const internals: unknown = {
    bundleType: 0,
    version: rendererVersion,
    rendererPackageName: rendererPackageName,
    currentDispatcherRef: ReactSharedInternals,
    reconcilerVersion: ReactVersion,
    getCurrentComponentInfo: getCurrentOwnerInDEV
  };
  return injectInternals(internals);
}