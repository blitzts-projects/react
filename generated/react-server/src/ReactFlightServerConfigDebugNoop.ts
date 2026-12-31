import { AsyncSequence } from './ReactFlightAsyncSequence';
export function initAsyncDebugInfo(): void {}
export function markAsyncSequenceRootTask(): void {}
export function getCurrentAsyncSequence(): null | AsyncSequence {
  return null;
}
export function getAsyncSequenceFromPromise(promise: unknown): null | AsyncSequence {
  return null;
}