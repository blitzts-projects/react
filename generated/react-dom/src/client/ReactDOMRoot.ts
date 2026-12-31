import { ReactNodeList, ReactFormState } from 'shared/ReactTypes';
import { FiberRoot, TransitionTracingCallbacks } from 'react-reconciler/src/ReactInternalTypes';
import { isValidContainer } from 'react-dom-bindings/src/client/ReactDOMContainer';
import { queueExplicitHydrationTarget } from 'react-dom-bindings/src/events/ReactDOMEventReplaying';
import { REACT_ELEMENT_TYPE } from 'shared/ReactSymbols';
import { disableCommentsAsDOMContainers, enableDefaultTransitionIndicator, enableSuspenseThrottleConfig } from 'shared/ReactFeatureFlags';
export type RootType = {
  render: (children: ReactNodeList) => void;
  unmount: () => void;
  _internalRoot: FiberRoot | null;
};
export type CreateRootOptions = {
  unstable_strictMode?: boolean;
  unstable_transitionCallbacks?: TransitionTracingCallbacks;
  identifierPrefix?: string;
  onUncaughtError?: (error: unknown, errorInfo: {
    componentStack?: string | null | undefined;
  }) => void;
  onCaughtError?: (error: unknown, errorInfo: {
    componentStack?: string | null | undefined;
    errorBoundary?: unknown | null | undefined;
  }) => void;
  onRecoverableError?: (error: unknown, errorInfo: {
    componentStack?: string | null | undefined;
  }) => void;
  onDefaultTransitionIndicator?: () => void | (() => void);
  unstable_suspenseThrottle?: number;
};
export type HydrateRootOptions = {
  onHydrated?: (hydrationBoundary: Comment) => void;
  onDeleted?: (hydrationBoundary: Comment) => void;
  unstable_strictMode?: boolean;
  unstable_transitionCallbacks?: TransitionTracingCallbacks;
  identifierPrefix?: string;
  onUncaughtError?: (error: unknown, errorInfo: {
    componentStack?: string | null | undefined;
  }) => void;
  onCaughtError?: (error: unknown, errorInfo: {
    componentStack?: string | null | undefined;
    errorBoundary?: unknown | null | undefined;
  }) => void;
  onRecoverableError?: (error: unknown, errorInfo: {
    componentStack?: string | null | undefined;
  }) => void;
  onDefaultTransitionIndicator?: () => void | (() => void);
  unstable_suspenseThrottle?: number;
  formState?: ReactFormState<unknown, unknown> | null;
};
import { isContainerMarkedAsRoot, markContainerAsRoot, unmarkContainerAsRoot } from 'react-dom-bindings/src/client/ReactDOMComponentTree';
import { listenToAllSupportedEvents } from 'react-dom-bindings/src/events/DOMPluginEventSystem';
import { COMMENT_NODE } from 'react-dom-bindings/src/client/HTMLNodeType';
import { createContainer, createHydrationContainer, updateContainer, updateContainerSync, flushSyncWork, isAlreadyRendering, defaultOnUncaughtError, defaultOnCaughtError, defaultOnRecoverableError } from 'react-reconciler/src/ReactFiberReconciler';
import { setRootSuspenseThrottle } from 'react-reconciler/src/ReactFiberRoot';
import { defaultOnDefaultTransitionIndicator } from './ReactDOMDefaultTransitionIndicator';
import { ConcurrentRoot } from 'react-reconciler/src/ReactRootTags';
function ReactDOMRoot(internalRoot: FiberRoot) {
  this._internalRoot = internalRoot;
}
ReactDOMHydrationRoot.prototype.render = ReactDOMRoot.prototype.render = function (children: ReactNodeList): void {
  const root = this._internalRoot;
  if (root === null) {
    throw new Error('Cannot update an unmounted root.');
  }
  updateContainer(children, root, null, null);
};
ReactDOMHydrationRoot.prototype.unmount = ReactDOMRoot.prototype.unmount = function (): void {
  const root = this._internalRoot;
  if (root !== null) {
    this._internalRoot = null;
    const container = root.containerInfo;
    updateContainerSync(null, root, null, null);
    flushSyncWork();
    unmarkContainerAsRoot(container);
  }
};
export function createRoot(container: Element | Document | DocumentFragment, options?: CreateRootOptions): RootType {
  if (!isValidContainer(container)) {
    throw new Error('Target container is not a DOM element.');
  }
  warnIfReactDOMContainerInDEV(container);
  const concurrentUpdatesByDefaultOverride = false;
  let isStrictMode = false;
  let identifierPrefix = '';
  let onUncaughtError = defaultOnUncaughtError;
  let onCaughtError = defaultOnCaughtError;
  let onRecoverableError = defaultOnRecoverableError;
  let onDefaultTransitionIndicator = defaultOnDefaultTransitionIndicator;
  let transitionCallbacks = null;
  if (options !== null && options !== undefined) {
    if (options.unstable_strictMode === true) {
      isStrictMode = true;
    }
    if (options.identifierPrefix !== undefined) {
      identifierPrefix = options.identifierPrefix;
    }
    if (options.onUncaughtError !== undefined) {
      onUncaughtError = options.onUncaughtError;
    }
    if (options.onCaughtError !== undefined) {
      onCaughtError = options.onCaughtError;
    }
    if (options.onRecoverableError !== undefined) {
      onRecoverableError = options.onRecoverableError;
    }
    if (enableDefaultTransitionIndicator) {
      if (options.onDefaultTransitionIndicator !== undefined) {
        onDefaultTransitionIndicator = options.onDefaultTransitionIndicator;
      }
    }
    if (options.unstable_transitionCallbacks !== undefined) {
      transitionCallbacks = options.unstable_transitionCallbacks;
    }
  }
  const root = createContainer(container, ConcurrentRoot, null, isStrictMode, concurrentUpdatesByDefaultOverride, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, transitionCallbacks);
  if (enableSuspenseThrottleConfig && options != null) {
    setRootSuspenseThrottle(root, options.unstable_suspenseThrottle);
  }
  markContainerAsRoot(root.current, container);
  const rootContainerElement: Document | Element | DocumentFragment = !disableCommentsAsDOMContainers && container.nodeType === COMMENT_NODE ? container.parentNode as unknown : container;
  listenToAllSupportedEvents(rootContainerElement);
  return new ReactDOMRoot(root);
}
function ReactDOMHydrationRoot(internalRoot: FiberRoot) {
  this._internalRoot = internalRoot;
}
function scheduleHydration(target: Node) {
  if (target) {
    queueExplicitHydrationTarget(target);
  }
}
ReactDOMHydrationRoot.prototype.unstable_scheduleHydration = scheduleHydration;
export function hydrateRoot(container: Document | Element, initialChildren: ReactNodeList, options?: HydrateRootOptions): RootType {
  if (!isValidContainer(container)) {
    throw new Error('Target container is not a DOM element.');
  }
  warnIfReactDOMContainerInDEV(container);
  const hydrationCallbacks = options != null ? options : null;
  const concurrentUpdatesByDefaultOverride = false;
  let isStrictMode = false;
  let identifierPrefix = '';
  let onUncaughtError = defaultOnUncaughtError;
  let onCaughtError = defaultOnCaughtError;
  let onRecoverableError = defaultOnRecoverableError;
  let onDefaultTransitionIndicator = defaultOnDefaultTransitionIndicator;
  let transitionCallbacks = null;
  let formState = null;
  if (options !== null && options !== undefined) {
    if (options.unstable_strictMode === true) {
      isStrictMode = true;
    }
    if (options.identifierPrefix !== undefined) {
      identifierPrefix = options.identifierPrefix;
    }
    if (options.onUncaughtError !== undefined) {
      onUncaughtError = options.onUncaughtError;
    }
    if (options.onCaughtError !== undefined) {
      onCaughtError = options.onCaughtError;
    }
    if (options.onRecoverableError !== undefined) {
      onRecoverableError = options.onRecoverableError;
    }
    if (enableDefaultTransitionIndicator) {
      if (options.onDefaultTransitionIndicator !== undefined) {
        onDefaultTransitionIndicator = options.onDefaultTransitionIndicator;
      }
    }
    if (options.unstable_transitionCallbacks !== undefined) {
      transitionCallbacks = options.unstable_transitionCallbacks;
    }
    if (options.formState !== undefined) {
      formState = options.formState;
    }
  }
  const root = createHydrationContainer(initialChildren, null, container, ConcurrentRoot, hydrationCallbacks, isStrictMode, concurrentUpdatesByDefaultOverride, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, transitionCallbacks, formState);
  if (enableSuspenseThrottleConfig && options != null) {
    setRootSuspenseThrottle(root, options.unstable_suspenseThrottle);
  }
  markContainerAsRoot(root.current, container);
  listenToAllSupportedEvents(container);
  return new ReactDOMHydrationRoot(root);
}
function warnIfReactDOMContainerInDEV(container: unknown) {}