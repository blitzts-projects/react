import { Destination, Chunk, PrecomputedChunk } from './ReactServerStreamConfig';
import { ReactNodeList, ReactContext, ReactConsumerType, Wakeable, Thenable, ReactFormState, ReactComponentInfo, ReactDebugInfo, ReactAsyncInfo, ViewTransitionProps, ActivityProps, SuspenseProps, SuspenseListProps, SuspenseListRevealOrder, ReactKey } from 'shared/ReactTypes';
import { LazyComponent as LazyComponentType } from 'react/src/ReactLazy';
import { RenderState, ResumableState, PreambleState, FormatContext, HoistableState } from './ReactFizzConfig';
import { ContextSnapshot } from './ReactFizzNewContext';
import { ComponentStackNode } from './ReactFizzComponentStack';
import { TreeContext } from './ReactFizzTreeContext';
import { AsyncDispatcher } from 'react-reconciler/src/ReactInternalTypes';
import { CacheRoot } from 'shared/ReactCacheNode';
import { ThenableState } from './ReactFizzThenable';
import { describeObjectForErrorMessage } from 'shared/ReactSerializationErrors';
import { scheduleWork, scheduleMicrotask, beginWriting, writeChunk, writeChunkAndReturn, completeWriting, flushBuffered, close, closeWithError, byteLengthOfChunk } from './ReactServerStreamConfig';
import { writeCompletedRoot, writePlaceholder, pushStartActivityBoundary, pushEndActivityBoundary, writeStartCompletedSuspenseBoundary, writeStartPendingSuspenseBoundary, writeStartClientRenderedSuspenseBoundary, writeEndCompletedSuspenseBoundary, writeEndPendingSuspenseBoundary, writeEndClientRenderedSuspenseBoundary, writeStartSegment, writeEndSegment, writeClientRenderBoundaryInstruction, writeCompletedBoundaryInstruction, writeCompletedSegmentInstruction, writeHoistablesForBoundary, pushTextInstance, pushStartInstance, pushEndInstance, pushSegmentFinale, getChildFormatContext, getSuspenseFallbackFormatContext, getSuspenseContentFormatContext, getViewTransitionFormatContext, writeHoistables, writePreambleStart, writePreambleEnd, writePostamble, hoistHoistables, createHoistableState, createPreambleState, isWorkLoopExternallyDriven, supportsRequestStorage, requestStorage, captureRequestContext, pushFormStateMarkerIsMatching, pushFormStateMarkerIsNotMatching, resetResumableState, completeResumableState, emitEarlyPreloads, bindToConsole, canHavePreamble, hoistPreambleState, isPreambleReady, isPreambleContext, hasSuspenseyContent } from './ReactFizzConfig';
import { constructClassInstance, mountClassInstance } from './ReactFizzClassComponent';
import { getMaskedContext, processChildContext, emptyContextObject } from './ReactFizzLegacyContext';
import { readContext, rootContextSnapshot, switchContext, getActiveContext, pushProvider, popProvider } from './ReactFizzNewContext';
import { prepareToUseHooks, prepareToUseThenableState, finishHooks, checkDidRenderIdHook, resetHooksState, HooksDispatcher, currentResumableState, setCurrentResumableState, getThenableStateAfterSuspending, unwrapThenable, readPreviousThenableFromState, getActionStateCount, getActionStateMatchingIndex, createRecoverableError, isRecoverableError, cloneRecoverableErrorAsFatal } from './ReactFizzHooks';
import { DefaultAsyncDispatcher } from './ReactFizzAsyncDispatcher';
import { getStackByComponentStackNode, getOwnerStackByComponentStackNodeInDev } from './ReactFizzComponentStack';
import { emptyTreeContext, pushTreeContext } from './ReactFizzTreeContext';
import { currentTaskInDEV, setCurrentTaskInDEV } from './ReactFizzCurrentTask';
import { callLazyInitInDEV, callComponentInDEV, callRenderInDEV } from './ReactFizzCallUserSpace';
import { getViewTransitionClassName, getViewTransitionName } from './ReactFizzViewTransitionComponent';
import { resetOwnerStackLimit } from 'shared/ReactOwnerStackReset';
import { getIteratorFn, ASYNC_ITERATOR, REACT_ELEMENT_TYPE, REACT_PORTAL_TYPE, REACT_LAZY_TYPE, REACT_SUSPENSE_TYPE, REACT_LEGACY_HIDDEN_TYPE, REACT_STRICT_MODE_TYPE, REACT_PROFILER_TYPE, REACT_SUSPENSE_LIST_TYPE, REACT_FRAGMENT_TYPE, REACT_FORWARD_REF_TYPE, REACT_MEMO_TYPE, REACT_CONTEXT_TYPE, REACT_CONSUMER_TYPE, REACT_SCOPE_TYPE, REACT_VIEW_TRANSITION_TYPE, REACT_ACTIVITY_TYPE, REACT_OPTIMISTIC_KEY, REACT_RECOVERABLE_TYPE } from 'shared/ReactSymbols';
import ReactSharedInternals from 'shared/ReactSharedInternals';
import { disableClientCache, disableLegacyContext, disableLegacyContextForFunctionComponents, enableScopeAPI, enableAsyncIterableChildren, enableViewTransition, enableViewTransitionParentEnterExit, enableFizzBlockingRender, enableCPUSuspense, enableSuspenseThrottleConfig } from 'shared/ReactFeatureFlags';
import { getValidSuspenseThrottle, validateSuspenseThrottle } from 'shared/ReactSuspenseThrottle';
import assign from 'shared/assign';
import noop from 'shared/noop';
import getComponentNameFromType from 'shared/getComponentNameFromType';
import isArray from 'shared/isArray';
import { REACT_RECOVERABLE_DIGEST } from 'shared/ReactRecoverable';
import { SuspenseException, getSuspendedThenable, ensureSuspendableThenableStateDEV, getSuspendedCallSiteStackDEV, getSuspendedCallSiteDebugTaskDEV, setCaptureSuspendedCallSiteDEV } from './ReactFizzThenable';
export type KeyNode = [Root | KeyNode, string | null, string | number];
type ResumeSlots = null | number | {
  [index: number]: number;
};
type ReplaySuspenseBoundary = [string | null, string | number, Array<ReplayNode>, ResumeSlots, null | ReplayNode, number];
type ReplayNode = [string | null, string | number, Array<ReplayNode>, ResumeSlots] | ReplaySuspenseBoundary;
type PostponedHoles = {
  workingMap: Map<KeyNode, ReplayNode>;
  rootNodes: Array<ReplayNode>;
  rootSlots: ResumeSlots;
};
type LegacyContext = {
  [key: string]: unknown;
};
type SuspenseListRow = {
  pendingTasks: number;
  boundaries: null | Array<SuspenseBoundary>;
  hoistables: HoistableState;
  inheritedHoistables: null | HoistableState;
  together: boolean;
  next: null | SuspenseListRow;
};
const CLIENT_RENDERED = 4;
type SuspenseBoundary = {
  status: 0 | 1 | 4 | 5;
  rootSegmentID: number;
  parentFlushed: boolean;
  pendingTasks: number;
  row: null | SuspenseListRow;
  completedSegments: Array<Segment>;
  byteSize: number;
  defer: boolean;
  throttle?: number | null;
  fallbackAbortableTasks: Set<Task>;
  contentState: HoistableState;
  fallbackState: HoistableState;
  preamble: null | Preamble;
  tracked: null | {
    contentKeyPath: null | KeyNode;
    fallbackNode: null | ReplayNode;
  };
  errorDigest: string | null | undefined;
  errorMessage?: null | string;
  errorStack?: null | string;
  errorComponentStack?: null | string;
};
type Ping = {
  resolve: () => void;
  reject: (error: unknown) => void;
};
type RenderTask = {
  replay: null;
  node: ReactNodeList;
  childIndex: number;
  ping: Ping;
  blockedBoundary: Root | SuspenseBoundary;
  blockedSegment: Segment;
  blockedPreamble: null | PreambleState;
  hoistableState: null | HoistableState;
  abortSet: Set<Task>;
  keyPath: Root | KeyNode;
  formatContext: FormatContext;
  context: ContextSnapshot;
  treeContext: TreeContext;
  row: null | SuspenseListRow;
  componentStack: null | ComponentStackNode;
  thenableState: null | ThenableState;
  legacyContext: LegacyContext;
  debugTask: null | ConsoleTask;
};
type ReplaySet = {
  nodes: Array<ReplayNode>;
  slots: ResumeSlots;
  pendingTasks: number;
};
type ReplayTask = {
  replay: ReplaySet;
  node: ReactNodeList;
  childIndex: number;
  ping: Ping;
  blockedBoundary: Root | SuspenseBoundary;
  blockedSegment: null;
  blockedPreamble: null;
  hoistableState: null | HoistableState;
  abortSet: Set<Task>;
  keyPath: Root | KeyNode;
  formatContext: FormatContext;
  context: ContextSnapshot;
  treeContext: TreeContext;
  row: null | SuspenseListRow;
  componentStack: null | ComponentStackNode;
  thenableState: null | ThenableState;
  legacyContext: LegacyContext;
  debugTask: null | ConsoleTask;
};
export type Task = RenderTask | ReplayTask;
const PENDING = 0;
const COMPLETED = 1;
const FLUSHED = 2;
const ABORTED = 3;
const ERRORED = 4;
const POSTPONED = 5;
type Root = null;
type Segment = {
  status: 0 | 1 | 2 | 3 | 4 | 5;
  parentFlushed: boolean;
  id: number;
  index: number;
  chunks: Array<Chunk | PrecomputedChunk>;
  children: Array<Segment>;
  preambleChildren: Array<Segment>;
  parentFormatContext: FormatContext;
  boundary: null | SuspenseBoundary;
  lastPushedText: boolean;
  textEmbedded: boolean;
};
const OPENING = 10;
const OPEN = 11;
const CLOSING = 12;
const CLOSED = 13;
const STALLED_DEV = 14;
const RENDER_ENDED = 'The render ended.';
export type Request = {
  dispatcher: AsyncDispatcher;
  destination: null | Destination;
  flushScheduled: boolean;
  resumableState: ResumableState;
  renderState: RenderState;
  rootFormatContext: FormatContext;
  progressiveChunkSize: number;
  status: 10 | 11 | 12 | 13 | 14;
  fatalError: unknown;
  aborted: boolean;
  nextSegmentId: number;
  allPendingTasks: number;
  pendingRootTasks: number;
  completedRootSegment: null | Segment;
  completedPreambleSegments: null | Array<Array<Segment>>;
  byteSize: number;
  abortableTasks: Set<Task>;
  pingedTasks: Array<Task>;
  currentTask: null | Task;
  clientRenderedBoundaries: Array<SuspenseBoundary>;
  completedBoundaries: Array<SuspenseBoundary>;
  partialBoundaries: Array<SuspenseBoundary>;
  trackedPostpones: null | PostponedHoles;
  postponedState: null | PostponedState;
  onError: (error: unknown, errorInfo: ThrownInfo) => string | null | undefined;
  onBrowserBailout: (error: unknown, errorInfo: ThrownInfo) => void;
  onAllReady: () => void;
  onShellReady: () => void;
  onShellError: (error: unknown) => void;
  onFatalError: (error: unknown) => void;
  renderLifetimeController: null | AbortController;
  formState: null | ReactFormState<unknown, unknown>;
  requestContext: null | RequestContext;
  cache: null | CacheRoot;
  didWarnForKey?: null | WeakSet<ComponentStackNode>;
};
type Preamble = {
  content: PreambleState;
  fallback: PreambleState;
};
function createPreamble(): Preamble {
  return {
    content: createPreambleState(),
    fallback: createPreambleState()
  };
}
const DEFAULT_PROGRESSIVE_CHUNK_SIZE = 12800;
function getBlockingRenderMaxSize(request: Request): number {
  return request.progressiveChunkSize * 40;
}
function isEligibleForOutlining(request: Request, boundary: SuspenseBoundary): boolean {
  return (boundary.byteSize > 500 || hasSuspenseyContent(boundary.contentState, false) || boundary.defer) && boundary.preamble === null;
}
function defaultErrorHandler(error: unknown) {
  if (typeof error === 'object' && error !== null && typeof error.environmentName === 'string') {
    bindToConsole('error', [error], error.environmentName)();
  } else {
    console['error'](error);
  }
  return null;
}
function RequestInstance(resumableState: ResumableState, renderState: RenderState, rootFormatContext: FormatContext, progressiveChunkSize: void | number, onError: void | ((error: unknown, errorInfo: ErrorInfo) => string | null | undefined), onBrowserBailout: void | ((error: unknown, errorInfo: ErrorInfo) => void), onAllReady: void | (() => void), onShellReady: void | (() => void), onShellError: void | ((error: unknown) => void), onFatalError: void | ((error: unknown) => void), formState: void | null | ReactFormState<unknown, unknown>) {
  const pingedTasks: Array<Task> = [];
  const abortSet: Set<Task> = new Set();
  this.destination = null;
  this.flushScheduled = false;
  this.resumableState = resumableState;
  this.renderState = renderState;
  this.rootFormatContext = rootFormatContext;
  this.progressiveChunkSize = progressiveChunkSize === undefined ? DEFAULT_PROGRESSIVE_CHUNK_SIZE : progressiveChunkSize;
  this.status = isWorkLoopExternallyDriven ? OPEN : OPENING;
  this.fatalError = null;
  this.aborted = false;
  this.nextSegmentId = 0;
  this.allPendingTasks = 0;
  this.pendingRootTasks = 0;
  this.completedRootSegment = null;
  this.completedPreambleSegments = null;
  this.byteSize = 0;
  this.abortableTasks = abortSet;
  this.pingedTasks = pingedTasks;
  this.currentTask = null;
  this.clientRenderedBoundaries = [] as Array<SuspenseBoundary>;
  this.completedBoundaries = [] as Array<SuspenseBoundary>;
  this.partialBoundaries = [] as Array<SuspenseBoundary>;
  this.trackedPostpones = null;
  this.postponedState = null;
  this.onError = onError === undefined ? defaultErrorHandler : onError;
  this.onBrowserBailout = onBrowserBailout === undefined ? noop : onBrowserBailout;
  this.onAllReady = onAllReady === undefined ? noop : onAllReady;
  this.onShellReady = onShellReady === undefined ? noop : onShellReady;
  this.onShellError = onShellError === undefined ? noop : onShellError;
  this.onFatalError = onFatalError === undefined ? noop : onFatalError;
  this.renderLifetimeController = null;
  this.formState = formState === undefined ? null : formState;
  this.dispatcher = DefaultAsyncDispatcher;
  this.cache = null;
  const context = getRequestContext();
  this.requestContext = context === null ? null : context.capture(this);
}
export type RequestContext = <A, R>(callback: (request: Request, arg: A) => R, request: Request, arg: A) => R;
export function createRequest(children: ReactNodeList, resumableState: ResumableState, renderState: RenderState, rootFormatContext: FormatContext, progressiveChunkSize: void | number, onError: void | ((error: unknown, errorInfo: ErrorInfo) => string | null | undefined), onBrowserBailout: void | ((error: unknown, errorInfo: ErrorInfo) => void), onAllReady: void | (() => void), onShellReady: void | (() => void), onShellError: void | ((error: unknown) => void), onFatalError: void | ((error: unknown) => void), formState: void | null | ReactFormState<unknown, unknown>): Request {
  const request: Request = new RequestInstance(resumableState, renderState, rootFormatContext, progressiveChunkSize, onError, onBrowserBailout, onAllReady, onShellReady, onShellError, onFatalError, formState);
  const rootSegment = createPendingSegment(request, 0, null, rootFormatContext, false, false);
  rootSegment.parentFlushed = true;
  const rootTask = createRenderTask(request, null, children, -1, null, rootSegment, null, null, request.abortableTasks, null, rootFormatContext, rootContextSnapshot, emptyTreeContext, null, null, emptyContextObject, null);
  pushComponentStack(rootTask);
  request.pingedTasks.push(rootTask);
  return request;
}
export function createPrerenderRequest(children: ReactNodeList, resumableState: ResumableState, renderState: RenderState, rootFormatContext: FormatContext, progressiveChunkSize: void | number, onError: void | ((error: unknown, errorInfo: ErrorInfo) => string | null | undefined), onBrowserBailout: void | ((error: unknown, errorInfo: ErrorInfo) => void), onAllReady: void | (() => void), onShellReady: void | (() => void), onShellError: void | ((error: unknown) => void), onFatalError: void | ((error: unknown) => void)): Request {
  const request = createRequest(children, resumableState, renderState, rootFormatContext, progressiveChunkSize, onError, onBrowserBailout, onAllReady, onShellReady, onShellError, onFatalError, undefined);
  request.trackedPostpones = {
    workingMap: new Map(),
    rootNodes: [],
    rootSlots: null
  };
  return request;
}
export function resumeRequest(children: ReactNodeList, postponedState: PostponedState, renderState: RenderState, onError: void | ((error: unknown, errorInfo: ErrorInfo) => string | null | undefined), onBrowserBailout: void | ((error: unknown, errorInfo: ErrorInfo) => void), onAllReady: void | (() => void), onShellReady: void | (() => void), onShellError: void | ((error: unknown) => void), onFatalError: void | ((error: unknown) => void)): Request {
  const request: Request = new RequestInstance(postponedState.resumableState, renderState, postponedState.rootFormatContext, postponedState.progressiveChunkSize, onError, onBrowserBailout, onAllReady, onShellReady, onShellError, onFatalError, null);
  request.nextSegmentId = postponedState.nextSegmentId;
  if (typeof postponedState.replaySlots === 'number') {
    const rootSegment = createPendingSegment(request, 0, null, postponedState.rootFormatContext, false, false);
    rootSegment.parentFlushed = true;
    const rootTask = createRenderTask(request, null, children, -1, null, rootSegment, null, null, request.abortableTasks, null, postponedState.rootFormatContext, rootContextSnapshot, emptyTreeContext, null, null, emptyContextObject, null);
    pushComponentStack(rootTask);
    request.pingedTasks.push(rootTask);
    return request;
  }
  const replay: ReplaySet = {
    nodes: postponedState.replayNodes,
    slots: postponedState.replaySlots,
    pendingTasks: 0
  };
  const rootTask = createReplayTask(request, null, replay, children, -1, null, null, request.abortableTasks, null, postponedState.rootFormatContext, rootContextSnapshot, emptyTreeContext, null, null, emptyContextObject, null);
  pushComponentStack(rootTask);
  request.pingedTasks.push(rootTask);
  return request;
}
export function resumeAndPrerenderRequest(children: ReactNodeList, postponedState: PostponedState, renderState: RenderState, onError: void | ((error: unknown, errorInfo: ErrorInfo) => string | null | undefined), onBrowserBailout: void | ((error: unknown, errorInfo: ErrorInfo) => void), onAllReady: void | (() => void), onShellReady: void | (() => void), onShellError: void | ((error: unknown) => void), onFatalError: void | ((error: unknown) => void)): Request {
  const request = resumeRequest(children, postponedState, renderState, onError, onBrowserBailout, onAllReady, onShellReady, onShellError, onFatalError);
  request.trackedPostpones = {
    workingMap: new Map(),
    rootNodes: [],
    rootSlots: null
  };
  return request;
}
export type FizzAsyncContext = {
  getDispatcher: () => AsyncDispatcher | null;
  getStore: () => Request | void;
  capture: (request: Request) => RequestContext;
};
const localContext: FizzAsyncContext | null = supportsRequestStorage ? {
  getDispatcher() {
    const request = requestStorage.getStore();
    return request === undefined ? null : request.dispatcher;
  },
  getStore: () => requestStorage.getStore(),
  capture: captureRequestContext
} : null;
if (!disableClientCache && ReactSharedInternals.asyncContext == null) {
  ReactSharedInternals.asyncContext = localContext;
}
function getRequestContext(): FizzAsyncContext | null {
  return disableClientCache ? localContext : ReactSharedInternals.asyncContext;
}
let currentRequest: null | Request = null;
export function resolveRequest(): null | Request {
  if (currentRequest) return currentRequest;
  const context = getRequestContext();
  if (context !== null) {
    const request = context.getStore();
    if (request && request.dispatcher === DefaultAsyncDispatcher) return request;
  }
  return null;
}
export function resolveRequestCache(): CacheRoot | null {
  const request = resolveRequest();
  if (request === null) {
    return null;
  }
  if (request.cache === null) {
    request.cache = new WeakMap();
  }
  return request.cache;
}
function pingTask(request: Request, task: Task): void {
  const pingedTasks = request.pingedTasks;
  pingedTasks.push(task);
  if (isWorkLoopExternallyDriven) {
    return;
  } else {
    if (request.pingedTasks.length === 1) {
      request.flushScheduled = request.destination !== null;
      if (request.trackedPostpones !== null || request.status === OPENING) {
        scheduleMicrotask(() => runInRequestContext(request, performWork, null));
      } else {
        scheduleWork(() => runInRequestContext(request, performWork, null));
      }
    }
  }
}
function pingRejectedTask(request: Request, task: Task, error: unknown): void {
  if (!request.aborted) {
    pingTask(request, task);
    return;
  }
  if (!task.abortSet.delete(task)) {
    return;
  }
  {
    finishAbortedTask(task, request, error);
  }
}
function createSuspenseBoundary(request: Request, row: null | SuspenseListRow, fallbackAbortableTasks: Set<Task>, preamble: null | Preamble, defer: boolean): SuspenseBoundary {
  const boundary: SuspenseBoundary = {
    status: PENDING,
    rootSegmentID: -1,
    parentFlushed: false,
    pendingTasks: 0,
    row: row,
    completedSegments: [],
    byteSize: 0,
    defer: defer,
    fallbackAbortableTasks,
    errorDigest: null,
    contentState: createHoistableState(),
    fallbackState: createHoistableState(),
    preamble,
    tracked: null
  };
  if (enableSuspenseThrottleConfig) {
    boundary.throttle = null;
  }
  if (row !== null) {
    row.pendingTasks++;
    const blockedBoundaries = row.boundaries;
    if (blockedBoundaries !== null) {
      request.allPendingTasks++;
      boundary.pendingTasks++;
      blockedBoundaries.push(boundary);
    }
    const inheritedHoistables = row.inheritedHoistables;
    if (inheritedHoistables !== null) {
      hoistHoistables(boundary.contentState, inheritedHoistables);
    }
  }
  return boundary;
}
function createRenderTask(request: Request, thenableState: ThenableState | null, node: ReactNodeList, childIndex: number, blockedBoundary: Root | SuspenseBoundary, blockedSegment: Segment, blockedPreamble: null | PreambleState, hoistableState: null | HoistableState, abortSet: Set<Task>, keyPath: Root | KeyNode, formatContext: FormatContext, context: ContextSnapshot, treeContext: TreeContext, row: null | SuspenseListRow, componentStack: null | ComponentStackNode, legacyContext: LegacyContext, debugTask: null | ConsoleTask): RenderTask {
  request.allPendingTasks++;
  if (blockedBoundary === null) {
    request.pendingRootTasks++;
  } else {
    blockedBoundary.pendingTasks++;
  }
  if (row !== null) {
    row.pendingTasks++;
  }
  const task: RenderTask = {
    replay: null,
    node,
    childIndex,
    ping: {
      resolve: () => pingTask(request, task),
      reject: error => pingRejectedTask(request, task, error)
    },
    blockedBoundary,
    blockedSegment,
    blockedPreamble,
    hoistableState,
    abortSet,
    keyPath,
    formatContext,
    context,
    treeContext,
    row,
    componentStack,
    thenableState
  } as unknown;
  if (!disableLegacyContext) {
    task.legacyContext = legacyContext;
  }
  abortSet.add(task);
  return task;
}
function createReplayTask(request: Request, thenableState: ThenableState | null, replay: ReplaySet, node: ReactNodeList, childIndex: number, blockedBoundary: Root | SuspenseBoundary, hoistableState: null | HoistableState, abortSet: Set<Task>, keyPath: Root | KeyNode, formatContext: FormatContext, context: ContextSnapshot, treeContext: TreeContext, row: null | SuspenseListRow, componentStack: null | ComponentStackNode, legacyContext: LegacyContext, debugTask: null | ConsoleTask): ReplayTask {
  request.allPendingTasks++;
  if (blockedBoundary === null) {
    request.pendingRootTasks++;
  } else {
    blockedBoundary.pendingTasks++;
  }
  if (row !== null) {
    row.pendingTasks++;
  }
  replay.pendingTasks++;
  const task: ReplayTask = {
    replay,
    node,
    childIndex,
    ping: {
      resolve: () => pingTask(request, task),
      reject: error => pingRejectedTask(request, task, error)
    },
    blockedBoundary,
    blockedSegment: null,
    blockedPreamble: null,
    hoistableState,
    abortSet,
    keyPath,
    formatContext,
    context,
    treeContext,
    row,
    componentStack,
    thenableState
  } as unknown;
  if (!disableLegacyContext) {
    task.legacyContext = legacyContext;
  }
  abortSet.add(task);
  return task;
}
function createPendingSegment(request: Request, index: number, boundary: null | SuspenseBoundary, parentFormatContext: FormatContext, lastPushedText: boolean, textEmbedded: boolean): Segment {
  return {
    status: PENDING,
    parentFlushed: false,
    id: -1,
    index,
    chunks: [],
    children: [],
    preambleChildren: [],
    parentFormatContext,
    boundary,
    lastPushedText,
    textEmbedded
  };
}
function getCurrentStackInDEV(): string {
  return '';
}
function getStackFromNode(stackNode: ComponentStackNode): string {
  return getStackByComponentStackNode(stackNode);
}
function pushHaltedAwaitOnComponentStack(task: Task, debugInfo: void | null | ReactDebugInfo): void {
  {
    throw new Error('pushHaltedAwaitOnComponentStack should never be called in production. This is a bug in React.');
  }
  if (debugInfo != null) {
    for (let i = debugInfo.length - 1; i >= 0; i--) {
      const info = debugInfo[i];
      if (info.awaited != null) {
        const asyncInfo: ReactAsyncInfo = info as unknown;
        const bestStack = asyncInfo.debugStack == null ? asyncInfo.awaited : asyncInfo;
        if (bestStack.debugStack !== undefined) {
          task.componentStack = {
            parent: task.componentStack,
            type: asyncInfo,
            owner: bestStack.owner,
            stack: bestStack.debugStack
          };
          task.debugTask = bestStack.debugTask as unknown;
          break;
        }
      }
    }
  }
}
function rerenderStalledTask(request: Request, task: Task): void {
  const prevStatus = request.status;
  const prevAborted = request.aborted;
  request.status = STALLED_DEV;
  request.aborted = false;
  const prevContext = getActiveContext();
  const prevDispatcher = ReactSharedInternals.H;
  ReactSharedInternals.H = HooksDispatcher;
  const prevAsyncDispatcher = ReactSharedInternals.A;
  ReactSharedInternals.A = DefaultAsyncDispatcher;
  const prevRequest = currentRequest;
  currentRequest = request;
  const prevGetCurrentStackImpl = ReactSharedInternals.getCurrentStack;
  ReactSharedInternals.getCurrentStack = getCurrentStackInDEV;
  const prevResumableState = currentResumableState;
  setCurrentResumableState(request.resumableState);
  switchContext(task.context);
  const prevTaskInDEV = currentTaskInDEV;
  setCurrentTaskInDEV(task);
  try {
    retryNode(request, task);
  } catch (x) {
    resetHooksState();
  } finally {
    setCurrentTaskInDEV(prevTaskInDEV);
    setCurrentResumableState(prevResumableState);
    ReactSharedInternals.H = prevDispatcher;
    ReactSharedInternals.A = prevAsyncDispatcher;
    ReactSharedInternals.getCurrentStack = prevGetCurrentStackImpl;
    if (prevDispatcher === HooksDispatcher) {
      switchContext(prevContext);
    }
    currentRequest = prevRequest;
    request.status = prevStatus;
    request.aborted = prevAborted;
  }
}
function pushSuspendedCallSiteOnComponentStack(request: Request, task: Task): void {
  setCaptureSuspendedCallSiteDEV(true);
  const restoreThenableState = ensureSuspendableThenableStateDEV(task.thenableState as unknown as ThenableState);
  try {
    rerenderStalledTask(request, task);
  } finally {
    restoreThenableState();
    setCaptureSuspendedCallSiteDEV(false);
  }
  const suspendCallSiteStack = getSuspendedCallSiteStackDEV();
  const suspendCallSiteDebugTask = getSuspendedCallSiteDebugTaskDEV();
  if (suspendCallSiteStack !== null) {
    const ownerStack = task.componentStack;
    task.componentStack = {
      owner: ownerStack,
      parent: suspendCallSiteStack.parent,
      stack: suspendCallSiteStack.stack,
      type: suspendCallSiteStack.type
    };
  }
  task.debugTask = suspendCallSiteDebugTask;
}
function pushServerComponentStack(task: Task, debugInfo: void | null | ReactDebugInfo): void {
  {
    throw new Error('pushServerComponentStack should never be called in production. This is a bug in React.');
  }
  if (debugInfo != null) {
    const stack: ReactDebugInfo = debugInfo;
    for (let i = 0; i < stack.length; i++) {
      const componentInfo: ReactComponentInfo = stack[i] as unknown;
      if (typeof componentInfo.name !== 'string') {
        continue;
      }
      if (componentInfo.debugStack === undefined) {
        continue;
      }
      task.componentStack = {
        parent: task.componentStack,
        type: componentInfo,
        owner: componentInfo.owner,
        stack: componentInfo.debugStack
      };
      task.debugTask = componentInfo.debugTask as unknown;
    }
  }
}
function pushComponentStack(task: Task): void {
  const node = task.node;
  if (typeof node === 'object' && node !== null) {
    switch ((node as unknown).$$typeof) {
      case REACT_ELEMENT_TYPE:
        {
          const element: unknown = node;
          const type = element.type;
          const owner = null;
          const stack = null;
          task.componentStack = createComponentStackFromType(task.componentStack, type, owner, stack);
          break;
        }
      case REACT_LAZY_TYPE:
        {
          break;
        }
      default:
        {}
    }
  }
}
function createComponentStackFromType(parent: null | ComponentStackNode, type: unknown | string | symbol, owner: void | null | ReactComponentInfo | ComponentStackNode, stack: void | null | string | Error): ComponentStackNode {
  return {
    parent,
    type
  };
}
function replaceSuspenseComponentStackWithSuspenseFallbackStack(componentStack: null | ComponentStackNode): null | ComponentStackNode {
  if (componentStack === null) {
    return null;
  }
  return createComponentStackFromType(componentStack.parent, 'Suspense Fallback', null, null);
}
type ThrownInfo = {
  componentStack?: string;
};
export type ErrorInfo = ThrownInfo;
function getThrownInfo(node: null | ComponentStackNode): ThrownInfo {
  const errorInfo: ThrownInfo = {};
  if (node) {
    Object.defineProperty(errorInfo, 'componentStack', {
      configurable: true,
      enumerable: true,
      get() {
        const stack = getStackFromNode(node);
        Object.defineProperty(errorInfo, 'componentStack', {
          value: stack
        });
        return stack;
      }
    });
  }
  return errorInfo;
}
function encodeErrorForBoundary(boundary: SuspenseBoundary, digest: string | null | undefined, error: unknown, thrownInfo: ThrownInfo, wasAborted: boolean) {
  boundary.errorDigest = digest;
}
function logRecoverableError(request: Request, error: unknown, errorInfo: ThrownInfo, debugTask: null | ConsoleTask): string | null | undefined {
  if (isRecoverableError(error)) {
    logBrowserBailout(request, error, errorInfo, debugTask);
    return REACT_RECOVERABLE_DIGEST;
  }
  const onError = request.onError;
  const errorDigest = onError(error, errorInfo);
  if (errorDigest != null && typeof errorDigest !== 'string') {
    return;
  }
  return errorDigest === '' ? undefined : errorDigest;
}
function logBrowserBailout(request: Request, error: unknown, errorInfo: ThrownInfo, debugTask: null | ConsoleTask): void {
  const onBrowserBailout = request.onBrowserBailout;
  {
    onBrowserBailout(error, errorInfo);
  }
}
function fatalError(request: Request, error: unknown, errorInfo: ThrownInfo, debugTask: null | ConsoleTask): void {
  const onShellError = request.onShellError;
  const onFatalError = request.onFatalError;
  const shellComplete = request.pendingRootTasks === 0;
  {
    if (!shellComplete) {
      onShellError(error);
    }
    onFatalError(error);
  }
  endRenderLifetime(request);
  if (request.destination !== null) {
    request.status = CLOSED;
    closeWithError(request.destination, error);
  } else {
    request.status = CLOSING;
    if (!request.aborted) {
      request.fatalError = error;
    }
  }
}
function setSuspenseBoundaryThrottle(boundary: SuspenseBoundary, value: unknown): void {
  const throttle = getValidSuspenseThrottle(value);
  boundary.throttle = throttle;
}
function renderSuspenseBoundary(request: Request, someTask: Task, keyPath: KeyNode, props: SuspenseProps): void {
  if (someTask.replay !== null) {
    const prevKeyPath = someTask.keyPath;
    const prevContext = someTask.formatContext;
    const prevRow = someTask.row;
    someTask.keyPath = keyPath;
    someTask.formatContext = getSuspenseContentFormatContext(request.resumableState, prevContext);
    someTask.row = null;
    const content: ReactNodeList = props.children;
    try {
      renderNode(request, someTask, content, -1);
    } finally {
      someTask.keyPath = prevKeyPath;
      someTask.formatContext = prevContext;
      someTask.row = prevRow;
    }
    return;
  }
  const task: RenderTask = someTask;
  const prevKeyPath = task.keyPath;
  const prevContext = task.formatContext;
  const prevRow = task.row;
  const parentBoundary = task.blockedBoundary;
  const parentPreamble = task.blockedPreamble;
  const parentHoistableState = task.hoistableState;
  const parentSegment = task.blockedSegment;
  const fallback: ReactNodeList = props.fallback;
  const content: ReactNodeList = props.children;
  const defer: boolean = enableCPUSuspense && props.defer === true;
  const fallbackAbortSet: Set<Task> = new Set();
  const newBoundary = createSuspenseBoundary(request, task.row, fallbackAbortSet, canHavePreamble(task.formatContext) ? createPreamble() : null, defer);
  if (enableSuspenseThrottleConfig) {
    setSuspenseBoundaryThrottle(newBoundary, props.unstable_throttle);
  }
  const insertionIndex = parentSegment.chunks.length;
  const boundarySegment = createPendingSegment(request, insertionIndex, newBoundary, task.formatContext, false, false);
  parentSegment.children.push(boundarySegment);
  parentSegment.lastPushedText = false;
  const contentRootSegment = createPendingSegment(request, 0, null, task.formatContext, false, false);
  contentRootSegment.parentFlushed = true;
  const trackedPostpones = request.trackedPostpones;
  if (trackedPostpones !== null || defer) {
    const suspenseComponentStack = task.componentStack;
    const fallbackKeyPath: KeyNode = [keyPath[0], 'Suspense Fallback', keyPath[2]];
    if (trackedPostpones !== null) {
      const fallbackReplayNode: ReplayNode = [fallbackKeyPath[1], fallbackKeyPath[2], [] as Array<ReplayNode>, null];
      trackedPostpones.workingMap.set(fallbackKeyPath, fallbackReplayNode);
      newBoundary.tracked = {
        contentKeyPath: keyPath,
        fallbackNode: fallbackReplayNode
      };
    }
    task.blockedSegment = boundarySegment;
    task.blockedPreamble = newBoundary.preamble === null ? null : newBoundary.preamble.fallback;
    task.keyPath = fallbackKeyPath;
    task.formatContext = getSuspenseFallbackFormatContext(request.resumableState, prevContext);
    task.componentStack = replaceSuspenseComponentStackWithSuspenseFallbackStack(suspenseComponentStack);
    try {
      renderNode(request, task, fallback, -1);
      pushSegmentFinale(boundarySegment.chunks, request.renderState, boundarySegment.lastPushedText, boundarySegment.textEmbedded);
      boundarySegment.status = COMPLETED;
      finishedSegment(request, parentBoundary, boundarySegment);
    } catch (thrownValue: unknown) {
      if (request.aborted) {
        boundarySegment.status = ABORTED;
      } else {
        boundarySegment.status = ERRORED;
      }
      throw thrownValue;
    } finally {
      task.blockedSegment = parentSegment;
      task.blockedPreamble = parentPreamble;
      task.keyPath = prevKeyPath;
      task.formatContext = prevContext;
    }
    const suspendedPrimaryTask = createRenderTask(request, null, content, -1, newBoundary, contentRootSegment, newBoundary.preamble === null ? null : newBoundary.preamble.content, newBoundary.contentState, task.abortSet, keyPath, getSuspenseContentFormatContext(request.resumableState, task.formatContext), task.context, task.treeContext, null, suspenseComponentStack, !disableLegacyContext ? task.legacyContext : emptyContextObject, null);
    pushComponentStack(suspendedPrimaryTask);
    request.pingedTasks.push(suspendedPrimaryTask);
  } else {
    task.blockedBoundary = newBoundary;
    task.blockedPreamble = newBoundary.preamble === null ? null : newBoundary.preamble.content;
    task.hoistableState = newBoundary.contentState;
    task.blockedSegment = contentRootSegment;
    task.keyPath = keyPath;
    task.formatContext = getSuspenseContentFormatContext(request.resumableState, prevContext);
    task.row = null;
    try {
      renderNode(request, task, content, -1);
      pushSegmentFinale(contentRootSegment.chunks, request.renderState, contentRootSegment.lastPushedText, contentRootSegment.textEmbedded);
      contentRootSegment.status = COMPLETED;
      finishedSegment(request, newBoundary, contentRootSegment);
      queueCompletedSegment(newBoundary, contentRootSegment);
      if (newBoundary.pendingTasks === 0 && newBoundary.status === PENDING) {
        newBoundary.status = COMPLETED;
        if (!isEligibleForOutlining(request, newBoundary)) {
          if (prevRow !== null) {
            if (--prevRow.pendingTasks === 0) {
              finishSuspenseListRow(request, prevRow);
            }
          }
          if (request.pendingRootTasks === 0 && task.blockedPreamble) {
            preparePreamble(request);
          }
          return;
        }
      } else {
        const boundaryRow = prevRow;
        if (boundaryRow !== null && boundaryRow.together) {
          tryToResolveTogetherRow(request, boundaryRow);
        }
      }
    } catch (thrownValue: unknown) {
      newBoundary.status = CLIENT_RENDERED;
      let error: unknown;
      if (request.aborted) {
        contentRootSegment.status = ABORTED;
        error = request.fatalError;
      } else {
        contentRootSegment.status = ERRORED;
        error = thrownValue;
      }
      const thrownInfo = getThrownInfo(task.componentStack);
      const errorDigest = logRecoverableError(request, error, thrownInfo, null);
      encodeErrorForBoundary(newBoundary, errorDigest, error, thrownInfo, false);
      untrackBoundary(request, newBoundary);
    } finally {
      task.blockedBoundary = parentBoundary;
      task.blockedPreamble = parentPreamble;
      task.hoistableState = parentHoistableState;
      task.blockedSegment = parentSegment;
      task.keyPath = prevKeyPath;
      task.formatContext = prevContext;
      task.row = prevRow;
    }
    const fallbackKeyPath: KeyNode = [keyPath[0], 'Suspense Fallback', keyPath[2]];
    const suspendedFallbackTask = createRenderTask(request, null, fallback, -1, parentBoundary, boundarySegment, newBoundary.preamble === null ? null : newBoundary.preamble.fallback, newBoundary.fallbackState, fallbackAbortSet, fallbackKeyPath, getSuspenseFallbackFormatContext(request.resumableState, task.formatContext), task.context, task.treeContext, task.row, replaceSuspenseComponentStackWithSuspenseFallbackStack(task.componentStack), !disableLegacyContext ? task.legacyContext : emptyContextObject, null);
    pushComponentStack(suspendedFallbackTask);
    request.pingedTasks.push(suspendedFallbackTask);
  }
}
function replaySuspenseBoundary(request: Request, task: ReplayTask, keyPath: KeyNode, props: unknown, id: number, childNodes: Array<ReplayNode>, childSlots: ResumeSlots, fallbackNodes: Array<ReplayNode>, fallbackSlots: ResumeSlots): void {
  const prevKeyPath = task.keyPath;
  const prevContext = task.formatContext;
  const prevRow = task.row;
  const previousReplaySet: ReplaySet = task.replay;
  const parentBoundary = task.blockedBoundary;
  const parentHoistableState = task.hoistableState;
  const content: ReactNodeList = props.children;
  const fallback: ReactNodeList = props.fallback;
  const defer: boolean = enableCPUSuspense && props.defer === true;
  const fallbackAbortSet: Set<Task> = new Set();
  const resumedBoundary = createSuspenseBoundary(request, task.row, fallbackAbortSet, canHavePreamble(task.formatContext) ? createPreamble() : null, defer);
  if (enableSuspenseThrottleConfig) {
    setSuspenseBoundaryThrottle(resumedBoundary, props.unstable_throttle);
  }
  resumedBoundary.parentFlushed = true;
  resumedBoundary.rootSegmentID = id;
  const fallbackKeyPath: KeyNode = [keyPath[0], 'Suspense Fallback', keyPath[2]];
  const trackedPostpones = request.trackedPostpones;
  if (trackedPostpones !== null) {
    const fallbackReplayNode: ReplayNode = [fallbackKeyPath[1], fallbackKeyPath[2], [] as Array<ReplayNode>, null];
    trackedPostpones.workingMap.set(fallbackKeyPath, fallbackReplayNode);
    resumedBoundary.tracked = {
      contentKeyPath: keyPath,
      fallbackNode: fallbackReplayNode
    };
  }
  task.blockedBoundary = resumedBoundary;
  task.hoistableState = resumedBoundary.contentState;
  task.keyPath = keyPath;
  task.formatContext = getSuspenseContentFormatContext(request.resumableState, prevContext);
  task.row = null;
  task.replay = {
    nodes: childNodes,
    slots: childSlots,
    pendingTasks: 1
  };
  try {
    renderNode(request, task, content, -1);
    if (task.replay.pendingTasks === 1 && task.replay.nodes.length > 0) {
      throw new Error("Couldn't find all resumable slots by key/index during replaying. " + "The tree doesn't match so React will fallback to client rendering.");
    }
    task.replay.pendingTasks--;
    if (resumedBoundary.pendingTasks === 0 && resumedBoundary.status === PENDING) {
      resumedBoundary.status = COMPLETED;
      request.completedBoundaries.push(resumedBoundary);
      return;
    }
  } catch (thrownValue: unknown) {
    resumedBoundary.status = CLIENT_RENDERED;
    const error = request.aborted ? request.fatalError : thrownValue;
    const thrownInfo = getThrownInfo(task.componentStack);
    const errorDigest = logRecoverableError(request, error, thrownInfo, null);
    encodeErrorForBoundary(resumedBoundary, errorDigest, error, thrownInfo, false);
    task.replay.pendingTasks--;
    request.clientRenderedBoundaries.push(resumedBoundary);
  } finally {
    task.blockedBoundary = parentBoundary;
    task.hoistableState = parentHoistableState;
    task.replay = previousReplaySet;
    task.keyPath = prevKeyPath;
    task.formatContext = prevContext;
    task.row = prevRow;
  }
  const fallbackReplay = {
    nodes: fallbackNodes,
    slots: fallbackSlots,
    pendingTasks: 0
  };
  const suspendedFallbackTask = createReplayTask(request, null, fallbackReplay, fallback, -1, parentBoundary, resumedBoundary.fallbackState, fallbackAbortSet, fallbackKeyPath, getSuspenseFallbackFormatContext(request.resumableState, task.formatContext), task.context, task.treeContext, task.row, replaceSuspenseComponentStackWithSuspenseFallbackStack(task.componentStack), !disableLegacyContext ? task.legacyContext : emptyContextObject, null);
  pushComponentStack(suspendedFallbackTask);
  request.pingedTasks.push(suspendedFallbackTask);
}
function finishSuspenseListRow(request: Request, row: SuspenseListRow): void {
  unblockSuspenseListRow(request, row.next, row.hoistables);
}
function unblockSuspenseListRow(request: Request, unblockedRow: null | SuspenseListRow, inheritedHoistables: null | HoistableState): void {
  while (unblockedRow !== null) {
    if (inheritedHoistables !== null) {
      hoistHoistables(unblockedRow.hoistables, inheritedHoistables);
      unblockedRow.inheritedHoistables = inheritedHoistables;
    }
    const unblockedBoundaries = unblockedRow.boundaries;
    if (unblockedBoundaries !== null) {
      unblockedRow.boundaries = null;
      for (let i = 0; i < unblockedBoundaries.length; i++) {
        const unblockedBoundary = unblockedBoundaries[i];
        if (inheritedHoistables !== null) {
          hoistHoistables(unblockedBoundary.contentState, inheritedHoistables);
        }
        finishedTask(request, unblockedBoundary, null, null);
      }
    }
    unblockedRow.pendingTasks--;
    if (unblockedRow.pendingTasks > 0) {
      break;
    }
    inheritedHoistables = unblockedRow.hoistables;
    unblockedRow = unblockedRow.next;
  }
}
function trackPostponedSuspenseListRow(request: Request, trackedPostpones: PostponedHoles, postponedRow: null | SuspenseListRow): void {
  if (postponedRow !== null) {
    const postponedBoundaries = postponedRow.boundaries;
    if (postponedBoundaries !== null) {
      postponedRow.boundaries = null;
      for (let i = 0; i < postponedBoundaries.length; i++) {
        const postponedBoundary = postponedBoundaries[i];
        trackPostponedBoundary(request, trackedPostpones, postponedBoundary);
        finishedTask(request, postponedBoundary, null, null);
      }
    }
  }
}
function tryToResolveTogetherRow(request: Request, togetherRow: SuspenseListRow): void {
  const boundaries = togetherRow.boundaries;
  if (boundaries === null || togetherRow.pendingTasks !== boundaries.length) {
    return;
  }
  let allCompleteAndInlinable = true;
  for (let i = 0; i < boundaries.length; i++) {
    const rowBoundary = boundaries[i];
    if (rowBoundary.pendingTasks !== 1 || rowBoundary.parentFlushed || isEligibleForOutlining(request, rowBoundary)) {
      allCompleteAndInlinable = false;
      break;
    }
  }
  if (allCompleteAndInlinable) {
    unblockSuspenseListRow(request, togetherRow, togetherRow.hoistables);
  }
}
function createSuspenseListRow(previousRow: null | SuspenseListRow): SuspenseListRow {
  const newRow: SuspenseListRow = {
    pendingTasks: 1,
    boundaries: null,
    hoistables: createHoistableState(),
    inheritedHoistables: null,
    together: false,
    next: null
  };
  if (previousRow !== null && previousRow.pendingTasks > 0) {
    newRow.pendingTasks++;
    newRow.boundaries = [];
    previousRow.next = newRow;
  }
  return newRow;
}
function renderSuspenseListRows(request: Request, task: Task, keyPath: KeyNode, rows: Array<ReactNodeList>, revealOrder: void | "forwards" | "backwards" | "unstable_legacy-backwards"): void {
  const prevKeyPath = task.keyPath;
  const prevTreeContext = task.treeContext;
  const prevRow = task.row;
  const previousComponentStack = task.componentStack;
  let previousDebugTask = null;
  task.keyPath = keyPath;
  const totalChildren = rows.length;
  let previousSuspenseListRow: null | SuspenseListRow = null;
  if (task.replay !== null) {
    const resumeSlots = task.replay.slots;
    if (resumeSlots !== null && typeof resumeSlots === 'object') {
      for (let n = 0; n < totalChildren; n++) {
        const i = revealOrder !== 'backwards' && revealOrder !== 'unstable_legacy-backwards' ? n : totalChildren - 1 - n;
        const node = rows[i];
        task.row = previousSuspenseListRow = createSuspenseListRow(previousSuspenseListRow);
        task.treeContext = pushTreeContext(prevTreeContext, totalChildren, i);
        const resumeSegmentID = resumeSlots[i];
        if (typeof resumeSegmentID === 'number') {
          resumeNode(request, task, resumeSegmentID, node, i);
          delete resumeSlots[i];
        } else {
          renderNode(request, task, node, i);
        }
        if (--previousSuspenseListRow.pendingTasks === 0) {
          finishSuspenseListRow(request, previousSuspenseListRow);
        }
      }
    } else {
      for (let n = 0; n < totalChildren; n++) {
        const i = revealOrder !== 'backwards' && revealOrder !== 'unstable_legacy-backwards' ? n : totalChildren - 1 - n;
        const node = rows[i];
        task.row = previousSuspenseListRow = createSuspenseListRow(previousSuspenseListRow);
        task.treeContext = pushTreeContext(prevTreeContext, totalChildren, i);
        renderNode(request, task, node, i);
        if (--previousSuspenseListRow.pendingTasks === 0) {
          finishSuspenseListRow(request, previousSuspenseListRow);
        }
      }
    }
  } else {
    task = task as unknown as RenderTask;
    if (revealOrder !== 'backwards' && revealOrder !== 'unstable_legacy-backwards') {
      for (let i = 0; i < totalChildren; i++) {
        const node = rows[i];
        task.row = previousSuspenseListRow = createSuspenseListRow(previousSuspenseListRow);
        task.treeContext = pushTreeContext(prevTreeContext, totalChildren, i);
        renderNode(request, task, node, i);
        if (--previousSuspenseListRow.pendingTasks === 0) {
          finishSuspenseListRow(request, previousSuspenseListRow);
        }
      }
    } else {
      const parentSegment = task.blockedSegment;
      const childIndex = parentSegment.children.length;
      const insertionIndex = parentSegment.chunks.length;
      for (let n = 0; n < totalChildren; n++) {
        const i = revealOrder === 'unstable_legacy-backwards' ? totalChildren - 1 - n : n;
        const node = rows[i];
        task.row = previousSuspenseListRow = createSuspenseListRow(previousSuspenseListRow);
        task.treeContext = pushTreeContext(prevTreeContext, totalChildren, i);
        const newSegment = createPendingSegment(request, insertionIndex, null, task.formatContext, i === 0 ? parentSegment.lastPushedText : true, true);
        parentSegment.children.splice(childIndex, 0, newSegment);
        task.blockedSegment = newSegment;
        try {
          renderNode(request, task, node, i);
          pushSegmentFinale(newSegment.chunks, request.renderState, newSegment.lastPushedText, newSegment.textEmbedded);
          newSegment.status = COMPLETED;
          finishedSegment(request, task.blockedBoundary, newSegment);
          if (--previousSuspenseListRow.pendingTasks === 0) {
            finishSuspenseListRow(request, previousSuspenseListRow);
          }
        } catch (thrownValue: unknown) {
          if (request.aborted) {
            newSegment.status = ABORTED;
          } else {
            newSegment.status = ERRORED;
          }
          throw thrownValue;
        }
      }
      task.blockedSegment = parentSegment;
      parentSegment.lastPushedText = false;
    }
  }
  if (prevRow !== null && previousSuspenseListRow !== null && previousSuspenseListRow.pendingTasks > 0) {
    prevRow.pendingTasks++;
    previousSuspenseListRow.next = prevRow;
  }
  task.treeContext = prevTreeContext;
  task.row = prevRow;
  task.keyPath = prevKeyPath;
}
function renderSuspenseList(request: Request, task: Task, keyPath: KeyNode, props: SuspenseListProps): void {
  const children: unknown = props.children;
  const revealOrder: SuspenseListRevealOrder = props.revealOrder;
  if (revealOrder !== 'independent' && revealOrder !== 'together') {
    if (isArray(children)) {
      renderSuspenseListRows(request, task, keyPath, children, revealOrder);
      return;
    }
    const iteratorFn = getIteratorFn(children);
    if (iteratorFn) {
      const iterator = iteratorFn.call(children);
      if (request.aborted) {
        throw null;
      }
      if (iterator) {
        let step = iterator.next();
        if (request.aborted) {
          throw null;
        }
        if (!step.done) {
          const rows = [];
          do {
            rows.push(step.value);
            step = iterator.next();
          } while (!step.done);
          if (request.aborted) {
            throw null;
          }
          renderSuspenseListRows(request, task, keyPath, children, revealOrder);
        }
        return;
      }
    }
    if (enableAsyncIterableChildren && typeof (children as unknown)[ASYNC_ITERATOR] === 'function') {
      const iterator: AsyncIterator<ReactNodeList> = (children as unknown)[ASYNC_ITERATOR]();
      if (request.aborted) {
        throw null;
      }
      if (iterator) {
        const prevThenableState = task.thenableState;
        task.thenableState = null;
        prepareToUseThenableState(prevThenableState);
        const rows = [];
        let done = false;
        if (iterator === children) {
          let step = readPreviousThenableFromState();
          while (step !== undefined) {
            if (step.done) {
              done = true;
              break;
            }
            rows.push(step.value);
            step = readPreviousThenableFromState();
          }
        }
        if (!done) {
          let step = unwrapThenable(iterator.next());
          while (!step.done) {
            rows.push(step.value);
            step = unwrapThenable(iterator.next());
          }
        }
        if (request.aborted) {
          throw null;
        }
        renderSuspenseListRows(request, task, keyPath, rows, revealOrder);
        return;
      }
    }
  }
  if (revealOrder === 'together') {
    const prevKeyPath = task.keyPath;
    const prevRow = task.row;
    const newRow = task.row = createSuspenseListRow(null);
    newRow.boundaries = [];
    newRow.together = true;
    task.keyPath = keyPath;
    renderNodeDestructive(request, task, children, -1);
    if (--newRow.pendingTasks === 0) {
      finishSuspenseListRow(request, newRow);
    }
    task.keyPath = prevKeyPath;
    task.row = prevRow;
    if (prevRow !== null && newRow.pendingTasks > 0) {
      prevRow.pendingTasks++;
      newRow.next = prevRow;
    }
    return;
  }
  const prevKeyPath = task.keyPath;
  task.keyPath = keyPath;
  renderNodeDestructive(request, task, children, -1);
  task.keyPath = prevKeyPath;
}
function renderPreamble(request: Request, task: RenderTask, blockedSegment: Segment, node: ReactNodeList): void {
  const preambleSegment = createPendingSegment(request, 0, null, task.formatContext, false, false);
  blockedSegment.preambleChildren.push(preambleSegment);
  task.blockedSegment = preambleSegment;
  try {
    renderNode(request, task, node, -1);
    pushSegmentFinale(preambleSegment.chunks, request.renderState, preambleSegment.lastPushedText, preambleSegment.textEmbedded);
    preambleSegment.status = COMPLETED;
    finishedSegment(request, task.blockedBoundary, preambleSegment);
  } finally {
    task.blockedSegment = blockedSegment;
  }
}
function renderHostElement(request: Request, task: Task, keyPath: KeyNode, type: string, props: unknown): void {
  const segment = task.blockedSegment;
  if (segment === null) {
    const children = props.children;
    const prevContext = task.formatContext;
    const prevKeyPath = task.keyPath;
    task.formatContext = getChildFormatContext(prevContext, type, props);
    task.keyPath = keyPath;
    renderNode(request, task, children, -1);
    task.formatContext = prevContext;
    task.keyPath = prevKeyPath;
  } else {
    const children = pushStartInstance(segment.chunks, type, props, request.resumableState, request.renderState, task.blockedPreamble, task.hoistableState, task.formatContext, segment.lastPushedText);
    segment.lastPushedText = false;
    const prevContext = task.formatContext;
    const prevKeyPath = task.keyPath;
    task.keyPath = keyPath;
    const newContext = task.formatContext = getChildFormatContext(prevContext, type, props);
    if (isPreambleContext(newContext)) {
      renderPreamble(request, task as RenderTask, segment, children);
    } else {
      renderNode(request, task, children, -1);
    }
    task.formatContext = prevContext;
    task.keyPath = prevKeyPath;
    pushEndInstance(segment.chunks, type, props, request.resumableState, prevContext);
    segment.lastPushedText = false;
  }
}
function shouldConstruct(Component: unknown) {
  return Component.prototype && Component.prototype.isReactComponent;
}
function renderWithHooks<Props, SecondArg>(request: Request, task: Task, keyPath: KeyNode, Component: (p: Props, arg: SecondArg) => unknown, props: Props, secondArg: SecondArg): unknown {
  const prevThenableState = task.thenableState;
  task.thenableState = null;
  const componentIdentity = {};
  prepareToUseHooks(request, task, keyPath, componentIdentity, prevThenableState);
  let result;
  {
    result = Component(props, secondArg);
  }
  return finishHooks(Component, props, result, secondArg);
}
function finishClassComponent(request: Request, task: Task, keyPath: KeyNode, instance: unknown, Component: unknown, props: unknown): ReactNodeList {
  let nextChildren;
  {
    nextChildren = instance.render();
  }
  if (request.aborted) {
    throw null;
  }
  if (!disableLegacyContext) {
    const childContextTypes = Component.childContextTypes;
    if (childContextTypes !== null && childContextTypes !== undefined) {
      const previousContext = task.legacyContext;
      const mergedContext = processChildContext(instance, Component, previousContext, childContextTypes);
      task.legacyContext = mergedContext;
      renderNodeDestructive(request, task, nextChildren, -1);
      task.legacyContext = previousContext;
      return;
    }
  }
  const prevKeyPath = task.keyPath;
  task.keyPath = keyPath;
  renderNodeDestructive(request, task, nextChildren, -1);
  task.keyPath = prevKeyPath;
}
export function resolveClassComponentProps(Component: unknown, baseProps: unknown): unknown {
  let newProps = baseProps;
  if ('ref' in baseProps) {
    newProps = {} as unknown;
    for (const propName in baseProps) {
      if (propName !== 'ref') {
        newProps[propName] = baseProps[propName];
      }
    }
  }
  const defaultProps = Component.defaultProps;
  if (defaultProps) {
    if (newProps === baseProps) {
      newProps = assign({}, newProps, baseProps);
    }
    for (const propName in defaultProps) {
      if (newProps[propName] === undefined) {
        newProps[propName] = defaultProps[propName];
      }
    }
  }
  return newProps;
}
function renderClassComponent(request: Request, task: Task, keyPath: KeyNode, Component: unknown, props: unknown): void {
  const resolvedProps = resolveClassComponentProps(Component, props);
  const maskedContext = !disableLegacyContext ? getMaskedContext(Component, task.legacyContext) : undefined;
  const instance = constructClassInstance(Component, resolvedProps, maskedContext);
  mountClassInstance(instance, Component, resolvedProps, maskedContext);
  finishClassComponent(request, task, keyPath, instance, Component, resolvedProps);
}
const didWarnAboutBadClass: {
  [key: string]: boolean;
} = {};
const didWarnAboutContextTypes: {
  [key: string]: boolean;
} = {};
const didWarnAboutContextTypeOnFunctionComponent: {
  [key: string]: boolean;
} = {};
const didWarnAboutGetDerivedStateOnFunctionComponent: {
  [key: string]: boolean;
} = {};
let didWarnAboutReassigningProps = false;
let didWarnAboutGenerators = false;
let didWarnAboutMaps = false;
function renderFunctionComponent(request: Request, task: Task, keyPath: KeyNode, Component: unknown, props: unknown): void {
  let legacyContext;
  if (!disableLegacyContext && !disableLegacyContextForFunctionComponents) {
    legacyContext = getMaskedContext(Component, task.legacyContext);
  }
  const value = renderWithHooks(request, task, keyPath, Component, props, legacyContext);
  if (request.aborted) {
    throw null;
  }
  const hasId = checkDidRenderIdHook();
  const actionStateCount = getActionStateCount();
  const actionStateMatchingIndex = getActionStateMatchingIndex();
  finishFunctionComponent(request, task, keyPath, value, hasId, actionStateCount, actionStateMatchingIndex);
}
function finishFunctionComponent(request: Request, task: Task, keyPath: KeyNode, children: ReactNodeList, hasId: boolean, actionStateCount: number, actionStateMatchingIndex: number) {
  let didEmitActionStateMarkers = false;
  if (actionStateCount !== 0 && request.formState !== null) {
    const segment = task.blockedSegment;
    if (segment === null) {} else {
      didEmitActionStateMarkers = true;
      const target = segment.chunks;
      for (let i = 0; i < actionStateCount; i++) {
        if (i === actionStateMatchingIndex) {
          pushFormStateMarkerIsMatching(target);
        } else {
          pushFormStateMarkerIsNotMatching(target);
        }
      }
    }
  }
  const prevKeyPath = task.keyPath;
  task.keyPath = keyPath;
  if (hasId) {
    const prevTreeContext = task.treeContext;
    const totalChildren = 1;
    const index = 0;
    task.treeContext = pushTreeContext(prevTreeContext, totalChildren, index);
    renderNode(request, task, children, -1);
    task.treeContext = prevTreeContext;
  } else if (didEmitActionStateMarkers) {
    renderNode(request, task, children, -1);
  } else {
    renderNodeDestructive(request, task, children, -1);
  }
  task.keyPath = prevKeyPath;
}
function validateFunctionComponentInDev(Component: unknown): void {}
function renderForwardRef(request: Request, task: Task, keyPath: KeyNode, type: unknown, props: unknown, ref: unknown): void {
  let propsWithoutRef;
  if ('ref' in props) {
    propsWithoutRef = {} as {
      [key: string]: unknown;
    };
    for (const key in props) {
      if (key !== 'ref') {
        propsWithoutRef[key] = props[key];
      }
    }
  } else {
    propsWithoutRef = props;
  }
  const children = renderWithHooks(request, task, keyPath, type.render, propsWithoutRef, ref);
  if (request.aborted) {
    throw null;
  }
  const hasId = checkDidRenderIdHook();
  const actionStateCount = getActionStateCount();
  const actionStateMatchingIndex = getActionStateMatchingIndex();
  finishFunctionComponent(request, task, keyPath, children, hasId, actionStateCount, actionStateMatchingIndex);
}
function renderMemo(request: Request, task: Task, keyPath: KeyNode, type: unknown, props: unknown, ref: unknown): void {
  const innerType = type.type;
  renderElement(request, task, keyPath, innerType, props, ref);
}
function renderContextConsumer(request: Request, task: Task, keyPath: KeyNode, context: ReactContext<unknown>, props: unknown): void {
  const render = props.children;
  const newValue = readContext(context);
  const newChildren = render(newValue);
  if (request.aborted) {
    throw null;
  }
  const prevKeyPath = task.keyPath;
  task.keyPath = keyPath;
  renderNodeDestructive(request, task, newChildren, -1);
  task.keyPath = prevKeyPath;
}
function renderContextProvider(request: Request, task: Task, keyPath: KeyNode, context: ReactContext<unknown>, props: unknown): void {
  const value = props.value;
  const children = props.children;
  let prevSnapshot;
  const prevKeyPath = task.keyPath;
  task.context = pushProvider(context, value);
  task.keyPath = keyPath;
  renderNodeDestructive(request, task, children, -1);
  task.context = popProvider(context);
  task.keyPath = prevKeyPath;
}
function renderLazyComponent(request: Request, task: Task, keyPath: KeyNode, lazyComponent: LazyComponentType<unknown, unknown>, props: unknown, ref: unknown): void {
  let Component;
  {
    const payload = lazyComponent._payload;
    const init = lazyComponent._init;
    Component = init(payload);
  }
  if (request.aborted) {
    throw null;
  }
  renderElement(request, task, keyPath, Component, props, ref);
}
function renderActivity(request: Request, task: Task, keyPath: KeyNode, props: ActivityProps): void {
  const segment = task.blockedSegment;
  if (segment === null) {
    const mode = props.mode;
    if (mode === 'hidden') {} else {
      const prevKeyPath = task.keyPath;
      task.keyPath = keyPath;
      renderNode(request, task, props.children, -1);
      task.keyPath = prevKeyPath;
    }
  } else {
    const mode = props.mode;
    if (mode === 'hidden') {} else {
      pushStartActivityBoundary(segment.chunks, request.renderState);
      segment.lastPushedText = false;
      const prevKeyPath = task.keyPath;
      task.keyPath = keyPath;
      renderNode(request, task, props.children, -1);
      task.keyPath = prevKeyPath;
      pushEndActivityBoundary(segment.chunks, request.renderState);
      segment.lastPushedText = false;
    }
  }
}
function renderViewTransition(request: Request, task: Task, keyPath: KeyNode, props: ViewTransitionProps) {
  const prevContext = task.formatContext;
  const prevKeyPath = task.keyPath;
  const autoName = getViewTransitionName(props, task.treeContext, request.resumableState);
  task.formatContext = getViewTransitionFormatContext(request.resumableState, prevContext, getViewTransitionClassName(props.default, props.update), getViewTransitionClassName(props.default, props.enter), getViewTransitionClassName(props.default, props.exit), getViewTransitionClassName(props.default, props.share), enableViewTransitionParentEnterExit && props.parentEnter !== undefined ? getViewTransitionClassName(props.default, props.parentEnter) : undefined, enableViewTransitionParentEnterExit && props.parentExit !== undefined ? getViewTransitionClassName(props.default, props.parentExit) : undefined, enableViewTransitionParentEnterExit && props.onParentEnter != null, enableViewTransitionParentEnterExit && props.onParentExit != null, props.name, autoName);
  task.keyPath = keyPath;
  if (props.name != null && props.name !== 'auto') {
    renderNodeDestructive(request, task, props.children, -1);
  } else {
    const prevTreeContext = task.treeContext;
    const totalChildren = 1;
    const index = 0;
    task.treeContext = pushTreeContext(prevTreeContext, totalChildren, index);
    renderNode(request, task, props.children, -1);
    task.treeContext = prevTreeContext;
  }
  task.formatContext = prevContext;
  task.keyPath = prevKeyPath;
}
function renderElement(request: Request, task: Task, keyPath: KeyNode, type: unknown, props: unknown, ref: unknown): void {
  if (typeof type === 'function') {
    if (shouldConstruct(type)) {
      renderClassComponent(request, task, keyPath, type, props);
      return;
    } else {
      renderFunctionComponent(request, task, keyPath, type, props);
      return;
    }
  }
  if (typeof type === 'string') {
    renderHostElement(request, task, keyPath, type, props);
    return;
  }
  switch (type) {
    case REACT_LEGACY_HIDDEN_TYPE:
    case REACT_STRICT_MODE_TYPE:
    case REACT_PROFILER_TYPE:
    case REACT_FRAGMENT_TYPE:
      {
        const prevKeyPath = task.keyPath;
        task.keyPath = keyPath;
        renderNodeDestructive(request, task, props.children, -1);
        task.keyPath = prevKeyPath;
        return;
      }
    case REACT_ACTIVITY_TYPE:
      {
        renderActivity(request, task, keyPath, props);
        return;
      }
    case REACT_SUSPENSE_LIST_TYPE:
      {
        renderSuspenseList(request, task, keyPath, props);
        return;
      }
    case REACT_VIEW_TRANSITION_TYPE:
      {
        if (enableViewTransition) {
          renderViewTransition(request, task, keyPath, props);
          return;
        }
      }
    case REACT_SCOPE_TYPE:
      {
        if (enableScopeAPI) {
          const prevKeyPath = task.keyPath;
          task.keyPath = keyPath;
          renderNodeDestructive(request, task, props.children, -1);
          task.keyPath = prevKeyPath;
          return;
        }
        throw new Error('ReactDOMServer does not yet support scope components.');
      }
    case REACT_SUSPENSE_TYPE:
      {
        renderSuspenseBoundary(request, task, keyPath, props);
        return;
      }
  }
  if (typeof type === 'object' && type !== null) {
    switch (type.$$typeof) {
      case REACT_FORWARD_REF_TYPE:
        {
          renderForwardRef(request, task, keyPath, type, props, ref);
          return;
        }
      case REACT_MEMO_TYPE:
        {
          renderMemo(request, task, keyPath, type, props, ref);
          return;
        }
      case REACT_CONTEXT_TYPE:
        {
          const context = type;
          renderContextProvider(request, task, keyPath, context, props);
          return;
        }
      case REACT_CONSUMER_TYPE:
        {
          const context: ReactContext<unknown> = (type as ReactConsumerType<unknown>)._context;
          renderContextConsumer(request, task, keyPath, context, props);
          return;
        }
      case REACT_LAZY_TYPE:
        {
          renderLazyComponent(request, task, keyPath, type, props, ref);
          return;
        }
    }
  }
  let info = '';
  throw new Error('Element type is invalid: expected a string (for built-in ' + 'components) or a class/function (for composite components) ' + `but got: ${type == null ? type : typeof type}.${info}`);
}
function resumeNode(request: Request, task: ReplayTask, segmentId: number, node: ReactNodeList, childIndex: number): void {
  const prevReplay = task.replay;
  const blockedBoundary = task.blockedBoundary;
  const resumedSegment = createPendingSegment(request, 0, null, task.formatContext, false, false);
  resumedSegment.id = segmentId;
  resumedSegment.parentFlushed = true;
  try {
    const renderTask: RenderTask = task as unknown;
    renderTask.replay = null;
    renderTask.blockedSegment = resumedSegment;
    renderNode(request, task, node, childIndex);
    resumedSegment.status = COMPLETED;
    finishedSegment(request, blockedBoundary, resumedSegment);
    if (blockedBoundary === null) {
      request.completedRootSegment = resumedSegment;
    } else {
      queueCompletedSegment(blockedBoundary, resumedSegment);
      if (blockedBoundary.parentFlushed) {
        request.partialBoundaries.push(blockedBoundary);
      }
    }
  } finally {
    task.replay = prevReplay;
    task.blockedSegment = null;
  }
}
function replayElement(request: Request, task: ReplayTask, keyPath: KeyNode, name: null | string, keyOrIndex: number | string, childIndex: number, type: unknown, props: unknown, ref: unknown, replay: ReplaySet): void {
  const replayNodes = replay.nodes;
  for (let i = 0; i < replayNodes.length; i++) {
    const node = replayNodes[i];
    if (keyOrIndex !== node[1]) {
      continue;
    }
    if (node.length === 4) {
      if (name !== null && name !== node[0]) {
        throw new Error('Expected the resume to render <' + (node[0] as unknown) + '> in this slot but instead it rendered <' + name + '>. ' + "The tree doesn't match so React will fallback to client rendering.");
      }
      const childNodes = node[2];
      const childSlots = node[3];
      const currentNode = task.node;
      task.replay = {
        nodes: childNodes,
        slots: childSlots,
        pendingTasks: 1
      };
      try {
        renderElement(request, task, keyPath, type, props, ref);
        if (task.replay.pendingTasks === 1 && task.replay.nodes.length > 0) {
          throw new Error("Couldn't find all resumable slots by key/index during replaying. " + "The tree doesn't match so React will fallback to client rendering.");
        }
        task.replay.pendingTasks--;
      } catch (x) {
        if (typeof x === 'object' && x !== null && (x === SuspenseException || typeof x.then === 'function' || x.message === 'Maximum call stack size exceeded')) {
          if (task.node === currentNode) {
            task.replay = replay;
          } else {
            replayNodes.splice(i, 1);
          }
          throw x;
        }
        task.replay.pendingTasks--;
        const thrownInfo = getThrownInfo(task.componentStack);
        erroredReplay(request, task.blockedBoundary, request.aborted ? request.fatalError : x, thrownInfo, childNodes, childSlots, null);
      }
      task.replay = replay;
    } else {
      if (type !== REACT_SUSPENSE_TYPE) {
        const expectedType = 'Suspense';
        throw new Error('Expected the resume to render <' + expectedType + '> in this slot but instead it rendered <' + (getComponentNameFromType(type) || 'Unknown') + '>. ' + "The tree doesn't match so React will fallback to client rendering.");
      }
      replaySuspenseBoundary(request, task, keyPath, props, node[5], node[2], node[3], node[4] === null ? [] : node[4][2], node[4] === null ? null : node[4][3]);
    }
    replayNodes.splice(i, 1);
    return;
  }
}
function validateIterable(task: Task, iterable: unknown[], childIndex: number, iterator: Iterator<unknown>, iteratorFn: () => Iterator<unknown> | null | undefined): void {}
function validateAsyncIterable(task: Task, iterable: AsyncIterable<unknown>, childIndex: number, iterator: AsyncIterator<unknown>): void {}
function warnOnFunctionType(invalidChild: unknown) {}
function warnOnSymbolType(invalidChild: symbol) {}
function renderNodeDestructive(request: Request, task: Task, node: ReactNodeList, childIndex: number): void {
  if (task.replay !== null && typeof task.replay.slots === 'number') {
    const resumeSegmentID = task.replay.slots;
    resumeNode(request, task, resumeSegmentID, node, childIndex);
    return;
  }
  task.node = node;
  task.childIndex = childIndex;
  const previousComponentStack = task.componentStack;
  const previousDebugTask = null;
  pushComponentStack(task);
  retryNode(request, task);
  task.componentStack = previousComponentStack;
}
function retryNode(request: Request, task: Task): void {
  const node = task.node;
  const childIndex = task.childIndex;
  if (node === null) {
    return;
  }
  if (typeof node === 'object') {
    switch ((node as unknown).$$typeof) {
      case REACT_ELEMENT_TYPE:
        {
          const element: unknown = node;
          const type = element.type;
          const key: ReactKey = element.key;
          const props = element.props;
          const refProp = props.ref;
          const ref = refProp !== undefined ? refProp : null;
          const debugTask: null | ConsoleTask = null;
          const name = getComponentNameFromType(type);
          const keyOrIndex = key == null || key === REACT_OPTIMISTIC_KEY ? childIndex === -1 ? 0 : childIndex : key;
          const keyPath = [task.keyPath, name, keyOrIndex];
          if (task.replay !== null) {
            if (debugTask) {
              debugTask.run(replayElement.bind(null, request, task, keyPath, name, keyOrIndex, childIndex, type, props, ref, task.replay));
            } else {
              replayElement(request, task, keyPath, name, keyOrIndex, childIndex, type, props, ref, task.replay);
            }
          } else {
            if (debugTask) {
              debugTask.run(renderElement.bind(null, request, task, keyPath, type, props, ref));
            } else {
              renderElement(request, task, keyPath, type, props, ref);
            }
          }
          return;
        }
      case REACT_PORTAL_TYPE:
        throw new Error('Portals are not currently supported by the server renderer. ' + 'Render them conditionally so that they only appear on the client render.');
      case REACT_LAZY_TYPE:
        {
          const lazyNode: LazyComponentType<unknown, unknown> = node as unknown;
          let resolvedNode;
          {
            const payload = lazyNode._payload;
            const init = lazyNode._init;
            resolvedNode = init(payload);
          }
          if (request.aborted) {
            throw null;
          }
          renderNodeDestructive(request, task, resolvedNode, childIndex);
          return;
        }
    }
    if (isArray(node)) {
      renderChildrenArray(request, task, node, childIndex);
      return;
    }
    const iteratorFn = getIteratorFn(node);
    if (iteratorFn) {
      const iterator = iteratorFn.call(node);
      if (request.aborted) {
        throw null;
      }
      if (iterator) {
        let step = iterator.next();
        if (request.aborted) {
          throw null;
        }
        if (!step.done) {
          const children = [];
          do {
            children.push(step.value);
            step = iterator.next();
            if (request.aborted) {
              throw null;
            }
          } while (!step.done);
          renderChildrenArray(request, task, children, childIndex);
        }
        return;
      }
    }
    if (enableAsyncIterableChildren && typeof (node as unknown)[ASYNC_ITERATOR] === 'function') {
      const iterator: AsyncIterator<ReactNodeList> = (node as unknown)[ASYNC_ITERATOR]();
      if (request.aborted) {
        throw null;
      }
      if (iterator) {
        const prevThenableState = task.thenableState;
        task.thenableState = null;
        prepareToUseThenableState(prevThenableState);
        const children = [];
        let done = false;
        if (iterator === node) {
          let step = readPreviousThenableFromState();
          while (step !== undefined) {
            if (step.done) {
              done = true;
              break;
            }
            children.push(step.value);
            step = readPreviousThenableFromState();
          }
        }
        if (!done) {
          let step = unwrapThenable(iterator.next());
          if (request.aborted) {
            throw null;
          }
          while (!step.done) {
            children.push(step.value);
            step = unwrapThenable(iterator.next());
            if (request.aborted) {
              throw null;
            }
          }
        }
        renderChildrenArray(request, task, children, childIndex);
        return;
      }
    }
    const maybeUsable: unknown = node;
    if (typeof maybeUsable.then === 'function') {
      task.thenableState = null;
      const thenable: Thenable<ReactNodeList> = maybeUsable as unknown;
      const resolvedNode = unwrapThenable(thenable);
      if (request.aborted) {
        throw null;
      }
      const result = renderNodeDestructive(request, task, resolvedNode, childIndex);
      return result;
    }
    if (maybeUsable.$$typeof === REACT_CONTEXT_TYPE) {
      const context: ReactContext<ReactNodeList> = maybeUsable as unknown;
      return renderNodeDestructive(request, task, readContext(context), childIndex);
    }
    const childString = Object.prototype.toString.call(node);
    throw new Error(`Objects are not valid as a React child (found: ${childString === '[object Object]' ? 'object with keys {' + Object.keys(node).join(', ') + '}' : childString}). ` + 'If you meant to render a collection of children, use an array ' + 'instead.');
  }
  if (typeof node === 'string') {
    const segment = task.blockedSegment;
    if (segment === null) {} else {
      segment.lastPushedText = pushTextInstance(segment.chunks, node, request.renderState, segment.lastPushedText);
    }
    return;
  }
  if (typeof node === 'number' || typeof node === 'bigint') {
    const segment = task.blockedSegment;
    if (segment === null) {} else {
      segment.lastPushedText = pushTextInstance(segment.chunks, '' + node, request.renderState, segment.lastPushedText);
    }
    return;
  }
}
function replayFragment(request: Request, task: ReplayTask, children: Array<unknown>, childIndex: number): void {
  const replay = task.replay;
  const replayNodes = replay.nodes;
  for (let j = 0; j < replayNodes.length; j++) {
    const node = replayNodes[j];
    if (node[1] !== childIndex) {
      continue;
    }
    const childNodes = node[2];
    const childSlots = node[3];
    task.replay = {
      nodes: childNodes,
      slots: childSlots,
      pendingTasks: 1
    };
    try {
      renderChildrenArray(request, task, children, -1);
      if (task.replay.pendingTasks === 1 && task.replay.nodes.length > 0) {
        throw new Error("Couldn't find all resumable slots by key/index during replaying. " + "The tree doesn't match so React will fallback to client rendering.");
      }
      task.replay.pendingTasks--;
    } catch (x) {
      if (typeof x === 'object' && x !== null && (x === SuspenseException || typeof x.then === 'function')) {
        throw x;
      }
      task.replay.pendingTasks--;
      const thrownInfo = getThrownInfo(task.componentStack);
      erroredReplay(request, task.blockedBoundary, request.aborted ? request.fatalError : x, thrownInfo, childNodes, childSlots, null);
    }
    task.replay = replay;
    replayNodes.splice(j, 1);
    break;
  }
}
function warnForMissingKey(request: Request, task: Task, child: unknown): void {}
function renderChildrenArray(request: Request, task: Task, children: Array<unknown>, childIndex: number): void {
  const prevKeyPath = task.keyPath;
  const previousComponentStack = task.componentStack;
  let previousDebugTask = null;
  if (childIndex !== -1) {
    task.keyPath = [task.keyPath, 'Fragment', childIndex];
    if (task.replay !== null) {
      replayFragment(request, task, children, childIndex);
      task.keyPath = prevKeyPath;
      return;
    }
  }
  const prevTreeContext = task.treeContext;
  const totalChildren = children.length;
  if (task.replay !== null) {
    const resumeSlots = task.replay.slots;
    if (resumeSlots !== null && typeof resumeSlots === 'object') {
      for (let i = 0; i < totalChildren; i++) {
        const node = children[i];
        task.treeContext = pushTreeContext(prevTreeContext, totalChildren, i);
        const resumeSegmentID = resumeSlots[i];
        if (typeof resumeSegmentID === 'number') {
          resumeNode(request, task, resumeSegmentID, node, i);
          delete resumeSlots[i];
        } else {
          renderNode(request, task, node, i);
        }
      }
      task.treeContext = prevTreeContext;
      task.keyPath = prevKeyPath;
      return;
    }
  }
  for (let i = 0; i < totalChildren; i++) {
    const node = children[i];
    task.treeContext = pushTreeContext(prevTreeContext, totalChildren, i);
    renderNode(request, task, node, i);
  }
  task.treeContext = prevTreeContext;
  task.keyPath = prevKeyPath;
}
function trackPostponedBoundary(request: Request, trackedPostpones: PostponedHoles, boundary: SuspenseBoundary): ReplaySuspenseBoundary {
  boundary.status = POSTPONED;
  if (boundary.rootSegmentID === -1) {
    boundary.rootSegmentID = request.nextSegmentId++;
  }
  const tracked = boundary.tracked;
  if (tracked === null) {
    throw new Error('It should not be possible to postpone at the root. This is a bug in React.');
  }
  const boundaryKeyPath = tracked.contentKeyPath;
  if (boundaryKeyPath === null) {
    throw new Error('It should not be possible to postpone at the root. This is a bug in React.');
  }
  const fallbackReplayNode = tracked.fallbackNode;
  const children: Array<ReplayNode> = [];
  const boundaryNode: void | ReplayNode = trackedPostpones.workingMap.get(boundaryKeyPath);
  if (boundaryNode === undefined) {
    const suspenseBoundary: ReplaySuspenseBoundary = [boundaryKeyPath[1], boundaryKeyPath[2], children, null, fallbackReplayNode, boundary.rootSegmentID];
    trackedPostpones.workingMap.set(boundaryKeyPath, suspenseBoundary);
    addToReplayParent(suspenseBoundary, boundaryKeyPath[0], trackedPostpones);
    return suspenseBoundary;
  } else {
    const suspenseBoundary: ReplaySuspenseBoundary = boundaryNode as unknown;
    suspenseBoundary[4] = fallbackReplayNode;
    suspenseBoundary[5] = boundary.rootSegmentID;
    return suspenseBoundary;
  }
}
function trackPostpone(request: Request, trackedPostpones: PostponedHoles, task: Task, segment: Segment): void {
  segment.status = POSTPONED;
  const keyPath = task.keyPath;
  const boundary = task.blockedBoundary;
  if (boundary === null) {
    segment.id = request.nextSegmentId++;
    trackedPostpones.rootSlots = segment.id;
    if (request.completedRootSegment !== null) {
      request.completedRootSegment.status = POSTPONED;
    }
    return;
  }
  if (boundary !== null && boundary.status === PENDING) {
    const boundaryNode = trackPostponedBoundary(request, trackedPostpones, boundary);
    if (boundary.tracked !== null && boundary.tracked.contentKeyPath === keyPath && task.childIndex === -1) {
      if (segment.id === -1) {
        if (segment.parentFlushed) {
          segment.id = boundary.rootSegmentID;
        } else {
          segment.id = request.nextSegmentId++;
        }
      }
      boundaryNode[3] = segment.id;
      return;
    }
  }
  if (segment.id === -1) {
    if (segment.parentFlushed && boundary !== null) {
      segment.id = boundary.rootSegmentID;
    } else {
      segment.id = request.nextSegmentId++;
    }
  }
  if (task.childIndex === -1) {
    if (keyPath === null) {
      trackedPostpones.rootSlots = segment.id;
    } else {
      const workingMap = trackedPostpones.workingMap;
      let resumableNode = workingMap.get(keyPath);
      if (resumableNode === undefined) {
        resumableNode = [keyPath[1], keyPath[2], [] as Array<ReplayNode>, segment.id];
        addToReplayParent(resumableNode, keyPath[0], trackedPostpones);
      } else {
        resumableNode[3] = segment.id;
      }
    }
  } else {
    let slots;
    if (keyPath === null) {
      slots = trackedPostpones.rootSlots;
      if (slots === null) {
        slots = trackedPostpones.rootSlots = {} as {
          [index: number]: number;
        };
      } else if (typeof slots === 'number') {
        throw new Error('It should not be possible to postpone both at the root of an element ' + 'as well as a slot below. This is a bug in React.');
      }
    } else {
      const workingMap = trackedPostpones.workingMap;
      let resumableNode = workingMap.get(keyPath);
      if (resumableNode === undefined) {
        slots = {} as {
          [index: number]: number;
        };
        resumableNode = [keyPath[1], keyPath[2], [] as Array<ReplayNode>, slots] as ReplayNode;
        workingMap.set(keyPath, resumableNode);
        addToReplayParent(resumableNode, keyPath[0], trackedPostpones);
      } else {
        slots = resumableNode[3];
        if (slots === null) {
          slots = resumableNode[3] = {} as {
            [index: number]: number;
          };
        } else if (typeof slots === 'number') {
          throw new Error('It should not be possible to postpone both at the root of an element ' + 'as well as a slot below. This is a bug in React.');
        }
      }
    }
    slots[task.childIndex] = segment.id;
  }
}
function untrackBoundary(request: Request, boundary: SuspenseBoundary) {
  const trackedPostpones = request.trackedPostpones;
  if (trackedPostpones === null) {
    return;
  }
  const tracked = boundary.tracked;
  if (tracked === null) {
    return;
  }
  const boundaryKeyPath = tracked.contentKeyPath;
  if (boundaryKeyPath === null) {
    return;
  }
  const boundaryNode: void | ReplayNode = trackedPostpones.workingMap.get(boundaryKeyPath);
  if (boundaryNode === undefined) {
    return;
  }
  boundaryNode.length = 4;
  boundaryNode[2] = [];
  boundaryNode[3] = null;
}
function spawnNewSuspendedReplayTask(request: Request, task: ReplayTask, thenableState: ThenableState | null): ReplayTask {
  return createReplayTask(request, thenableState, task.replay, task.node, task.childIndex, task.blockedBoundary, task.hoistableState, task.abortSet, task.keyPath, task.formatContext, task.context, task.treeContext, task.row, task.componentStack, !disableLegacyContext ? task.legacyContext : emptyContextObject, null);
}
function spawnNewSuspendedRenderTask(request: Request, task: RenderTask, thenableState: ThenableState | null): RenderTask {
  const segment = task.blockedSegment;
  const insertionIndex = segment.chunks.length;
  const newSegment = createPendingSegment(request, insertionIndex, null, task.formatContext, segment.lastPushedText, true);
  segment.children.push(newSegment);
  segment.lastPushedText = false;
  return createRenderTask(request, thenableState, task.node, task.childIndex, task.blockedBoundary, newSegment, task.blockedPreamble, task.hoistableState, task.abortSet, task.keyPath, task.formatContext, task.context, task.treeContext, task.row, task.componentStack, !disableLegacyContext ? task.legacyContext : emptyContextObject, null);
}
function postponeNewSuspendedRenderTask(request: Request, task: RenderTask, thenableState: ThenableState | null): void {
  const postponedTask = spawnNewSuspendedRenderTask(request, task, thenableState);
  {
    abortTask(postponedTask, request);
  }
  postponedTask.abortSet.delete(postponedTask);
  {
    finishAbortedTask(postponedTask, request, request.fatalError);
  }
}
function renderNode(request: Request, task: Task, node: ReactNodeList, childIndex: number): void {
  const previousFormatContext = task.formatContext;
  const previousLegacyContext = !disableLegacyContext ? task.legacyContext : emptyContextObject;
  const previousContext = task.context;
  const previousKeyPath = task.keyPath;
  const previousTreeContext = task.treeContext;
  const previousComponentStack = task.componentStack;
  const previousDebugTask = null;
  let x;
  const segment = task.blockedSegment;
  if (segment === null) {
    task = task as unknown as ReplayTask;
    const previousReplaySet: ReplaySet = task.replay;
    try {
      return renderNodeDestructive(request, task, node, childIndex);
    } catch (thrownValue) {
      resetHooksState();
      x = thrownValue === SuspenseException ? getSuspendedThenable() : thrownValue;
      if (request.aborted) {} else if (typeof x === 'object' && x !== null) {
        if (typeof x.then === 'function') {
          const wakeable: Wakeable = x as unknown;
          const thenableState = thrownValue === SuspenseException ? getThenableStateAfterSuspending() : null;
          const newTask = spawnNewSuspendedReplayTask(request, task, thenableState);
          const ping = newTask.ping;
          wakeable.then(ping.resolve, ping.reject);
          task.formatContext = previousFormatContext;
          if (!disableLegacyContext) {
            task.legacyContext = previousLegacyContext;
          }
          task.context = previousContext;
          task.keyPath = previousKeyPath;
          task.treeContext = previousTreeContext;
          task.componentStack = previousComponentStack;
          task.replay = previousReplaySet;
          switchContext(previousContext);
          return;
        }
        if (x.message === 'Maximum call stack size exceeded') {
          const thenableState = thrownValue === SuspenseException ? getThenableStateAfterSuspending() : null;
          const newTask = spawnNewSuspendedReplayTask(request, task, thenableState);
          request.pingedTasks.push(newTask);
          task.formatContext = previousFormatContext;
          if (!disableLegacyContext) {
            task.legacyContext = previousLegacyContext;
          }
          task.context = previousContext;
          task.keyPath = previousKeyPath;
          task.treeContext = previousTreeContext;
          task.componentStack = previousComponentStack;
          task.replay = previousReplaySet;
          switchContext(previousContext);
          return;
        }
      }
    }
  } else {
    const childrenLength = segment.children.length;
    const chunkLength = segment.chunks.length;
    try {
      return renderNodeDestructive(request, task, node, childIndex);
    } catch (thrownValue) {
      resetHooksState();
      segment.children.length = childrenLength;
      segment.chunks.length = chunkLength;
      x = thrownValue === SuspenseException ? getSuspendedThenable() : thrownValue;
      if (request.aborted) {
        if (request.trackedPostpones !== null && task.blockedBoundary !== null) {
          const thenableState = thrownValue === SuspenseException ? getThenableStateAfterSuspending() : null;
          postponeNewSuspendedRenderTask(request, task, thenableState);
          task.formatContext = previousFormatContext;
          if (!disableLegacyContext) {
            task.legacyContext = previousLegacyContext;
          }
          task.context = previousContext;
          task.keyPath = previousKeyPath;
          task.treeContext = previousTreeContext;
          task.componentStack = previousComponentStack;
          switchContext(previousContext);
          return;
        }
      } else if (typeof x === 'object' && x !== null) {
        if (typeof x.then === 'function') {
          const wakeable: Wakeable = x as unknown;
          const thenableState = thrownValue === SuspenseException ? getThenableStateAfterSuspending() : null;
          const newTask = spawnNewSuspendedRenderTask(request, task, thenableState);
          const ping = newTask.ping;
          wakeable.then(ping.resolve, ping.reject);
          task.formatContext = previousFormatContext;
          if (!disableLegacyContext) {
            task.legacyContext = previousLegacyContext;
          }
          task.context = previousContext;
          task.keyPath = previousKeyPath;
          task.treeContext = previousTreeContext;
          task.componentStack = previousComponentStack;
          switchContext(previousContext);
          return;
        }
        if (x.message === 'Maximum call stack size exceeded') {
          const thenableState = thrownValue === SuspenseException ? getThenableStateAfterSuspending() : null;
          const newTask = spawnNewSuspendedRenderTask(request, task, thenableState);
          request.pingedTasks.push(newTask);
          task.formatContext = previousFormatContext;
          if (!disableLegacyContext) {
            task.legacyContext = previousLegacyContext;
          }
          task.context = previousContext;
          task.keyPath = previousKeyPath;
          task.treeContext = previousTreeContext;
          task.componentStack = previousComponentStack;
          switchContext(previousContext);
          return;
        }
      }
    }
  }
  task.formatContext = previousFormatContext;
  if (!disableLegacyContext) {
    task.legacyContext = previousLegacyContext;
  }
  task.context = previousContext;
  task.keyPath = previousKeyPath;
  task.treeContext = previousTreeContext;
  switchContext(previousContext);
  throw x;
}
function erroredReplay(request: Request, boundary: Root | SuspenseBoundary, error: unknown, errorInfo: ThrownInfo, replayNodes: ReplayNode[], resumeSlots: ResumeSlots, debugTask: null | ConsoleTask): void {
  const errorDigest = logRecoverableError(request, error, errorInfo, debugTask);
  abortRemainingReplayNodes(request, boundary, replayNodes, resumeSlots, error, errorDigest, errorInfo, false);
}
function erroredTask(request: Request, boundary: Root | SuspenseBoundary, row: null | SuspenseListRow, error: unknown, errorInfo: ThrownInfo, debugTask: null | ConsoleTask) {
  if (row !== null) {
    if (--row.pendingTasks === 0) {
      finishSuspenseListRow(request, row);
    }
  }
  request.allPendingTasks--;
  if (boundary === null) {
    if (isRecoverableError(error)) {
      const fatalRecoverableError = cloneRecoverableErrorAsFatal(error as unknown);
      logRecoverableError(request, fatalRecoverableError, errorInfo, debugTask);
      fatalError(request, fatalRecoverableError, errorInfo, debugTask);
    } else {
      logRecoverableError(request, error, errorInfo, debugTask);
      fatalError(request, error, errorInfo, debugTask);
    }
    return;
  } else {
    const errorDigest = logRecoverableError(request, error, errorInfo, debugTask);
    boundary.pendingTasks--;
    if (boundary.status !== CLIENT_RENDERED) {
      boundary.status = CLIENT_RENDERED;
      encodeErrorForBoundary(boundary, errorDigest, error, errorInfo, false);
      untrackBoundary(request, boundary);
      const boundaryRow = boundary.row;
      if (boundaryRow !== null) {
        request.allPendingTasks++;
        if (--boundaryRow.pendingTasks === 0) {
          finishSuspenseListRow(request, boundaryRow);
        }
        request.allPendingTasks--;
      }
      if (boundary.parentFlushed) {
        request.clientRenderedBoundaries.push(boundary);
      }
      if (request.pendingRootTasks === 0 && request.trackedPostpones === null && boundary.preamble !== null) {
        preparePreamble(request);
      }
    }
  }
  if (request.allPendingTasks === 0) {
    completeAll(request);
  }
}
function abortTaskSoft(task: Task): void {
  const request: Request = this;
  const boundary = task.blockedBoundary;
  const segment = task.blockedSegment;
  if (segment !== null) {
    segment.status = ABORTED;
    finishedTask(request, boundary, task.row, segment);
  }
}
function abortRemainingSuspenseBoundary(request: Request, rootSegmentID: number, error: unknown, errorDigest: string | null | undefined, errorInfo: ThrownInfo, wasAborted: boolean): void {
  const resumedBoundary = createSuspenseBoundary(request, null, new Set(), null, false);
  resumedBoundary.parentFlushed = true;
  resumedBoundary.rootSegmentID = rootSegmentID;
  resumedBoundary.status = CLIENT_RENDERED;
  encodeErrorForBoundary(resumedBoundary, errorDigest, error, errorInfo, wasAborted);
  if (resumedBoundary.parentFlushed) {
    request.clientRenderedBoundaries.push(resumedBoundary);
  }
}
function abortRemainingReplayNodes(request: Request, boundary: Root | SuspenseBoundary, nodes: Array<ReplayNode>, slots: ResumeSlots, error: unknown, errorDigest: string | null | undefined, errorInfo: ThrownInfo, aborted: boolean): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.length === 4) {
      abortRemainingReplayNodes(request, boundary, node[2], node[3], error, errorDigest, errorInfo, aborted);
    } else {
      const boundaryNode: ReplaySuspenseBoundary = node;
      const rootSegmentID = boundaryNode[5];
      abortRemainingSuspenseBoundary(request, rootSegmentID, error, errorDigest, errorInfo, aborted);
    }
  }
  nodes.length = 0;
  if (slots !== null) {
    if (boundary === null) {
      throw new Error('We should not have any resumable nodes in the shell. ' + 'This is a bug in React.');
    } else if (boundary.status !== CLIENT_RENDERED) {
      boundary.status = CLIENT_RENDERED;
      encodeErrorForBoundary(boundary, errorDigest, error, errorInfo, aborted);
      if (boundary.parentFlushed) {
        request.clientRenderedBoundaries.push(boundary);
      }
    }
    if (typeof slots === 'object') {
      for (const index in slots) {
        delete slots[index as unknown];
      }
    }
  }
}
function abortTask(task: Task, request: Request): void {
  if (task === request.currentTask) {
    return;
  }
  const boundary = task.blockedBoundary;
  const segment = task.blockedSegment;
  if (segment !== null) {
    segment.status = ABORTED;
  }
  if (boundary !== null) {
    boundary.fallbackAbortableTasks.forEach(fallbackTask => abortTask(fallbackTask, request));
  }
}
function finishAbortedTask(task: Task, request: Request, error: unknown): void {
  if (task === request.currentTask) {
    return;
  }
  const boundary = task.blockedBoundary;
  const segment = task.blockedSegment;
  if (segment !== null) {
    if (segment.status !== ABORTED) {
      return;
    }
  }
  const errorInfo = getThrownInfo(task.componentStack);
  const isRecoverableReason = isRecoverableError(error);
  if (boundary === null) {
    const replay: null | ReplaySet = task.replay;
    if (replay === null) {
      if (!isRecoverableReason && request.trackedPostpones !== null && segment !== null) {
        const trackedPostpones = request.trackedPostpones;
        logRecoverableError(request, error, errorInfo, task.debugTask);
        trackPostpone(request, trackedPostpones, task, segment);
        finishedTask(request, null, task.row, segment);
      } else if (isRecoverableReason) {
        const fatalRecoverableError = cloneRecoverableErrorAsFatal(error as unknown);
        logRecoverableError(request, fatalRecoverableError, errorInfo, task.debugTask);
        if (request.status !== CLOSING && request.status !== CLOSED) {
          fatalError(request, fatalRecoverableError, errorInfo, task.debugTask);
        }
      } else {
        logRecoverableError(request, error, errorInfo, task.debugTask);
        if (request.status !== CLOSING && request.status !== CLOSED) {
          fatalError(request, error, errorInfo, task.debugTask);
        }
      }
      return;
    }
    if (request.status !== CLOSING && request.status !== CLOSED) {
      replay.pendingTasks--;
      if (replay.pendingTasks === 0 && replay.nodes.length > 0) {
        const errorDigest = logRecoverableError(request, error, errorInfo, null);
        abortRemainingReplayNodes(request, null, replay.nodes, replay.slots, error, errorDigest, errorInfo, true);
      }
      request.pendingRootTasks--;
      if (request.pendingRootTasks === 0) {
        completeShell(request);
      }
    }
  } else {
    const trackedPostpones = request.trackedPostpones;
    if (boundary.status !== CLIENT_RENDERED) {
      if (!isRecoverableReason && trackedPostpones !== null && segment !== null) {
        logRecoverableError(request, error, errorInfo, task.debugTask);
        trackPostpone(request, trackedPostpones, task, segment);
        boundary.fallbackAbortableTasks.forEach(fallbackTask => finishAbortedTask(fallbackTask, request, error));
        boundary.fallbackAbortableTasks.clear();
        return finishedTask(request, boundary, task.row, segment);
      }
      boundary.status = CLIENT_RENDERED;
      const errorDigest = logRecoverableError(request, error, errorInfo, task.debugTask);
      encodeErrorForBoundary(boundary, errorDigest, error, errorInfo, true);
      untrackBoundary(request, boundary);
      if (boundary.parentFlushed) {
        request.clientRenderedBoundaries.push(boundary);
      }
    }
    boundary.pendingTasks--;
    const boundaryRow = boundary.row;
    if (boundaryRow !== null) {
      if (--boundaryRow.pendingTasks === 0) {
        finishSuspenseListRow(request, boundaryRow);
      }
    }
    boundary.fallbackAbortableTasks.forEach(fallbackTask => finishAbortedTask(fallbackTask, request, error));
    boundary.fallbackAbortableTasks.clear();
  }
  const row = task.row;
  if (row !== null) {
    if (--row.pendingTasks === 0) {
      finishSuspenseListRow(request, row);
    }
  }
  request.allPendingTasks--;
  if (request.allPendingTasks === 0) {
    completeAll(request);
  }
}
function finishAbortedTaskDEV(task: Task, request: Request, error: unknown): void {
  {
    throw new Error('finishAbortedTaskDEV should never be called in production mode. This is a bug in React.');
  }
}
function abortTaskDEV(task: Task, request: Request): void {
  {
    throw new Error('abortTaskDEV should never be called in production mode. This is a bug in React.');
  }
}
function abortUnwoundTask(task: Task, request: Request): void {
  {
    abortTask(task, request);
  }
  task.abortSet.delete(task);
  {
    finishAbortedTask(task, request, request.fatalError);
  }
}
function safelyEmitEarlyPreloads(request: Request, shellComplete: boolean): void {
  try {
    emitEarlyPreloads(request.renderState, request.resumableState, shellComplete);
  } catch (error) {
    const errorInfo: ThrownInfo = {};
    logRecoverableError(request, error, errorInfo, null);
  }
}
function completeShell(request: Request) {
  if (request.trackedPostpones === null) {
    const shellComplete = true;
    safelyEmitEarlyPreloads(request, shellComplete);
  }
  if (request.trackedPostpones === null) {
    preparePreamble(request);
  }
  const onShellReady = request.onShellReady;
  onShellReady();
}
function completeAll(request: Request) {
  const shellComplete = request.trackedPostpones === null ? true : request.completedRootSegment === null || request.completedRootSegment.status !== POSTPONED;
  safelyEmitEarlyPreloads(request, shellComplete);
  preparePreamble(request);
  const onAllReady = request.onAllReady;
  onAllReady();
}
function queueCompletedSegment(boundary: SuspenseBoundary, segment: Segment): void {
  if (segment.chunks.length === 0 && segment.children.length === 1 && segment.children[0].boundary === null && segment.children[0].id === -1) {
    const childSegment = segment.children[0];
    childSegment.id = segment.id;
    childSegment.parentFlushed = true;
    if (childSegment.status === COMPLETED || childSegment.status === ABORTED || childSegment.status === ERRORED) {
      queueCompletedSegment(boundary, childSegment);
    }
  } else {
    const completedSegments = boundary.completedSegments;
    completedSegments.push(segment);
  }
}
function finishedSegment(request: Request, boundary: Root | SuspenseBoundary, segment: Segment) {
  if (byteLengthOfChunk !== null) {
    const chunks = segment.chunks;
    let segmentByteSize = 0;
    for (let i = 0; i < chunks.length; i++) {
      segmentByteSize += byteLengthOfChunk(chunks[i]);
    }
    if (boundary === null) {
      request.byteSize += segmentByteSize;
    } else {
      boundary.byteSize += segmentByteSize;
    }
  }
}
function finishedTask(request: Request, boundary: Root | SuspenseBoundary, row: null | SuspenseListRow, segment: null | Segment) {
  if (row !== null) {
    if (--row.pendingTasks === 0) {
      finishSuspenseListRow(request, row);
    } else if (row.together) {
      tryToResolveTogetherRow(request, row);
    }
  }
  request.allPendingTasks--;
  if (boundary === null) {
    if (segment !== null && segment.parentFlushed) {
      if (request.completedRootSegment !== null) {
        throw new Error('There can only be one root segment. This is a bug in React.');
      }
      request.completedRootSegment = segment;
    }
    request.pendingRootTasks--;
    if (request.pendingRootTasks === 0) {
      completeShell(request);
    }
  } else {
    boundary.pendingTasks--;
    if (boundary.status === CLIENT_RENDERED) {} else if (boundary.pendingTasks === 0) {
      if (boundary.status === PENDING) {
        boundary.status = COMPLETED;
      }
      if (segment !== null && segment.parentFlushed) {
        if (segment.status === COMPLETED || segment.status === ABORTED) {
          queueCompletedSegment(boundary, segment);
        }
      }
      if (boundary.parentFlushed) {
        if (boundary.status === POSTPONED) {
          request.partialBoundaries.push(boundary);
        } else {
          request.completedBoundaries.push(boundary);
        }
      }
      if (boundary.status === COMPLETED) {
        const boundaryRow = boundary.row;
        if (boundaryRow !== null) {
          hoistHoistables(boundaryRow.hoistables, boundary.contentState);
        }
        if (!isEligibleForOutlining(request, boundary)) {
          request.allPendingTasks++;
          boundary.fallbackAbortableTasks.forEach(abortTaskSoft, request);
          boundary.fallbackAbortableTasks.clear();
          if (boundaryRow !== null) {
            if (--boundaryRow.pendingTasks === 0) {
              finishSuspenseListRow(request, boundaryRow);
            }
          }
          request.allPendingTasks--;
        }
        if (request.pendingRootTasks === 0 && request.trackedPostpones === null && boundary.preamble !== null) {
          preparePreamble(request);
        }
      } else if (boundary.status === POSTPONED) {
        const boundaryRow = boundary.row;
        if (boundaryRow !== null) {
          if (request.trackedPostpones !== null) {
            trackPostponedSuspenseListRow(request, request.trackedPostpones, boundaryRow.next);
          }
          request.allPendingTasks++;
          if (--boundaryRow.pendingTasks === 0) {
            finishSuspenseListRow(request, boundaryRow);
          }
          request.allPendingTasks--;
        }
      }
    } else {
      if (segment !== null && segment.parentFlushed) {
        if (segment.status === COMPLETED || segment.status === ABORTED) {
          queueCompletedSegment(boundary, segment);
          const completedSegments = boundary.completedSegments;
          if (completedSegments.length === 1) {
            if (boundary.parentFlushed) {
              request.partialBoundaries.push(boundary);
            }
          }
        }
      }
      const boundaryRow = boundary.row;
      if (boundaryRow !== null && boundaryRow.together) {
        tryToResolveTogetherRow(request, boundaryRow);
      }
    }
  }
  if (request.allPendingTasks === 0) {
    completeAll(request);
  }
}
function retryTask(request: Request, task: Task): void {
  const segment = task.blockedSegment;
  if (segment === null) {
    retryReplayTask(request, task);
  } else {
    retryRenderTask(request, task, segment);
  }
}
function retryRenderTask(request: Request, task: RenderTask, segment: Segment): void {
  if (segment.status !== PENDING) {
    return;
  }
  const prevTask = request.currentTask;
  request.currentTask = task;
  switchContext(task.context);
  let prevTaskInDEV = null;
  const childrenLength = segment.children.length;
  const chunkLength = segment.chunks.length;
  const startNode = task.node;
  try {
    retryNode(request, task);
    pushSegmentFinale(segment.chunks, request.renderState, segment.lastPushedText, segment.textEmbedded);
    task.abortSet.delete(task);
    segment.status = COMPLETED;
    finishedSegment(request, task.blockedBoundary, segment);
    finishedTask(request, task.blockedBoundary, task.row, segment);
  } catch (thrownValue: unknown) {
    resetHooksState();
    segment.children.length = childrenLength;
    segment.chunks.length = chunkLength;
    const x = thrownValue === SuspenseException ? getSuspendedThenable() : thrownValue;
    if (request.aborted) {
      if (thrownValue === SuspenseException) {
        task.thenableState = getThenableStateAfterSuspending();
      }
      request.currentTask = prevTask;
      abortUnwoundTask(task, request);
      return;
    }
    if (typeof x === 'object' && x !== null) {
      if (typeof x.then === 'function') {
        segment.status = PENDING;
        task.thenableState = thrownValue === SuspenseException ? getThenableStateAfterSuspending() : null;
        const ping = task.ping;
        (x as unknown).then(ping.resolve, ping.reject);
        return;
      }
      if (x.message === 'Maximum call stack size exceeded' && task.node !== startNode) {
        segment.status = PENDING;
        task.thenableState = null;
        request.pingedTasks.push(task);
        return;
      }
    }
    const errorInfo = getThrownInfo(task.componentStack);
    task.abortSet.delete(task);
    segment.status = ERRORED;
    erroredTask(request, task.blockedBoundary, task.row, x, errorInfo, null);
    return;
  } finally {
    request.currentTask = prevTask;
  }
}
function retryReplayTask(request: Request, task: ReplayTask): void {
  if (task.replay.pendingTasks === 0) {
    return;
  }
  const prevTask = request.currentTask;
  request.currentTask = task;
  switchContext(task.context);
  let prevTaskInDEV = null;
  const startNode = task.node;
  try {
    if (typeof task.replay.slots === 'number') {
      const resumeSegmentID = task.replay.slots;
      resumeNode(request, task, resumeSegmentID, task.node, task.childIndex);
    } else {
      retryNode(request, task);
    }
    if (task.replay.pendingTasks === 1 && task.replay.nodes.length > 0) {
      throw new Error("Couldn't find all resumable slots by key/index during replaying. " + "The tree doesn't match so React will fallback to client rendering.");
    }
    task.replay.pendingTasks--;
    task.abortSet.delete(task);
    finishedTask(request, task.blockedBoundary, task.row, null);
  } catch (thrownValue) {
    resetHooksState();
    const x = thrownValue === SuspenseException ? getSuspendedThenable() : thrownValue;
    if (request.aborted) {
      if (thrownValue === SuspenseException) {
        task.thenableState = getThenableStateAfterSuspending();
      }
      request.currentTask = prevTask;
      abortUnwoundTask(task, request);
      return;
    }
    if (typeof x === 'object' && x !== null) {
      if (typeof x.then === 'function') {
        const ping = task.ping;
        x.then(ping.resolve, ping.reject);
        task.thenableState = thrownValue === SuspenseException ? getThenableStateAfterSuspending() : null;
        return;
      }
      if (x.message === 'Maximum call stack size exceeded' && task.node !== startNode) {
        task.thenableState = null;
        request.pingedTasks.push(task);
        return;
      }
    }
    task.replay.pendingTasks--;
    task.abortSet.delete(task);
    const errorInfo = getThrownInfo(task.componentStack);
    erroredReplay(request, task.blockedBoundary, request.aborted ? request.fatalError : x, errorInfo, task.replay.nodes, task.replay.slots, null);
    request.pendingRootTasks--;
    if (request.pendingRootTasks === 0) {
      completeShell(request);
    }
    request.allPendingTasks--;
    if (request.allPendingTasks === 0) {
      completeAll(request);
    }
    return;
  } finally {
    request.currentTask = prevTask;
  }
}
export function performWork(request: Request): void {
  if (request.aborted || request.status > OPEN) {
    return;
  }
  const prevContext = getActiveContext();
  const prevDispatcher = ReactSharedInternals.H;
  ReactSharedInternals.H = HooksDispatcher;
  const prevAsyncDispatcher = ReactSharedInternals.A;
  ReactSharedInternals.A = DefaultAsyncDispatcher;
  const prevRequest = currentRequest;
  currentRequest = request;
  let prevGetCurrentStackImpl = null;
  const prevResumableState = currentResumableState;
  setCurrentResumableState(request.resumableState);
  try {
    const pingedTasks = request.pingedTasks;
    let i;
    for (i = 0; i < pingedTasks.length; i++) {
      const task = pingedTasks[i];
      retryTask(request, task);
    }
    pingedTasks.splice(0, i);
    if (request.destination !== null) {
      flushCompletedQueues(request, request.destination);
    }
  } catch (error) {
    const errorInfo: ThrownInfo = {};
    logRecoverableError(request, error, errorInfo, null);
    fatalError(request, error, errorInfo, null);
  } finally {
    setCurrentResumableState(prevResumableState);
    ReactSharedInternals.H = prevDispatcher;
    ReactSharedInternals.A = prevAsyncDispatcher;
    if (prevDispatcher === HooksDispatcher) {
      switchContext(prevContext);
    }
    currentRequest = prevRequest;
  }
}
function preparePreambleFromSubtree(request: Request, segment: Segment, collectedPreambleSegments: Array<Array<Segment>>): boolean {
  if (segment.preambleChildren.length) {
    collectedPreambleSegments.push(segment.preambleChildren);
  }
  let pendingPreambles = false;
  for (let i = 0; i < segment.children.length; i++) {
    const nextSegment = segment.children[i];
    pendingPreambles = preparePreambleFromSegment(request, nextSegment, collectedPreambleSegments) || pendingPreambles;
  }
  return pendingPreambles;
}
function preparePreambleFromSegment(request: Request, segment: Segment, collectedPreambleSegments: Array<Array<Segment>>): boolean {
  const boundary = segment.boundary;
  if (boundary === null) {
    return preparePreambleFromSubtree(request, segment, collectedPreambleSegments);
  }
  const preamble = boundary.preamble;
  if (preamble === null) {
    return false;
  }
  const status = boundary.status;
  switch (status) {
    case COMPLETED:
      {
        hoistPreambleState(request.renderState, preamble.content);
        request.byteSize += boundary.byteSize;
        const boundaryRootSegment = boundary.completedSegments[0];
        if (!boundaryRootSegment) {
          throw new Error('A previously unvisited boundary must have exactly one root segment. This is a bug in React.');
        }
        return preparePreambleFromSubtree(request, boundaryRootSegment, collectedPreambleSegments);
      }
    case POSTPONED:
      {
        if (request.trackedPostpones !== null) {
          return true;
        }
      }
    case CLIENT_RENDERED:
      {
        if (segment.status === COMPLETED) {
          hoistPreambleState(request.renderState, preamble.fallback);
          return preparePreambleFromSubtree(request, segment, collectedPreambleSegments);
        }
      }
    default:
      return true;
  }
}
function preparePreamble(request: Request) {
  if (request.completedRootSegment && request.completedPreambleSegments === null) {
    const collectedPreambleSegments: Array<Array<Segment>> = [];
    const originalRequestByteSize = request.byteSize;
    const hasPendingPreambles = preparePreambleFromSegment(request, request.completedRootSegment, collectedPreambleSegments);
    if (isPreambleReady(request.renderState, hasPendingPreambles)) {
      request.completedPreambleSegments = collectedPreambleSegments;
    } else {
      request.byteSize = originalRequestByteSize;
    }
  }
}
function flushPreamble(request: Request, destination: Destination, rootSegment: Segment, preambleSegments: Array<Array<Segment>>, skipBlockingShell: boolean) {
  writePreambleStart(destination, request.resumableState, request.renderState, skipBlockingShell);
  for (let i = 0; i < preambleSegments.length; i++) {
    const segments = preambleSegments[i];
    for (let j = 0; j < segments.length; j++) {
      flushSegment(request, destination, segments[j], null);
    }
  }
  writePreambleEnd(destination, request.renderState);
}
function flushSubtree(request: Request, destination: Destination, segment: Segment, hoistableState: null | HoistableState): boolean {
  segment.parentFlushed = true;
  switch (segment.status) {
    case PENDING:
      {
        segment.id = request.nextSegmentId++;
      }
    case POSTPONED:
      {
        const segmentID = segment.id;
        segment.lastPushedText = false;
        segment.textEmbedded = false;
        return writePlaceholder(destination, request.renderState, segmentID);
      }
    case COMPLETED:
      {
        segment.status = FLUSHED;
        let r = true;
        const chunks = segment.chunks;
        let chunkIdx = 0;
        const children = segment.children;
        for (let childIdx = 0; childIdx < children.length; childIdx++) {
          const nextChild = children[childIdx];
          for (; chunkIdx < nextChild.index; chunkIdx++) {
            writeChunk(destination, chunks[chunkIdx]);
          }
          r = flushSegment(request, destination, nextChild, hoistableState);
        }
        for (; chunkIdx < chunks.length - 1; chunkIdx++) {
          writeChunk(destination, chunks[chunkIdx]);
        }
        if (chunkIdx < chunks.length) {
          r = writeChunkAndReturn(destination, chunks[chunkIdx]);
        }
        return r;
      }
    case ABORTED:
      {
        return true;
      }
    default:
      {
        throw new Error('Aborted, errored or already flushed boundaries should not be flushed again. This is a bug in React.');
      }
  }
}
let flushedByteSize = 0;
function flushSegment(request: Request, destination: Destination, segment: Segment, hoistableState: null | HoistableState): boolean {
  const boundary = segment.boundary;
  if (boundary === null) {
    return flushSubtree(request, destination, segment, hoistableState);
  }
  segment.boundary = null;
  boundary.parentFlushed = true;
  if (boundary.status === CLIENT_RENDERED) {
    const row = boundary.row;
    if (row !== null) {
      if (--row.pendingTasks === 0) {
        finishSuspenseListRow(request, row);
      }
    }
    {
      writeStartClientRenderedSuspenseBoundary(destination, request.renderState, boundary.errorDigest, null, null, null);
    }
    flushSubtree(request, destination, segment, hoistableState);
    return writeEndClientRenderedSuspenseBoundary(destination, request.renderState);
  } else if (boundary.status !== COMPLETED) {
    if (boundary.status === PENDING) {
      boundary.rootSegmentID = request.nextSegmentId++;
    }
    if (boundary.completedSegments.length > 0) {
      request.partialBoundaries.push(boundary);
    }
    const id = boundary.rootSegmentID;
    writeStartPendingSuspenseBoundary(destination, request.renderState, id);
    if (hoistableState) {
      hoistHoistables(hoistableState, boundary.fallbackState);
    }
    flushSubtree(request, destination, segment, hoistableState);
    return writeEndPendingSuspenseBoundary(destination, request.renderState);
  } else if (!flushingPartialBoundaries && isEligibleForOutlining(request, boundary) && (flushedByteSize + boundary.byteSize > request.progressiveChunkSize || hasSuspenseyContent(boundary.contentState, flushingShell) || boundary.defer)) {
    boundary.rootSegmentID = request.nextSegmentId++;
    request.completedBoundaries.push(boundary);
    writeStartPendingSuspenseBoundary(destination, request.renderState, boundary.rootSegmentID);
    flushSubtree(request, destination, segment, hoistableState);
    return writeEndPendingSuspenseBoundary(destination, request.renderState);
  } else {
    flushedByteSize += boundary.byteSize;
    if (hoistableState) {
      hoistHoistables(hoistableState, boundary.contentState);
    }
    const row = boundary.row;
    if (row !== null && isEligibleForOutlining(request, boundary)) {
      if (--row.pendingTasks === 0) {
        finishSuspenseListRow(request, row);
      }
    }
    writeStartCompletedSuspenseBoundary(destination, request.renderState);
    const completedSegments = boundary.completedSegments;
    if (completedSegments.length !== 1) {
      throw new Error('A previously unvisited boundary must have exactly one root segment. This is a bug in React.');
    }
    const contentSegment = completedSegments[0];
    flushSegment(request, destination, contentSegment, hoistableState);
    return writeEndCompletedSuspenseBoundary(destination, request.renderState);
  }
}
function flushClientRenderedBoundary(request: Request, destination: Destination, boundary: SuspenseBoundary): boolean {
  {
    return writeClientRenderBoundaryInstruction(destination, request.resumableState, request.renderState, boundary.rootSegmentID, boundary.errorDigest, null, null, null);
  }
}
function flushSegmentContainer(request: Request, destination: Destination, segment: Segment, hoistableState: HoistableState): boolean {
  writeStartSegment(destination, request.renderState, segment.parentFormatContext, segment.id);
  flushSegment(request, destination, segment, hoistableState);
  return writeEndSegment(destination, segment.parentFormatContext);
}
function flushCompletedBoundary(request: Request, destination: Destination, boundary: SuspenseBoundary): boolean {
  flushedByteSize = boundary.byteSize;
  const completedSegments = boundary.completedSegments;
  let i = 0;
  for (; i < completedSegments.length; i++) {
    const segment = completedSegments[i];
    flushPartiallyCompletedSegment(request, destination, boundary, segment);
  }
  completedSegments.length = 0;
  const row = boundary.row;
  if (row !== null && isEligibleForOutlining(request, boundary)) {
    if (--row.pendingTasks === 0) {
      finishSuspenseListRow(request, row);
    }
  }
  writeHoistablesForBoundary(destination, boundary.contentState, request.renderState);
  return writeCompletedBoundaryInstruction(destination, request.resumableState, request.renderState, boundary.rootSegmentID, boundary.contentState, enableSuspenseThrottleConfig ? boundary.throttle : null);
}
function flushPartialBoundary(request: Request, destination: Destination, boundary: SuspenseBoundary): boolean {
  flushedByteSize = boundary.byteSize;
  const completedSegments = boundary.completedSegments;
  let i = 0;
  for (; i < completedSegments.length; i++) {
    const segment = completedSegments[i];
    if (!flushPartiallyCompletedSegment(request, destination, boundary, segment)) {
      i++;
      completedSegments.splice(0, i);
      return false;
    }
  }
  completedSegments.splice(0, i);
  const row = boundary.row;
  if (row !== null && row.together && boundary.pendingTasks === 1) {
    if (row.pendingTasks === 1) {
      unblockSuspenseListRow(request, row, row.hoistables);
    } else {
      row.pendingTasks--;
    }
  }
  return writeHoistablesForBoundary(destination, boundary.contentState, request.renderState);
}
function flushPartiallyCompletedSegment(request: Request, destination: Destination, boundary: SuspenseBoundary, segment: Segment): boolean {
  if (segment.status === FLUSHED) {
    return true;
  }
  const hoistableState = boundary.contentState;
  const segmentID = segment.id;
  if (segmentID === -1) {
    const rootSegmentID = segment.id = boundary.rootSegmentID;
    if (rootSegmentID === -1) {
      throw new Error('A root segment ID must have been assigned by now. This is a bug in React.');
    }
    return flushSegmentContainer(request, destination, segment, hoistableState);
  } else if (segmentID === boundary.rootSegmentID) {
    return flushSegmentContainer(request, destination, segment, hoistableState);
  } else {
    flushSegmentContainer(request, destination, segment, hoistableState);
    return writeCompletedSegmentInstruction(destination, request.resumableState, request.renderState, segmentID);
  }
}
let flushingPartialBoundaries = false;
let flushingShell = false;
function flushCompletedQueues(request: Request, destination: Destination): void {
  beginWriting(destination);
  try {
    if (request.pendingRootTasks > 0) {
      return;
    }
    let i;
    const completedRootSegment = request.completedRootSegment;
    if (completedRootSegment !== null) {
      if (completedRootSegment.status === POSTPONED) {
        return;
      }
      const completedPreambleSegments = request.completedPreambleSegments;
      if (completedPreambleSegments === null) {
        return;
      }
      flushedByteSize = request.byteSize;
      let skipBlockingShell = false;
      if (enableFizzBlockingRender) {
        const blockingRenderMaxSize = getBlockingRenderMaxSize(request);
        if (flushedByteSize > blockingRenderMaxSize) {
          skipBlockingShell = true;
          const maxSizeKb = Math.round(blockingRenderMaxSize / 1000);
          const error = new Error('This rendered a large document (>' + maxSizeKb + ' kB) without any Suspense ' + 'boundaries around most of it. That can delay initial paint longer than ' + 'necessary. To improve load performance, add a <Suspense> or <SuspenseList> ' + 'around the content you expect to be below the header or below the fold. ' + 'In the meantime, the content will deopt to paint arbitrary incomplete ' + 'pieces of HTML.');
          const errorInfo: ThrownInfo = {};
          logRecoverableError(request, error, errorInfo, null);
        }
      }
      flushPreamble(request, destination, completedRootSegment, completedPreambleSegments, skipBlockingShell);
      flushingShell = true;
      flushSegment(request, destination, completedRootSegment, null);
      flushingShell = false;
      request.completedRootSegment = null;
      const isComplete = request.allPendingTasks === 0 && request.clientRenderedBoundaries.length === 0 && request.completedBoundaries.length === 0 && (request.trackedPostpones === null || request.trackedPostpones.rootNodes.length === 0 && request.trackedPostpones.rootSlots === null);
      writeCompletedRoot(destination, request.resumableState, request.renderState, isComplete);
    }
    writeHoistables(destination, request.resumableState, request.renderState);
    const clientRenderedBoundaries = request.clientRenderedBoundaries;
    for (i = 0; i < clientRenderedBoundaries.length; i++) {
      const boundary = clientRenderedBoundaries[i];
      if (!flushClientRenderedBoundary(request, destination, boundary)) {
        request.destination = null;
        i++;
        clientRenderedBoundaries.splice(0, i);
        return;
      }
    }
    clientRenderedBoundaries.splice(0, i);
    const completedBoundaries = request.completedBoundaries;
    for (i = 0; i < completedBoundaries.length; i++) {
      const boundary = completedBoundaries[i];
      if (!flushCompletedBoundary(request, destination, boundary)) {
        request.destination = null;
        i++;
        completedBoundaries.splice(0, i);
        return;
      }
    }
    completedBoundaries.splice(0, i);
    completeWriting(destination);
    beginWriting(destination);
    flushingPartialBoundaries = true;
    const partialBoundaries = request.partialBoundaries;
    for (i = 0; i < partialBoundaries.length; i++) {
      const boundary = partialBoundaries[i];
      if (!flushPartialBoundary(request, destination, boundary)) {
        request.destination = null;
        i++;
        partialBoundaries.splice(0, i);
        return;
      }
    }
    partialBoundaries.splice(0, i);
    flushingPartialBoundaries = false;
    const largeBoundaries = request.completedBoundaries;
    for (i = 0; i < largeBoundaries.length; i++) {
      const boundary = largeBoundaries[i];
      if (!flushCompletedBoundary(request, destination, boundary)) {
        request.destination = null;
        i++;
        largeBoundaries.splice(0, i);
        return;
      }
    }
    largeBoundaries.splice(0, i);
  } finally {
    flushingPartialBoundaries = false;
    const postponedState = request.postponedState;
    if (postponedState !== null) {
      postponedState.nextSegmentId = request.nextSegmentId;
    }
    if (request.allPendingTasks === 0 && request.clientRenderedBoundaries.length === 0 && request.completedBoundaries.length === 0 && request.partialBoundaries.length === 0) {
      request.flushScheduled = false;
      writePostamble(destination, request.resumableState);
      completeWriting(destination);
      flushBuffered(destination);
      endRenderLifetime(request);
      request.status = CLOSED;
      close(destination);
      stopFlowing(request);
    } else {
      completeWriting(destination);
      flushBuffered(destination);
    }
  }
}
export function startWork(request: Request): void {
  if (isWorkLoopExternallyDriven) {
    return;
  } else {
    request.flushScheduled = request.destination !== null;
    scheduleMicrotask(() => runInRequestContext(request, performWork, null));
    scheduleWork(() => {
      if (request.status === OPENING) {
        request.status = OPEN;
      }
      if (request.trackedPostpones === null) {
        runInRequestContext(request, enqueueEarlyPreloadsAfterInitialWork, null);
      }
    });
  }
}
function runInRequestContext<T>(request: Request, callback: (request: Request, arg: T) => void, arg: T): void {
  let requestContext = request.requestContext;
  if (requestContext === null && !disableClientCache) {
    const context = getRequestContext();
    if (context !== null) {
      requestContext = request.requestContext = context.capture(request);
    }
  }
  if (requestContext !== null) {
    requestContext(callback, request, arg);
  } else {
    callback(request, arg);
  }
}
function enqueueEarlyPreloadsAfterInitialWork(request: Request) {
  const shellComplete = request.pendingRootTasks === 0;
  safelyEmitEarlyPreloads(request, shellComplete);
}
function enqueueFlush(request: Request): void {
  if (request.flushScheduled === false && request.pingedTasks.length === 0 && request.destination !== null) {
    request.flushScheduled = true;
    scheduleWork(() => runInRequestContext(request, performScheduledFlush, null));
  }
}
function performScheduledFlush(request: Request): void {
  const destination = request.destination;
  if (destination) {
    flushCompletedQueues(request, destination);
  } else {
    request.flushScheduled = false;
  }
}
export function prepareForStartFlowingIfBeforeAllReady(request: Request) {
  const shellComplete = request.trackedPostpones === null ? request.pendingRootTasks === 0 : request.completedRootSegment === null ? request.pendingRootTasks === 0 : request.completedRootSegment.status !== POSTPONED;
  safelyEmitEarlyPreloads(request, shellComplete);
}
export function startFlowing(request: Request, destination: Destination): void {
  if (request.status === CLOSING) {
    request.status = CLOSED;
    let error = request.fatalError;
    if (isRecoverableError(error)) {
      error = cloneRecoverableErrorAsFatal(error as unknown);
    }
    closeWithError(destination, error);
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
    flushCompletedQueues(request, destination);
  } catch (error) {
    const errorInfo: ThrownInfo = {};
    logRecoverableError(request, error, errorInfo, null);
    fatalError(request, error, errorInfo, null);
  }
}
export function stopFlowing(request: Request): void {
  request.destination = null;
}
function finishAbort(request: Request, abortableTasks: Set<Task>): void {
  try {
    if (abortableTasks.size > 0) {
      const error = request.fatalError;
      {
        abortableTasks.forEach(task => finishAbortedTask(task, request, error));
      }
      abortableTasks.clear();
    }
    if (request.destination !== null) {
      flushCompletedQueues(request, request.destination);
    }
  } catch (error) {
    const errorInfo: ThrownInfo = {};
    logRecoverableError(request, error, errorInfo, null);
    fatalError(request, error, errorInfo, null);
  }
}
function endRenderLifetime(request: Request): void {
  const renderLifetimeController = request.renderLifetimeController;
  if (renderLifetimeController !== null) {
    renderLifetimeController.abort(RENDER_ENDED);
  }
}
export function attachAbortSignal(request: Request, signal: AbortSignal): void {
  if (signal.aborted) {
    abort(request, signal.reason);
    return;
  }
  const renderLifetimeController = new AbortController();
  request.renderLifetimeController = renderLifetimeController;
  signal.addEventListener('abort', () => {
    abort(request, signal.reason);
  }, {
    signal: renderLifetimeController.signal
  });
}
export function abort(request: Request, reason: unknown): void {
  if (request.aborted || request.status !== OPEN && request.status !== OPENING) {
    return;
  }
  endRenderLifetime(request);
  const isRecoverableReason = typeof reason === 'object' && reason !== null && reason.$$typeof === REACT_RECOVERABLE_TYPE;
  request.aborted = true;
  const error = isRecoverableReason ? createRecoverableError(reason as unknown) : reason === undefined ? new Error('The render was aborted by the server without a reason.') : typeof reason === 'object' && reason !== null && typeof reason.then === 'function' ? new Error('The render was aborted by the server with a promise.') : reason;
  request.fatalError = error;
  const abortableTasks = request.abortableTasks;
  {
    abortableTasks.forEach(task => abortTask(task, request));
  }
  scheduleWork(() => runInRequestContext(request, finishAbort, abortableTasks));
}
export function flushResources(request: Request): void {
  enqueueFlush(request);
}
export function getFormState(request: Request): ReactFormState<unknown, unknown> | null {
  return request.formState;
}
export function getResumableState(request: Request): ResumableState {
  return request.resumableState;
}
export function getRenderState(request: Request): RenderState {
  return request.renderState;
}
function addToReplayParent(node: ReplayNode, parentKeyPath: Root | KeyNode, trackedPostpones: PostponedHoles): void {
  if (parentKeyPath === null) {
    trackedPostpones.rootNodes.push(node);
  } else {
    const workingMap = trackedPostpones.workingMap;
    let parentNode = workingMap.get(parentKeyPath);
    if (parentNode === undefined) {
      parentNode = [parentKeyPath[1], parentKeyPath[2], [] as Array<ReplayNode>, null] as ReplayNode;
      workingMap.set(parentKeyPath, parentNode);
      addToReplayParent(parentNode, parentKeyPath[0], trackedPostpones);
    }
    parentNode[2].push(node);
  }
}
export type PostponedState = {
  nextSegmentId: number;
  rootFormatContext: FormatContext;
  progressiveChunkSize: number;
  resumableState: ResumableState;
  replayNodes: Array<ReplayNode>;
  replaySlots: ResumeSlots;
};
export function getPostponedState(request: Request): null | PostponedState {
  const trackedPostpones = request.trackedPostpones;
  if (trackedPostpones === null || trackedPostpones.rootNodes.length === 0 && trackedPostpones.rootSlots === null) {
    request.trackedPostpones = null;
    return null;
  }
  let replaySlots: ResumeSlots;
  let nextSegmentId: number;
  const hasFlushableShell = request.completedRootSegment === null || request.completedRootSegment.status !== POSTPONED && request.completedPreambleSegments !== null;
  if (!hasFlushableShell) {
    nextSegmentId = 0;
    replaySlots = -1;
    resetResumableState(request.resumableState, request.renderState);
  } else {
    nextSegmentId = request.nextSegmentId;
    replaySlots = trackedPostpones.rootSlots;
    completeResumableState(request.resumableState);
  }
  const postponedState: PostponedState = {
    nextSegmentId,
    rootFormatContext: request.rootFormatContext,
    progressiveChunkSize: request.progressiveChunkSize,
    resumableState: request.resumableState,
    replayNodes: trackedPostpones.rootNodes,
    replaySlots
  };
  if (hasFlushableShell) {
    request.postponedState = postponedState;
  }
  return postponedState;
}