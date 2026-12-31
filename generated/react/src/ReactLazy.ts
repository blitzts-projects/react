import { Wakeable, Thenable, FulfilledThenable, RejectedThenable, ReactDebugInfo, ReactIOInfo } from 'shared/ReactTypes';
import { REACT_LAZY_TYPE } from 'shared/ReactSymbols';
import noop from 'shared/noop';
const Uninitialized = -1;
const Pending = 0;
const Resolved = 1;
const Rejected = 2;
type UninitializedPayload<T> = {
  _status: -1;
  _result: () => Thenable<{
    default: T;
  }>;
  _ioInfo?: ReactIOInfo;
};
type PendingPayload = {
  _status: 0;
  _result: Wakeable;
  _ioInfo?: ReactIOInfo;
};
type ResolvedPayload<T> = {
  _status: 1;
  _result: {
    default: T;
  };
  _ioInfo?: ReactIOInfo;
};
type RejectedPayload = {
  _status: 2;
  _result: unknown;
  _ioInfo?: ReactIOInfo;
};
type Payload<T> = UninitializedPayload<T> | PendingPayload | ResolvedPayload<T> | RejectedPayload;
export type LazyComponent<T, P> = {
  $$typeof: symbol | number;
  _payload: P;
  _init: (payload: P) => T;
  _debugInfo?: null | ReactDebugInfo;
  _store?: {
    validated: 0 | 1 | 2;
  };
};
function lazyInitializer<T>(payload: Payload<T>): T {
  if (payload._status === Uninitialized) {
    let resolveDebugValue: (arg0: void | T) => void = null as unknown;
    let rejectDebugValue: (arg0: unknown) => void = null as unknown;
    const ctor = payload._result;
    const thenable = ctor();
    thenable.then(moduleObject => {
      if ((payload as Payload<T>)._status === Pending || payload._status === Uninitialized) {
        const resolved: ResolvedPayload<T> = payload as unknown;
        resolved._status = Resolved;
        resolved._result = moduleObject;
        if (thenable.status === undefined) {
          const fulfilledThenable: FulfilledThenable<{
            default: T;
          }> = thenable as unknown;
          fulfilledThenable.status = 'fulfilled';
          fulfilledThenable.value = moduleObject;
        }
      }
    }, error => {
      if ((payload as Payload<T>)._status === Pending || payload._status === Uninitialized) {
        const rejected: RejectedPayload = payload as unknown;
        rejected._status = Rejected;
        rejected._result = error;
        if (thenable.status === undefined) {
          const rejectedThenable: RejectedThenable<{
            default: T;
          }> = thenable as unknown;
          rejectedThenable.status = 'rejected';
          rejectedThenable.reason = error;
        }
      }
    });
    if (payload._status === Uninitialized) {
      const pending: PendingPayload = payload as unknown;
      pending._status = Pending;
      pending._result = thenable;
    }
  }
  if (payload._status === Resolved) {
    const moduleObject = payload._result;
    return moduleObject.default;
  } else {
    throw payload._result;
  }
}
export function lazy<T>(ctor: () => Thenable<{
  default: T;
}>): LazyComponent<T, Payload<T>> {
  const payload: Payload<T> = {
    _status: Uninitialized,
    _result: ctor
  };
  const lazyType: LazyComponent<T, Payload<T>> = {
    $$typeof: REACT_LAZY_TYPE,
    _payload: payload,
    _init: lazyInitializer
  };
  return lazyType;
}