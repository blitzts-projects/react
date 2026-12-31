import { LazyComponent } from 'react/src/ReactLazy';
import { ReactComponentInfo } from 'shared/ReactTypes';
import { ReactClientValue } from './ReactFlightServer';
import { setCurrentOwner } from './flight/ReactFlightCurrentOwner';
const callComponent = {
  react_stack_bottom_frame: function <Props, R>(Component: (p: Props, arg: void) => R, props: Props, componentDebugInfo: ReactComponentInfo): R {
    const secondArg = undefined;
    setCurrentOwner(componentDebugInfo);
    try {
      return Component(props, secondArg);
    } finally {
      setCurrentOwner(null);
    }
  }
};
export const callComponentInDEV: <Props, R>(Component: (p: Props, arg: void) => R, props: Props, componentDebugInfo: ReactComponentInfo) => R = null as unknown;
const callLazyInit = {
  react_stack_bottom_frame: function (lazy: LazyComponent<unknown, unknown>): unknown {
    const payload = lazy._payload;
    const init = lazy._init;
    return init(payload);
  }
};
export const callLazyInitInDEV: (lazy: LazyComponent<unknown, unknown>) => unknown = null as unknown;
const callIterator = {
  react_stack_bottom_frame: function (iterator: $AsyncIterator<ReactClientValue, ReactClientValue, void>, progress: (entry: {
    done: false;
    value: ReactClientValue;
  } | {
    done: true;
    value: ReactClientValue;
  }) => void, error: (reason: unknown) => void): void {
    iterator.next().then(progress, error);
  }
};
export const callIteratorInDEV: (iterator: $AsyncIterator<ReactClientValue, ReactClientValue, void>, progress: (entry: {
  done: false;
  value: ReactClientValue;
} | {
  done: true;
  value: ReactClientValue;
}) => void, error: (reason: unknown) => void) => void = null as unknown;