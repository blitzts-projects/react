import { Thenable, PendingThenable, FulfilledThenable, RejectedThenable } from 'shared/ReactTypes';
import { CacheNode } from 'shared/ReactCacheNode';
import noop from 'shared/noop';
export type ThenableState = Array<Thenable<unknown>> & {
  _cacheEnds?: WeakMap<CacheNode, number>;
};
export const SuspenseException: unknown = new Error("Suspense Exception: This is not a real error! It's an implementation " + 'detail of `use` to interrupt the current render. You must either ' + 'rethrow it immediately, or move the `use` call outside of the ' + '`try/catch` block. Capturing without rethrowing will lead to ' + 'unexpected behavior.\n\n' + 'To handle async errors, wrap your component in an error boundary, or ' + "call the promise's `.catch` method and pass the result to `use`.");
export function createThenableState(): ThenableState {
  return [] as unknown;
}
export function trackUsedThenable<T>(thenableState: ThenableState, thenable: Thenable<T>, index: number): T {
  const previous = thenableState[index];
  if (previous === undefined) {
    thenableState.push(thenable);
  } else {
    if (previous !== thenable) {
      thenable.then(noop, noop);
      thenable = previous;
    }
  }
  switch (thenable.status) {
    case 'fulfilled':
      {
        const fulfilledValue: T = thenable.value;
        return fulfilledValue;
      }
    case 'rejected':
      {
        const rejectedError = thenable.reason;
        if (rejectedError === undefined && !('reason' in thenable)) {
          throw new Error('A rejected Promise was passed to React without a `reason` property. ' + 'React threw a generic error from where the Promise was used to assist in identifying the problematic Promise. ' + "Make sure that instrumented Promises correctly set the `reason` property when setting `status` to `'rejected'`.");
        }
        throw rejectedError;
      }
    default:
      {
        if (typeof thenable.status === 'string') {
          thenable.then(noop, noop);
        } else {
          const pendingThenable: PendingThenable<T> = thenable as unknown;
          pendingThenable.status = 'pending';
          pendingThenable.then(fulfilledValue => {
            if (thenable.status === 'pending') {
              const fulfilledThenable: FulfilledThenable<T> = thenable as unknown;
              fulfilledThenable.status = 'fulfilled';
              fulfilledThenable.value = fulfilledValue;
            }
          }, (error: unknown) => {
            if (thenable.status === 'pending') {
              const rejectedThenable: RejectedThenable<T> = thenable as unknown;
              rejectedThenable.status = 'rejected';
              rejectedThenable.reason = error;
            }
          });
        }
        switch ((thenable as Thenable<T>).status) {
          case 'fulfilled':
            {
              const fulfilledThenable: FulfilledThenable<T> = thenable as unknown;
              return fulfilledThenable.value;
            }
          case 'rejected':
            {
              const rejectedThenable: RejectedThenable<T> = thenable as unknown;
              throw rejectedThenable.reason;
            }
        }
        suspendedThenable = thenable;
        throw SuspenseException;
      }
  }
}
let suspendedThenable: Thenable<unknown> | null = null;
export function getSuspendedThenable(): Thenable<unknown> {
  if (suspendedThenable === null) {
    throw new Error('Expected a suspended thenable. This is a bug in React. Please file ' + 'an issue.');
  }
  const thenable = suspendedThenable;
  suspendedThenable = null;
  return thenable;
}
export function peekSuspendedThenable(): null | Thenable<unknown> {
  return suspendedThenable;
}