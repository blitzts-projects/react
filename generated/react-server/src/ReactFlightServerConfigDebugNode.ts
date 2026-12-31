import { ReactStackTrace } from 'shared/ReactTypes';
import { AsyncSequence, IONode, PromiseNode, UnresolvedPromiseNode, AwaitNode, UnresolvedAwaitNode } from './ReactFlightAsyncSequence';
import { IO_NODE, PROMISE_NODE, UNRESOLVED_PROMISE_NODE, AWAIT_NODE, UNRESOLVED_AWAIT_NODE } from './ReactFlightAsyncSequence';
import { resolveOwner } from './flight/ReactFlightCurrentOwner';
import { resolveRequest, isAwaitInUserspace } from './ReactFlightServer';
import { createHook, executionAsyncId, AsyncResource } from 'async_hooks';
import { parseStackTracePrivate } from './ReactFlightServerConfig';
const getAsyncId = AsyncResource.prototype.asyncId;
const pendingOperations: Map<number, AsyncSequence> = null as unknown;
let lastRanAwait: null | AwaitNode = null;
function resolvePromiseOrAwaitNode(unresolvedNode: UnresolvedAwaitNode | UnresolvedPromiseNode, endTime: number): AwaitNode | PromiseNode {
  const resolvedNode: AwaitNode | PromiseNode = unresolvedNode as unknown;
  resolvedNode.tag = (unresolvedNode.tag === UNRESOLVED_PROMISE_NODE ? PROMISE_NODE : AWAIT_NODE) as unknown;
  resolvedNode.end = endTime;
  return resolvedNode;
}
const emptyStack: ReactStackTrace = [];
export function initAsyncDebugInfo(): void {}
export function markAsyncSequenceRootTask(): void {}
export function getCurrentAsyncSequence(): null | AsyncSequence {
  {
    return null;
  }
  const currentNode = pendingOperations.get(executionAsyncId());
  if (currentNode === undefined) {
    return null;
  }
  return currentNode;
}
export function getAsyncSequenceFromPromise(promise: unknown): null | AsyncSequence {
  {
    return null;
  }
  let asyncId: void | number;
  try {
    asyncId = getAsyncId.call(promise);
  } catch (x) {}
  if (asyncId === undefined) {
    return null;
  }
  const node = pendingOperations.get(asyncId);
  if (node === undefined) {
    return null;
  }
  return node;
}