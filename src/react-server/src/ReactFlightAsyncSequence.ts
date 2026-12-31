import { ReactDebugInfo, ReactComponentInfo, ReactStackTrace } from 'shared/ReactTypes';
export const IO_NODE = 0;
export const PROMISE_NODE = 1;
export const AWAIT_NODE = 2;
export const UNRESOLVED_PROMISE_NODE = 3;
export const UNRESOLVED_AWAIT_NODE = 4;
type PromiseWithDebugInfo = unknown;
export type IONode = {
  tag: 0;
  owner: null | ReactComponentInfo;
  stack: null | ReactStackTrace;
  start: number;
  end: number;
  promise: null;
  awaited: null;
  previous: null | AwaitNode | UnresolvedAwaitNode;
};
export type PromiseNode = {
  tag: 1;
  owner: null | ReactComponentInfo;
  stack: null | ReactStackTrace;
  start: number;
  end: number;
  promise: WeakRef<PromiseWithDebugInfo>;
  awaited: null | AsyncSequence;
  previous: null | AsyncSequence;
};
export type AwaitNode = {
  tag: 2;
  owner: null | ReactComponentInfo;
  stack: null | ReactStackTrace;
  start: number;
  end: number;
  promise: WeakRef<PromiseWithDebugInfo>;
  awaited: null | AsyncSequence;
  previous: null | AsyncSequence;
};
export type UnresolvedPromiseNode = {
  tag: 3;
  owner: null | ReactComponentInfo;
  stack: null | ReactStackTrace;
  start: number;
  end: -1.1;
  promise: WeakRef<PromiseWithDebugInfo>;
  awaited: null | AsyncSequence;
  previous: null;
};
export type UnresolvedAwaitNode = {
  tag: 4;
  owner: null | ReactComponentInfo;
  stack: null | ReactStackTrace;
  start: number;
  end: -1.1;
  promise: WeakRef<PromiseWithDebugInfo>;
  awaited: null | AsyncSequence;
  previous: null | AsyncSequence;
};
export type AsyncSequence = IONode | PromiseNode | AwaitNode | UnresolvedPromiseNode | UnresolvedAwaitNode;